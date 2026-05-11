import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days') || '30');
    const since = new Date();
    since.setDate(since.getDate() - days);
    const tenantContext = await getTenantContext(request);

    const drivers = await (prisma.driver as any).findMany({
      where: tenantScopeWhere(tenantContext),
      select: {
        id: true, name: true, phone: true,
        status: true, vehicleType: true,
        orders: {
          where: { createdAt: { gte: since } },
          select: {
            id: true, status: true, codAmount: true,
            createdAt: true, notes: true,
          },
        },
      },
    });

    const performance = drivers.map((driver: any) => {
      const orders       = driver.orders || [];
      const total        = orders.length;
      const delivered    = orders.filter((o: any) => o.status === 'DELIVERED').length;
      const failed       = orders.filter((o: any) => o.status === 'FAILED').length;
      const active       = orders.filter((o: any) =>
        ['ASSIGNED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY'].includes(o.status)
      ).length;
      const successRate  = total > 0 ? Math.round((delivered / total) * 100) : 0;
      const totalCOD     = orders
        .filter((o: any) => o.status === 'DELIVERED')
        .reduce((s: number, o: any) => s + (o.codAmount || 0), 0);
      const score = Math.round(
        successRate * 0.6 +
        Math.min(delivered * 2, 40) * 0.4
      );

      return {
        id: driver.id, name: driver.name, phone: driver.phone,
        status: driver.status, vehicleType: driver.vehicleType,
        total, delivered, failed, active,
        successRate, totalCOD, score,
      };
    });

    performance.sort((a: any, b: any) => b.score - a.score);

    return NextResponse.json({ performance, days, since });
  } catch (error: any) {
    console.error('[Driver Performance]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
