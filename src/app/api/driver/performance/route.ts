import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

function toFiniteNumber(value: unknown, fallback = 0) {
  const normalized = Number(value);
  return Number.isFinite(normalized) ? normalized : fallback;
}

function clampPercent(value: unknown) {
  const numeric = Math.round(toFiniteNumber(value, 0));
  return Math.min(100, Math.max(0, numeric));
}

function emptyStats() {
  return {
    total: 0,
    delivered: 0,
    failed: 0,
    active: 0,
    rate: 0,
    codTotal: 0,
    codCash: 0,
    codTransfer: 0,
    salary: 0,
    fee: 0,
    bonus: 0,
  };
}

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
      const rate      = total > 0 ? clampPercent((delivered / total) * 100) : 0;
      const codTotal  = toFiniteNumber(orders.filter(o => o.status === 'DELIVERED').reduce((s, o) => s + toFiniteNumber(o.codAmount, 0), 0), 0);
      const codCash   = toFiniteNumber(orders.filter(o => o.status === 'DELIVERED' && o.paymentMethod === 'CASH').reduce((s, o) => s + toFiniteNumber(o.codAmount, 0), 0), 0);
      const codTransfer = toFiniteNumber(orders.filter(o => o.status === 'DELIVERED' && o.paymentMethod !== 'CASH').reduce((s, o) => s + toFiniteNumber(o.codAmount, 0), 0), 0);
      const fee       = toFiniteNumber(driver.deliveryFeePerOrder, 45) * delivered;
      const bonus     = fee * (toFiniteNumber(driver.bonusPercentage, 0) / 100);
      const salary    = toFiniteNumber(driver.baseSalary, 0) + fee + bonus;
      return {
        total,
        delivered,
        failed,
        active,
        rate,
        codTotal: toFiniteNumber(codTotal, 0),
        codCash: toFiniteNumber(codCash, 0),
        codTransfer: toFiniteNumber(codTransfer, 0),
        salary: toFiniteNumber(salary, 0),
        fee: toFiniteNumber(fee, 0),
        bonus: toFiniteNumber(bonus, 0),
      };
    };

    const todayOrders   = allOrders.filter(o => new Date(o.createdAt) >= today);
    const weekOrders    = allOrders.filter(o => new Date(o.createdAt) >= weekStart);
    const monthOrders   = allOrders;

    const daysInMonth   = now.getDate();
    const monthStats = calcStats(monthOrders);
    const avgDailySalary = daysInMonth > 0 ? toFiniteNumber(monthStats.salary, 0) / daysInMonth : 0;
    const expectedMonth  = toFiniteNumber(avgDailySalary, 0) * 30;

    return NextResponse.json({
      driver,
      today:  calcStats(todayOrders),
      week:   calcStats(weekOrders),
      month:  monthStats,
      avgDailySalary: Math.round(toFiniteNumber(avgDailySalary, 0)),
      expectedMonthlySalary: Math.round(toFiniteNumber(expectedMonth, 0)),
      degraded: false,
    });
  } catch (error: any) {
    console.error('[DriverPerformanceAPI] Failed to compute metrics', {
      code: String(error?.code || ''),
      message: String(error?.message || 'Unknown error'),
    });

    return NextResponse.json(
      {
        error: String(error?.message || 'Failed to compute performance metrics'),
        driver: null,
        today: emptyStats(),
        week: emptyStats(),
        month: emptyStats(),
        avgDailySalary: 0,
        expectedMonthlySalary: 0,
        degraded: true,
      },
      { status: 500 }
    );
  }
}
