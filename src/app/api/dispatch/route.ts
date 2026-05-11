import { NextResponse } from "next/server";
import { runKMeans } from "@/lib/clustering";
import prisma from "@/lib/prisma";
import { assignBestDriver, getDistance } from "@/lib/dispatch";
import { getTenantContext, tenantScopeWhere } from "@/lib/tenant/context";
import { OrderService } from "@/services/order.service";
import { withAuth } from "@/lib/api/withAuth";
import { extractSystemAuditContext } from "@/lib/orders/audit-context";

type DispatchOrder = {
  id: string;
  lat: number;
  lng: number;
};

type WorkingDriver = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  activeOrders: number;
};

const SMART_WEIGHTS = {
  DISTANCE: 0.6,
  ACTIVE_ORDERS: 0.3,
  RANDOM: 0.1,
} as const;

function isTransactionTimeoutError(error: any) {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();
  return code === 'P2028' || (message.includes('transaction') && message.includes('timed out'));
}

function haversineKm(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const r = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((from.lat * Math.PI) / 180) * Math.cos((to.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function distanceSquared(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = a.lat - b.lat;
  const dLng = a.lng - b.lng;
  return dLat * dLat + dLng * dLng;
}

function assignNearestDriversToClusters(
  clusters: Array<{ id: string; centroid: { lat: number; lng: number }; points: Array<{ id: string; lat: number; lng: number }> }>,
  drivers: WorkingDriver[]
) {
  const unassignedDriverIds = new Set(drivers.map((driver) => driver.id));
  const clusterDriverByOrderId = new Map<string, string>();

  for (const cluster of clusters) {
    let nearest: WorkingDriver | null = null;
    let nearestDist = Number.POSITIVE_INFINITY;

    for (const driver of drivers) {
      if (!unassignedDriverIds.has(driver.id)) continue;

      const d = distanceSquared(cluster.centroid, {
        lat: driver.latitude,
        lng: driver.longitude,
      });

      if (d < nearestDist) {
        nearestDist = d;
        nearest = driver;
      }
    }

    if (!nearest) {
      for (const driver of drivers) {
        const d = distanceSquared(cluster.centroid, {
          lat: driver.latitude,
          lng: driver.longitude,
        });

        if (d < nearestDist) {
          nearestDist = d;
          nearest = driver;
        }
      }
    }

    if (!nearest) continue;

    unassignedDriverIds.delete(nearest.id);

    for (const point of cluster.points) {
      clusterDriverByOrderId.set(point.id, nearest.id);
    }
  }

  return clusterDriverByOrderId;
}

function selectBestDriver(order: DispatchOrder, candidateDrivers: WorkingDriver[]) {
  let best: WorkingDriver | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const driver of candidateDrivers) {
    const distance = haversineKm(
      { lat: driver.latitude, lng: driver.longitude },
      { lat: order.lat, lng: order.lng }
    );

    const score =
      distance * SMART_WEIGHTS.DISTANCE +
      driver.activeOrders * SMART_WEIGHTS.ACTIVE_ORDERS +
      Math.random() * SMART_WEIGHTS.RANDOM;

    if (score < bestScore) {
      bestScore = score;
      best = driver;
    }
  }

  return best;
}

function resolveClusterIdByPointId(
  clusters: Array<{ id: string; points: Array<{ id: string }> }>
): Record<string, string> {
  const byPointId: Record<string, string> = {};
  for (const cluster of clusters) {
    for (const point of cluster.points) {
      byPointId[point.id] = cluster.id;
    }
  }
  return byPointId;
}

function getLastTwoLocations(
  rows: Array<{ driverId: string; lat: number; lng: number; createdAt: Date }>
): Record<string, Array<{ lat: number; lng: number }>> {
  const byDriver: Record<string, Array<{ lat: number; lng: number }>> = {};
  for (const row of rows) {
    if (!byDriver[row.driverId]) {
      byDriver[row.driverId] = [];
    }
    if (byDriver[row.driverId].length < 2) {
      byDriver[row.driverId].push({ lat: row.lat, lng: row.lng });
    }
  }
  return byDriver;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : '';

    // Single-order smart dispatch mode: POST { orderId }
    if (orderId) {
      const tenantContext = await getTenantContext(req);
      const scopedWhere = tenantScopeWhere(tenantContext);

      const order = await prisma.order.findFirst({
        where: {
          ...scopedWhere,
          id: orderId,
        } as any,
        select: {
          id: true,
          lat: true,
          lng: true,
          driverLat: true,
          driverLng: true,
        },
      });

      if (!order) {
        return NextResponse.json({ success: false, message: "Order not found." }, { status: 404 });
      }

      const orderLat = Number(order.lat ?? order.driverLat);
      const orderLng = Number(order.lng ?? order.driverLng);
      if (!Number.isFinite(orderLat) || !Number.isFinite(orderLng)) {
        return NextResponse.json(
          { success: false, message: "Order coordinates are missing or invalid." },
          { status: 400 }
        );
      }

      const dbDrivers = await prisma.driver.findMany({
        where: scopedWhere as any,
        select: {
          id: true,
          name: true,
          status: true,
          latitude: true,
          longitude: true,
        },
      });

      const driverIds = dbDrivers.map((driver) => driver.id);
      const activeOrderCounts = driverIds.length
        ? await prisma.order.groupBy({
            by: ["driverId"],
            where: {
              ...scopedWhere,
              driverId: { in: driverIds },
              NOT: {
                status: {
                  in: ["DELIVERED", "FAILED", "RETURNED", "RETURNED_TO_MERCHANT", "CANCELLED"],
                },
              },
            } as any,
            _count: { _all: true },
          })
        : [];

      const activeByDriverId = new Map<string, number>();
      for (const row of activeOrderCounts) {
        if (row.driverId) {
          activeByDriverId.set(row.driverId, row._count._all);
        }
      }

      const activeDriverOrders = driverIds.length
        ? await prisma.order.findMany({
            where: {
              ...scopedWhere,
              driverId: { in: driverIds },
              NOT: {
                status: {
                  in: ["DELIVERED", "FAILED", "RETURNED", "RETURNED_TO_MERCHANT", "CANCELLED"],
                },
              },
            } as any,
            select: {
              id: true,
              driverId: true,
              lat: true,
              lng: true,
              driverLat: true,
              driverLng: true,
            },
          })
        : [];

      const recentLocations = driverIds.length
        ? await prisma.driverLocation.findMany({
            where: { driverId: { in: driverIds } },
            orderBy: { createdAt: "desc" },
            select: {
              driverId: true,
              lat: true,
              lng: true,
              createdAt: true,
            },
          })
        : [];

      const recentByDriver = getLastTwoLocations(recentLocations);

      const clusterPoints: Array<{ id: string; lat: number; lng: number }> = [];
      clusterPoints.push({ id: `target:${order.id}`, lat: orderLat, lng: orderLng });

      for (const driver of dbDrivers) {
        if (Number.isFinite(driver.latitude) && Number.isFinite(driver.longitude)) {
          clusterPoints.push({
            id: `driver:${driver.id}`,
            lat: Number(driver.latitude),
            lng: Number(driver.longitude),
          });
        }
      }

      for (const activeOrder of activeDriverOrders) {
        const lat = Number(activeOrder.lat ?? activeOrder.driverLat);
        const lng = Number(activeOrder.lng ?? activeOrder.driverLng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          clusterPoints.push({
            id: `active:${activeOrder.id}`,
            lat,
            lng,
          });
        }
      }

      const k = Math.max(1, Math.min(dbDrivers.length || 1, clusterPoints.length));
      const clusters = runKMeans(clusterPoints, k);
      const clusterIdByPointId = resolveClusterIdByPointId(clusters as any);
      const orderClusterId = clusterIdByPointId[`target:${order.id}`] || null;

      const driverClusterById: Record<string, string | null> = {};
      for (const driver of dbDrivers) {
        driverClusterById[driver.id] = clusterIdByPointId[`driver:${driver.id}`] || null;
      }

      const driverHasBatchInOrderClusterById: Record<string, boolean> = {};
      for (const activeOrder of activeDriverOrders) {
        const driverId = String(activeOrder.driverId || "");
        if (!driverId || !orderClusterId) continue;
        const activeOrderClusterId = clusterIdByPointId[`active:${activeOrder.id}`] || null;
        if (activeOrderClusterId && activeOrderClusterId === orderClusterId) {
          driverHasBatchInOrderClusterById[driverId] = true;
        }
      }

      const driverMovingTowardById: Record<string, boolean> = {};
      for (const driver of dbDrivers) {
        const timeline = recentByDriver[driver.id] || [];
        if (timeline.length < 2) {
          driverMovingTowardById[driver.id] = false;
          continue;
        }

        const latest = timeline[0];
        const previous = timeline[1];
        const previousDistance = getDistance(previous.lat, previous.lng, orderLat, orderLng);
        const latestDistance = getDistance(latest.lat, latest.lng, orderLat, orderLng);
        driverMovingTowardById[driver.id] = latestDistance <= previousDistance;
      }

      const scoredDrivers = dbDrivers
        .filter((driver) => Number.isFinite(driver.latitude) && Number.isFinite(driver.longitude))
        .map((driver) => ({
          id: driver.id,
          name: driver.name,
          lat: Number(driver.latitude),
          lng: Number(driver.longitude),
          status: String(driver.status || "").toLowerCase(),
          activeOrders: activeByDriverId.get(driver.id) || 0,
        }));

      const best = assignBestDriver(
        {
          lat: orderLat,
          lng: orderLng,
        },
        scoredDrivers,
        {
          mode: 'advanced',
          orderClusterId,
          driverClusterById,
          driverMovingTowardById,
          driverHasBatchInOrderClusterById,
        }
      );

      if (!best) {
        return NextResponse.json({ success: false, message: "No available drivers found." }, { status: 200 });
      }

      const assignment = await OrderService.assignDriver({
        orderId: order.id,
        driverId: best.driver.id,
        source: 'AUTO',
        auditContext: extractSystemAuditContext({
          organizationId: tenantContext.organizationId,
          tenantId: tenantContext.tenantId,
          source: 'AUTO_DISPATCH',
        }),
      });

      if (!assignment.applied) {
        return NextResponse.json(
          {
            success: false,
            message: "Assignment was skipped.",
            reason: assignment.reason,
            driver: {
              id: best.driver.id,
              name: best.driver.name || "Assigned Driver",
            },
          },
          { status: 200 }
        );
      }

      return NextResponse.json({
        success: true,
        orderId: order.id,
        driverId: best.driverId,
        distance: best.distance,
        eta: best.eta,
        driver: {
          id: best.driver.id,
          name: best.driver.name || "Assigned Driver",
        },
        score: best.score,
        decision: {
          label: "Best match based on ETA & load",
          etaMinutes: Math.max(1, Math.round(best.etaMinutes)),
          load: best.activeOrders,
          cluster: best.clusterId || orderClusterId || "Zone 1",
          clusterPenalty: best.clusterPenalty,
          directionPenalty: best.directionPenalty,
          batchingBonus: best.batchingBonus,
        },
      });
    }

    const { orders, drivers } = body;

    const normalizedOrders = (Array.isArray(orders) ? orders : [])
      .map((order) => ({
        id: String(order?.id || ''),
        lat: Number(order?.lat),
        lng: Number(order?.lng),
      }))
      .filter((order): order is DispatchOrder =>
        order.id.length > 0 && Number.isFinite(order.lat) && Number.isFinite(order.lng)
      );

    const normalizedDrivers = (Array.isArray(drivers) ? drivers : [])
      .map((driver) => ({
        id: String(driver?.id || ''),
        name: String(driver?.name || ''),
        latitude: Number(driver?.latitude),
        longitude: Number(driver?.longitude),
        status: String(driver?.status || ''),
        activeOrders: Number(driver?.activeOrders ?? driver?.ordersCount ?? 0),
      }))
      .filter((driver): driver is { id: string; name: string; latitude: number; longitude: number; status: string; activeOrders: number } =>
        driver.id.length > 0 &&
        driver.name.length > 0 &&
        Number.isFinite(driver.latitude) &&
        Number.isFinite(driver.longitude) &&
        Number.isFinite(driver.activeOrders)
      );

    console.log("[Dispatch] Received batch request with Orders:", normalizedOrders.length, "Drivers:", normalizedDrivers.length);

    const availableDrivers: WorkingDriver[] = normalizedDrivers
      .filter((driver) => driver.status.toLowerCase() === 'available')
      .map((driver) => ({
        id: driver.id,
        name: driver.name,
        latitude: driver.latitude,
        longitude: driver.longitude,
        activeOrders: Math.max(0, Math.floor(driver.activeOrders)),
      }));

    console.log("[Dispatch] AVAILABLE DRIVERS:", availableDrivers.length);

    const tenantContext = await getTenantContext(req);

    if (normalizedOrders.length === 0 || availableDrivers.length === 0) {
      return NextResponse.json({ assignments: [] });
    }

    const orderPoints = normalizedOrders.map((order) => ({
      id: order.id,
      lat: order.lat,
      lng: order.lng,
    }));

    console.log("[Clustering] Running KMeans...");
    const clusters = runKMeans(orderPoints, availableDrivers.length);
    const clusterDriverByOrderId = assignNearestDriversToClusters(clusters, availableDrivers);

    const assignments: Array<{ orderId: string; driverId: string | null; driverName?: string }> = [];

    for (const order of normalizedOrders) {
      console.log("[Dispatch] Processing order:", order.id);

      const preferredDriverId = clusterDriverByOrderId.get(order.id);
      const clusterPreferred = preferredDriverId
        ? availableDrivers.filter((driver) => driver.id === preferredDriverId)
        : [];

      const candidatePool = clusterPreferred.length > 0 ? clusterPreferred : availableDrivers;
      
      const dispatchCandidates = candidatePool.map(d => ({
        id: d.id,
        latitude: d.latitude,
        longitude: d.longitude,
        ordersCount: d.activeOrders,
        status: 'available',
        name: d.name,
      }));

      const dispatchResult = assignBestDriver(order, dispatchCandidates);
      const bestDriver = dispatchResult 
        ? candidatePool.find(d => d.id === dispatchResult.driverId) || null
        : null;

      if (!bestDriver) {
        console.warn("[Dispatch] ❌ NO DRIVER FOUND for order:", order.id);
        assignments.push({ orderId: order.id, driverId: null });
        continue;
      }

      try {
        const assignment = await OrderService.assignDriver({
          orderId: order.id,
          driverId: bestDriver.id,
          source: 'AUTO',
          auditContext: extractSystemAuditContext({
            organizationId: tenantContext.organizationId,
            tenantId: tenantContext.tenantId,
            source: 'AUTO_DISPATCH',
          }),
        });

        if (!assignment.applied) {
          console.warn("[Dispatch] ⚠️ AUTO ASSIGN SKIPPED:", order.id, assignment.reason);
          assignments.push({ orderId: order.id, driverId: assignment.nextDriverId });
          continue;
        }

        console.log("[Dispatch] ✅ DB UPDATED:", order.id, bestDriver.id);
      } catch (dbError) {
        console.error("[Dispatch] ❌ DB UPDATE FAILED:", order.id, dbError);
        assignments.push({ orderId: order.id, driverId: null });
        continue;
      }

      bestDriver.activeOrders += 1;
      assignments.push({
        orderId: order.id,
        driverId: bestDriver.id,
        driverName: bestDriver.name,
      });
      console.log("[Dispatch] ✅ Assigned:", order.id, "→", bestDriver.id);
    }

    return NextResponse.json({ assignments });
  } catch (error) {
    console.error("[Dispatch] Dispatch API error", {
      timeout: isTransactionTimeoutError(error),
      code: String((error as any)?.code || ''),
      message: String((error as any)?.message || 'Unknown error'),
    });
    return NextResponse.json(
      {
        success: false,
        assignments: [],
        message: "Dispatch failed",
        timeout: isTransactionTimeoutError(error),
      },
      { status: 500 }
    );
  }
}
