import prisma from "@/lib/prisma";
import { appendShipmentLog, createOrderStatusHistory } from "@/lib/shipping/workflow";
import { normalizeShipmentStatus } from "@/lib/orders/status";

const TERMINAL_ORDER_STATUSES = new Set([
  "DELIVERED",
  "FAILED",
  "RETURNED_TO_MERCHANT",
]);

type DriverCandidate = {
  id: string;
  latitude: number | null;
  longitude: number | null;
  activeOrders: number;
  distanceScore: number;
};

export type AssignDriverResult = {
  assigned: boolean;
  orderId: string;
  driverId: string | null;
  reason?:
    | "ORDER_NOT_FOUND"
    | "ALREADY_ASSIGNED"
    | "NO_AVAILABLE_DRIVERS"
    | "ASSIGNMENT_RACE_CONDITION";
};

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function calculateDistanceKm(params: {
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
}) {
  const earthRadiusKm = 6371;
  const deltaLat = toRadians(params.toLat - params.fromLat);
  const deltaLng = toRadians(params.toLng - params.fromLng);

  const fromLatRad = toRadians(params.fromLat);
  const toLatRad = toRadians(params.toLat);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(fromLatRad) * Math.cos(toLatRad) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

function buildDistanceScore(params: {
  orderLat: number | null;
  orderLng: number | null;
  driverLat: number | null;
  driverLng: number | null;
}) {
  if (
    params.orderLat === null ||
    params.orderLng === null ||
    params.driverLat === null ||
    params.driverLng === null
  ) {
    return Number.POSITIVE_INFINITY;
  }

  return calculateDistanceKm({
    fromLat: params.orderLat,
    fromLng: params.orderLng,
    toLat: params.driverLat,
    toLng: params.driverLng,
  });
}

export async function assignDriverToOrder(orderId: string): Promise<AssignDriverResult> {
  if (!orderId || !orderId.trim()) {
    throw new Error("Order ID is required.");
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        driverId: true,
        organizationId: true,
        driverLat: true,
        driverLng: true,
      },
    });

    if (!order) {
      return {
        assigned: false,
        orderId,
        driverId: null,
        reason: "ORDER_NOT_FOUND",
      };
    }

    if (order.driverId) {
      return {
        assigned: false,
        orderId: order.id,
        driverId: order.driverId,
        reason: "ALREADY_ASSIGNED",
      };
    }

    const availableDrivers = await tx.driver.findMany({
      where: {
        status: "AVAILABLE",
        ...(order.organizationId ? { organizationId: order.organizationId } : {}),
      },
      select: {
        id: true,
        latitude: true,
        longitude: true,
      },
    });

    if (availableDrivers.length === 0) {
      return {
        assigned: false,
        orderId: order.id,
        driverId: null,
        reason: "NO_AVAILABLE_DRIVERS",
      };
    }

    const driverIds = availableDrivers.map((driver) => driver.id);

    const activeOrderCounts = await tx.order.groupBy({
      by: ["driverId"],
      where: {
        driverId: {
          in: driverIds,
        },
        NOT: {
          status: {
            in: Array.from(TERMINAL_ORDER_STATUSES),
          },
        },
      },
      _count: {
        _all: true,
      },
    });

    const activeCountByDriverId = new Map<string, number>();
    for (const item of activeOrderCounts) {
      if (item.driverId) {
        activeCountByDriverId.set(item.driverId, item._count._all);
      }
    }

    const rankedCandidates: DriverCandidate[] = availableDrivers
      .map((driver) => ({
        id: driver.id,
        latitude: driver.latitude ?? null,
        longitude: driver.longitude ?? null,
        activeOrders: activeCountByDriverId.get(driver.id) ?? 0,
        distanceScore: buildDistanceScore({
          orderLat: order.driverLat ?? null,
          orderLng: order.driverLng ?? null,
          driverLat: driver.latitude ?? null,
          driverLng: driver.longitude ?? null,
        }),
      }))
      .sort((left, right) => {
        if (left.activeOrders !== right.activeOrders) {
          return left.activeOrders - right.activeOrders;
        }

        if (left.distanceScore !== right.distanceScore) {
          return left.distanceScore - right.distanceScore;
        }

        return left.id.localeCompare(right.id);
      });

    const bestDriver = rankedCandidates[0];

    const normalizedStatus = normalizeShipmentStatus(order.status);
    const shouldMarkAssigned = ['CREATED', 'PICKUP_REQUESTED'].includes(normalizedStatus);

    const assignmentUpdate = await tx.order.updateMany({
      where: {
        id: order.id,
        driverId: null,
      },
      data: {
        driverId: bestDriver.id,
        ...(shouldMarkAssigned
          ? {
              status: 'PICKUP_REQUESTED',
            }
          : {}),
      },
    });

    if (assignmentUpdate.count === 0) {
      return {
        assigned: false,
        orderId: order.id,
        driverId: null,
        reason: "ASSIGNMENT_RACE_CONDITION",
      };
    }

    await tx.driver.update({
      where: { id: bestDriver.id },
      data: { status: 'BUSY' },
    });

    const finalStatus = shouldMarkAssigned ? 'PICKUP_REQUESTED' : normalizedStatus;
    if (shouldMarkAssigned) {
      await createOrderStatusHistory({
        db: tx,
        orderId: order.id,
        status: finalStatus,
      });
    }

    await appendShipmentLog({
      orderId: order.id,
      status: finalStatus,
      updatedBy: 'AUTO_DISPATCH',
      note: `System assigned driver ${bestDriver.id}`,
    });

    return {
      assigned: true,
      orderId: order.id,
      driverId: bestDriver.id,
    };
  });
}
