import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantContext = await getTenantContext(request);
    const driverId = searchParams.get('driverId');
    const phone    = searchParams.get('phone');

    const driver = await (prisma.driver as any).findFirst({
      where: {
        ...(driverId ? { id: driverId } : { phone: phone?.trim() }),
        ...tenantScopeWhere(tenantContext),
      },
      select: { id: true, name: true, phone: true, status: true, organizationId: true },
    });

    if (!driver) {
      return NextResponse.json({ error: 'Driver not found' }, { status: 404 });
    }

    const orders = await prisma.order.findMany({
      where: {
        driverId: driver.id,
        ...tenantScopeWhere(tenantContext),
        status: {
          notIn: ['RETURNED_TO_MERCHANT', 'CANCELLED', 'LOST', 'DAMAGED'],
        },
      },
      select: {
        id: true,
        trackingId: true,
        customerName: true,
        customerPhone: true,
        deliveryAddress: true,
        governorate: true,
        codAmount: true,
        status: true,
        notes: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ driver, orders });
  } catch (error: any) {
    console.error('[Driver Orders]', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}
