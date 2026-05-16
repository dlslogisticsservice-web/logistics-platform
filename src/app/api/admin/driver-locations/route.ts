import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { calculateEtaMinutes } from '@/lib/shipping/eta';
import { withAuth } from '@/lib/api/withAuth';

type LatestDriverLocationRow = {
  id: string;
  driverId: string;
  lat: number;
  lng: number;
  createdAt: Date;
};

type DriverLocationWithOrder = LatestDriverLocationRow & {
  orderId: string | null;
  orderStatus: string | null;
  etaMinutes: number | null;
};

const TERMINAL_ORDER_STATUSES = ['DELIVERED', 'FAILED', 'RETURNED_TO_MERCHANT'];

export const GET = withAuth(async (request: Request) => {
  try {
    const organizationId = request.headers.get('x-organization-id');

    let driverIds: string[] | null = null;
    if (organizationId) {
      const scopedDrivers = await prisma.driver.findMany({
        where: { organizationId },
        select: { id: true },
      });
      driverIds = scopedDrivers.map((driver) => driver.id);

      if (driverIds.length === 0) {
        return NextResponse.json({ success: true, data: [] }, { status: 200 });
      }
    }

    const whereScope =
      driverIds && driverIds.length > 0
        ? {
            driverId: {
              in: driverIds,
            },
          }
        : {};

    const grouped = await prisma.driverLocation.groupBy({
      by: ['driverId'],
      where: whereScope,
      _max: {
        createdAt: true,
      },
    });

    if (grouped.length === 0) {
      return NextResponse.json({ success: true, data: [] }, { status: 200 });
    }

    const latestRows = await prisma.driverLocation.findMany({
      where: {
        OR: grouped
          .filter((item) => item._max.createdAt)
          .map((item) => ({
            driverId: item.driverId,
            createdAt: item._max.createdAt as Date,
          })),
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        driverId: true,
        lat: true,
        lng: true,
        createdAt: true,
      },
    });

    // In case of same timestamp collisions for a driver, keep the first (latest by sort).
    const seenDriverIds = new Set<string>();
    const latestLocations: LatestDriverLocationRow[] = [];

    for (const row of latestRows) {
      if (seenDriverIds.has(row.driverId)) {
        continue;
      }

      seenDriverIds.add(row.driverId);
      latestLocations.push(row);
    }

    const orderCandidates = await prisma.order.findMany({
      where: {
        driverId: {
          in: latestLocations.map((location) => location.driverId),
        },
        NOT: {
          status: {
            in: TERMINAL_ORDER_STATUSES,
          },
        },
        ...(organizationId ? { organizationId } : {}),
      },
      orderBy: {
        updatedAt: 'desc',
      },
      select: {
        id: true,
        status: true,
        driverId: true,
        driverLat: true,
        driverLng: true,
      },
    });

    const orderByDriverId = new Map<
      string,
      { id: string; status: string; destinationLat: number | null; destinationLng: number | null }
    >();
    for (const order of orderCandidates) {
      if (!orderByDriverId.has(order.driverId || '')) {
        orderByDriverId.set(order.driverId || '', {
          id: order.id,
          status: order.status,
          destinationLat: order.driverLat,
          destinationLng: order.driverLng,
        });
      }
    }

    const data: DriverLocationWithOrder[] = latestLocations.map((location) => {
      const assignedOrder = orderByDriverId.get(location.driverId);
      const etaMinutes =
        assignedOrder &&
        assignedOrder.destinationLat !== null &&
        assignedOrder.destinationLng !== null
          ? calculateEtaMinutes({
              driverLat: location.lat,
              driverLng: location.lng,
              destinationLat: assignedOrder.destinationLat,
              destinationLng: assignedOrder.destinationLng,
            })
          : null;

      return {
        ...location,
        orderId: assignedOrder?.id || null,
        orderStatus: assignedOrder?.status || null,
        etaMinutes,
      };
    });

    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    console.error('Fetch latest driver locations error:', error);
    return NextResponse.json({ success: true, data: [] }, { status: 200 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER'] });
