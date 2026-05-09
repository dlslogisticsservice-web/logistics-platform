import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const driverId = searchParams.get('driverId');
    if (!driverId) return NextResponse.json({ error: 'driverId required' }, { status: 400 });

    const now   = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(today); weekStart.setDate(today.getDate() - 6);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const driver = await (prisma.driver as any).findUnique({
      where: { id: driverId },
      select: { id: true, name: true, phone: true, deliveryFeePerOrder: true, bonusPercentage: true, baseSalary: true },
    });

    if (!driver) return NextResponse.json({ error: 'Driver not found' }, { status: 404 });

    const allOrders = await prisma.order.findMany({
      where: { driverId, createdAt: { gte: monthStart } },
      select: { id: true, status: true, codAmount: true, paymentMethod: true, createdAt: true },
    });

    const calcStats = (orders: typeof allOrders) => {
      const total     = orders.length;
      const delivered = orders.filter(o => o.status === 'DELIVERED').length;
      const failed    = orders.filter(o => o.status === 'FAILED').length;
      const active    = orders.filter(o => !['DELIVERED','FAILED','RETURNED_TO_MERCHANT','CANCELLED'].includes(o.status)).length;
      const rate      = total > 0 ? Math.round((delivered / total) * 100) : 0;
      const codTotal  = orders.filter(o => o.status === 'DELIVERED').reduce((s, o) => s + (o.codAmount || 0), 0);
      const codCash   = orders.filter(o => o.status === 'DELIVERED' && o.paymentMethod === 'CASH').reduce((s, o) => s + (o.codAmount || 0), 0);
      const codTransfer = orders.filter(o => o.status === 'DELIVERED' && o.paymentMethod !== 'CASH').reduce((s, o) => s + (o.codAmount || 0), 0);
      const fee       = (driver.deliveryFeePerOrder || 45) * delivered;
      const bonus     = fee * ((driver.bonusPercentage || 0) / 100);
      const salary    = (driver.baseSalary || 0) + fee + bonus;
      return { total, delivered, failed, active, rate, codTotal, codCash, codTransfer, salary, fee, bonus };
    };

    const todayOrders   = allOrders.filter(o => new Date(o.createdAt) >= today);
    const weekOrders    = allOrders.filter(o => new Date(o.createdAt) >= weekStart);
    const monthOrders   = allOrders;

    const daysInMonth   = now.getDate();
    const avgDailySalary = daysInMonth > 0 ? calcStats(monthOrders).salary / daysInMonth : 0;
    const expectedMonth  = avgDailySalary * 30;

    return NextResponse.json({
      driver,
      today:  calcStats(todayOrders),
      week:   calcStats(weekOrders),
      month:  calcStats(monthOrders),
      avgDailySalary: Math.round(avgDailySalary),
      expectedMonthlySalary: Math.round(expectedMonth),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
