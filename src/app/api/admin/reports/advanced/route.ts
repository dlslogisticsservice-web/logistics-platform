import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

const TERMINAL_ORDER_STATUSES = ['DELIVERED', 'FAILED', 'RETURNED', 'RETURNED_TO_MERCHANT'];

type OrdersPerDayItem = {
  date: string;
  totalOrders: number;
  deliveredOrders: number;
};

type EarningsPerDayItem = {
  date: string;
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
  totalProfit: number;
};

type DriverPerformanceItem = {
  driverId: string;
  totalOrders: number;
  deliveredOrders: number;
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
  totalProfit: number;
};

type AdvancedReportsResponse = {
  totalOrders: number;
  deliveredOrders: number;
  activeDrivers: number;
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
  totalProfit: number;
  ordersPerDay: OrdersPerDayItem[];
  earningsPerDay: EarningsPerDayItem[];
  driverPerformance: DriverPerformanceItem[];
};

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function createDefaultPayload(): AdvancedReportsResponse {
  return {
    totalOrders: 0,
    deliveredOrders: 0,
    activeDrivers: 0,
    totalCOD: 0,
    totalCommission: 0,
    totalDriverEarnings: 0,
    totalProfit: 0,
    ordersPerDay: [],
    earningsPerDay: [],
    driverPerformance: [],
  };
}

export async function GET(request: Request) {
  const defaults = createDefaultPayload();

  try {
    const organizationId = request.headers.get('x-organization-id');

    const orderWhere = organizationId ? { organizationId } : {};
    const transactionWhere = {
      status: 'COMPLETED',
      ...(organizationId
        ? {
            wallet: {
              is: {
                organizationId,
              },
            },
          }
        : {}),
    };

    const [orders, transactions] = await Promise.all([
      prisma.order.findMany({
        where: orderWhere,
        select: {
          id: true,
          driverId: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.transaction.findMany({
        where: transactionWhere,
        select: {
          orderId: true,
          type: true,
          referenceType: true,
          amount: true,
          amountMinor: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
    ]);

    const totalOrders = orders.length;
    const deliveredOrders = orders.filter(
      (order) => order.status === 'DELIVERED'
    ).length;

    const activeDriverIds = new Set(
      orders
        .filter(
          (order) =>
            !!order.driverId &&
            !TERMINAL_ORDER_STATUSES.includes(order.status)
        )
        .map((order) => order.driverId as string)
    );

    let totalCODMinor = 0n;
    let totalCommissionMinor = 0n;
    let totalDriverEarningsMinor = 0n;

    const ordersPerDayMap = new Map<string, { totalOrders: number; deliveredOrders: number }>();
    for (const order of orders) {
      const dateKey = toDateKey(order.createdAt);
      const current = ordersPerDayMap.get(dateKey) || {
        totalOrders: 0,
        deliveredOrders: 0,
      };

      current.totalOrders += 1;
      if (order.status === 'DELIVERED') {
        current.deliveredOrders += 1;
      }

      ordersPerDayMap.set(dateKey, current);
    }

    const earningsPerDayMap = new Map<
      string,
      { totalCOD: bigint; totalCommission: bigint; totalDriverEarnings: bigint }
    >();

    const orderById = new Map<string, { driverId: string | null; status: string }>();
    for (const order of orders) {
      orderById.set(order.id, {
        driverId: order.driverId,
        status: order.status,
      });
    }

    const driverPerfMap = new Map<
      string,
      {
        totalOrders: number;
        deliveredOrders: number;
        totalCOD: bigint;
        totalCommission: bigint;
        totalDriverEarnings: bigint;
      }
    >();

    for (const order of orders) {
      if (!order.driverId) {
        continue;
      }

      const current = driverPerfMap.get(order.driverId) || {
        totalOrders: 0,
        deliveredOrders: 0,
        totalCOD: 0n,
        totalCommission: 0n,
        totalDriverEarnings: 0n,
      };

      current.totalOrders += 1;
      if (order.status === 'DELIVERED') {
        current.deliveredOrders += 1;
      }

      driverPerfMap.set(order.driverId, current);
    }

    for (const tx of transactions) {
      const dateKey = toDateKey(tx.createdAt);
      const byDate = earningsPerDayMap.get(dateKey) || {
        totalCOD: 0n,
        totalCommission: 0n,
        totalDriverEarnings: 0n,
      };

      const resolvedMinor =
        typeof tx.amountMinor === 'bigint' && tx.amountMinor !== 0n
          ? tx.amountMinor
          : BigInt(Math.round((tx.amount || 0) * 100));

      const marker = (tx.referenceType || tx.type || '').toUpperCase();

      if (marker === 'COD' || marker === 'COD_COLLECTED') {
        totalCODMinor += resolvedMinor;
        byDate.totalCOD += resolvedMinor;
      } else if (marker === 'COMMISSION' || marker === 'COMMISSION_FEE') {
        totalCommissionMinor += resolvedMinor;
        byDate.totalCommission += resolvedMinor;
      } else if (marker === 'DRIVER_EARNING') {
        totalDriverEarningsMinor += resolvedMinor;
        byDate.totalDriverEarnings += resolvedMinor;
      }

      earningsPerDayMap.set(dateKey, byDate);

      if (!tx.orderId) {
        continue;
      }

      const order = orderById.get(tx.orderId);
      if (!order?.driverId) {
        continue;
      }

      const driverPerf = driverPerfMap.get(order.driverId) || {
        totalOrders: 0,
        deliveredOrders: 0,
        totalCOD: 0n,
        totalCommission: 0n,
        totalDriverEarnings: 0n,
      };

      if (marker === 'COD' || marker === 'COD_COLLECTED') {
        driverPerf.totalCOD += resolvedMinor;
      } else if (marker === 'COMMISSION' || marker === 'COMMISSION_FEE') {
        driverPerf.totalCommission += resolvedMinor;
      } else if (marker === 'DRIVER_EARNING') {
        driverPerf.totalDriverEarnings += resolvedMinor;
      }

      driverPerfMap.set(order.driverId, driverPerf);
    }

    const ordersPerDay: OrdersPerDayItem[] = Array.from(ordersPerDayMap.entries())
      .map(([date, value]) => ({
        date,
        totalOrders: value.totalOrders,
        deliveredOrders: value.deliveredOrders,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const earningsPerDay: EarningsPerDayItem[] = Array.from(earningsPerDayMap.entries())
      .map(([date, value]) => {
        const totalProfitMinor = value.totalCommission - value.totalDriverEarnings;
        return {
          date,
          totalCOD: Number(value.totalCOD),
          totalCommission: Number(value.totalCommission),
          totalDriverEarnings: Number(value.totalDriverEarnings),
          totalProfit: Number(totalProfitMinor),
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    const driverPerformance: DriverPerformanceItem[] = Array.from(driverPerfMap.entries())
      .map(([driverId, value]) => {
        const totalProfitMinor = value.totalCommission - value.totalDriverEarnings;
        return {
          driverId,
          totalOrders: value.totalOrders,
          deliveredOrders: value.deliveredOrders,
          totalCOD: Number(value.totalCOD),
          totalCommission: Number(value.totalCommission),
          totalDriverEarnings: Number(value.totalDriverEarnings),
          totalProfit: Number(totalProfitMinor),
        };
      })
      .sort((a, b) => {
        if (b.deliveredOrders !== a.deliveredOrders) {
          return b.deliveredOrders - a.deliveredOrders;
        }

        return b.totalProfit - a.totalProfit;
      });

    const totalProfitMinor = totalCommissionMinor - totalDriverEarningsMinor;

    const payload: AdvancedReportsResponse = {
      totalOrders,
      deliveredOrders,
      activeDrivers: activeDriverIds.size,
      totalCOD: Number(totalCODMinor),
      totalCommission: Number(totalCommissionMinor),
      totalDriverEarnings: Number(totalDriverEarningsMinor),
      totalProfit: Number(totalProfitMinor),
      ordersPerDay,
      earningsPerDay,
      driverPerformance,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error('Fetch advanced reports error:', error);
    return NextResponse.json(defaults, { status: 200 });
  }
}
