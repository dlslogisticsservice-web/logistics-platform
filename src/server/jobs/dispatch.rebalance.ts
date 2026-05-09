import prisma from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { getDistance } from '@/lib/dispatch';
import { OrderService } from '@/services/order.service';

const REBALANCE_INTERVAL_MS = 30 * 1000;
const OVERLOAD_THRESHOLD = 8;
const NEARBY_DRIVER_RADIUS_KM = 3;

export async function runDispatchRebalanceCycle() {
  const cycleTime = new Date().toISOString();
  console.log(`[DispatchRebalance] Cycle started at ${cycleTime}`);

  try {
    const activeByDriver = await prisma.order.groupBy({
      by: ['organizationId', 'driverId'],
      where: {
        driverId: { not: null },
        NOT: {
          status: {
            in: ['DELIVERED', 'FAILED', 'RETURNED', 'RETURNED_TO_MERCHANT', 'CANCELLED'],
          },
        },
      } as Prisma.OrderWhereInput,
      _count: { _all: true },
    });

    const overloaded = activeByDriver.filter(
      (row) => row.driverId && row.organizationId && row._count._all > OVERLOAD_THRESHOLD
    );

    if (overloaded.length === 0) {
      console.log('[DispatchRebalance] No overloaded drivers detected.');
      return;
    }

    for (const row of overloaded) {
      const overloadedDriverId = String(row.driverId);
      const organizationId = String(row.organizationId);

      const overloadedDriver = await prisma.driver.findUnique({
        where: { id: overloadedDriverId },
        select: { id: true, latitude: true, longitude: true, status: true },
      });

      if (
        !overloadedDriver ||
        !Number.isFinite(Number(overloadedDriver.latitude)) ||
        !Number.isFinite(Number(overloadedDriver.longitude))
      ) {
        continue;
      }

      const nearbyDrivers = await prisma.driver.findMany({
        where: {
          organizationId,
          id: { not: overloadedDriverId },
          status: { equals: 'available', mode: 'insensitive' },
        },
        select: {
          id: true,
          latitude: true,
          longitude: true,
        },
      });

      const normalizedNearby = nearbyDrivers
        .map((driver) => ({
          id: driver.id,
          lat: Number(driver.latitude),
          lng: Number(driver.longitude),
        }))
        .filter((driver) => Number.isFinite(driver.lat) && Number.isFinite(driver.lng))
        .filter((driver) =>
          getDistance(
            Number(overloadedDriver.latitude),
            Number(overloadedDriver.longitude),
            driver.lat,
            driver.lng
          ) <= NEARBY_DRIVER_RADIUS_KM
        );

      if (!normalizedNearby.length) {
        continue;
      }

      const nearbyLoad = await prisma.order.groupBy({
        by: ['driverId'],
        where: {
          organizationId,
          driverId: { in: normalizedNearby.map((driver) => driver.id) },
          NOT: {
            status: {
              in: ['DELIVERED', 'FAILED', 'RETURNED', 'RETURNED_TO_MERCHANT', 'CANCELLED'],
            },
          },
        } as Prisma.OrderWhereInput,
        _count: { _all: true },
      });

      const loadByDriver = new Map<string, number>();
      for (const load of nearbyLoad) {
        if (load.driverId) loadByDriver.set(load.driverId, load._count._all);
      }

      const targetDriver = normalizedNearby
        .map((driver) => ({
          ...driver,
          load: loadByDriver.get(driver.id) || 0,
        }))
        .sort((a, b) => a.load - b.load)[0];

      if (!targetDriver) {
        continue;
      }

      const transferableOrder = await prisma.order.findFirst({
        where: {
          organizationId,
          driverId: overloadedDriverId,
          NOT: {
            status: { in: ['DELIVERED', 'FAILED', 'RETURNED', 'RETURNED_TO_MERCHANT', 'CANCELLED'] },
          },
        } as Prisma.OrderWhereInput,
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });

      if (!transferableOrder) {
        continue;
      }

      const reassignment = await OrderService.assignDriver({
        orderId: transferableOrder.id,
        driverId: targetDriver.id,
        source: 'AUTO',
      });

      if (reassignment.applied) {
        console.log(
          `[DispatchRebalance] Moved order ${transferableOrder.id} from ${overloadedDriverId} to ${targetDriver.id}`
        );
      }
    }
  } catch (error) {
    console.error('[DispatchRebalance] Cycle failed:', error);
  }
}

async function start() {
  console.log('[DispatchRebalance] Started. Running every 30 seconds.');
  await runDispatchRebalanceCycle();
  setInterval(async () => {
    try {
      await runDispatchRebalanceCycle();
    } catch (error) {
      console.error('[DispatchRebalance] Fatal loop error:', error);
    }
  }, REBALANCE_INTERVAL_MS);
}

if (require.main === module || process.env.RUN_DISPATCH_REBALANCER === 'true') {
  void start();
}
