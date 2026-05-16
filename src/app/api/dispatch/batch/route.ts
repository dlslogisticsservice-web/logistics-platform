import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { runKMeans } from '@/lib/clustering';
import { OrderService } from '@/services/order.service';
import { extractSystemAuditContext } from '@/lib/orders/audit-context';
import { dispatchRateLimiter, getRateLimitId, applyRateLimitHeaders } from '@/lib/rate-limit';
import {
  buildTrip,
  groupOrders,
  resolvePriority,
  scoreDriverForGroup,
  type BatchDriver,
  type BatchOrder,
  type DispatchTrip,
} from '@/lib/dispatch/batch';

type BatchResult = {
  trips: DispatchTrip[];
  assignments: Array<{ orderId: string; driverId: string | null; applied: boolean }>;
};

type TenantCtx = Awaited<ReturnType<typeof getTenantContext>>;

function mapClusterByPoint(clusters: Array<{ id: string; points: Array<{ id: string }> }>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const cluster of clusters) {
    for (const point of cluster.points) {
      out[point.id] = cluster.id;
    }
  }
  return out;
}

async function buildBatchPlan(request: Request, tenantContext: TenantCtx): Promise<BatchResult> {
  const scope = tenantScopeWhere(tenantContext);

  const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
  const requestedOrderIds = Array.isArray(body?.orderIds)
    ? body.orderIds.map((id: unknown) => String(id || '').trim()).filter(Boolean)
    : [];

  const orderWhere: Prisma.OrderWhereInput = {
    ...(scope as Prisma.OrderWhereInput),
    ...(requestedOrderIds.length ? { id: { in: requestedOrderIds } } : {}),
    NOT: {
      status: { in: ['DELIVERED', 'FAILED', 'RETURNED', 'RETURNED_TO_MERCHANT', 'CANCELLED'] },
    },
    driverId: null,
  };

  const driverWhere: Prisma.DriverWhereInput = {
    ...(scope as Prisma.DriverWhereInput),
  };

  const [orders, drivers] = await Promise.all([
    prisma.order.findMany({
      where: orderWhere,
      select: {
        id: true,
        lat: true,
        lng: true,
        driverLat: true,
        driverLng: true,
        notes: true,
        status: true,
      },
      take: 300,
      orderBy: { createdAt: 'asc' },
    }),
    prisma.driver.findMany({
      where: driverWhere,
      select: {
        id: true,
        name: true,
        status: true,
        latitude: true,
        longitude: true,
      },
      take: 200,
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  const validOrders = orders
    .map((order) => ({
      id: order.id,
      lat: Number(order.lat ?? order.driverLat),
      lng: Number(order.lng ?? order.driverLng),
      rawPriority: /\bHIGH\b/i.test(String(order.notes || ''))
        ? 'HIGH'
        : /\bLOW\b/i.test(String(order.notes || ''))
          ? 'LOW'
          : 'MEDIUM',
    }))
    .filter((order) => Number.isFinite(order.lat) && Number.isFinite(order.lng));

  const validDrivers = drivers
    .map((driver) => ({
      id: driver.id,
      name: driver.name,
      status: String(driver.status || ''),
      lat: Number(driver.latitude),
      lng: Number(driver.longitude),
    }))
    .filter((driver) => Number.isFinite(driver.lat) && Number.isFinite(driver.lng));

  if (!validOrders.length || !validDrivers.length) {
    return { trips: [], assignments: [] };
  }

  const activeCountsRaw = await prisma.order.groupBy({
    by: ['driverId'],
    where: {
      ...(scope as Prisma.OrderWhereInput),
      driverId: { in: validDrivers.map((d) => d.id) },
      NOT: {
        status: { in: ['DELIVERED', 'FAILED', 'RETURNED', 'RETURNED_TO_MERCHANT', 'CANCELLED'] },
      },
    },
    _count: { _all: true },
  });

  const activeByDriver = new Map<string, number>();
  for (const row of activeCountsRaw) {
    if (row.driverId) activeByDriver.set(row.driverId, row._count._all);
  }

  const clusterPoints = [
    ...validOrders.map((order) => ({ id: `order:${order.id}`, lat: order.lat, lng: order.lng })),
    ...validDrivers.map((driver) => ({ id: `driver:${driver.id}`, lat: driver.lat, lng: driver.lng })),
  ];

  const k = Math.max(1, Math.min(validDrivers.length, validOrders.length, clusterPoints.length));
  const clusters = runKMeans(clusterPoints, k);
  const clusterByPointId = mapClusterByPoint(clusters);

  const batchOrders: BatchOrder[] = validOrders.map((order) => ({
    id: order.id,
    lat: order.lat,
    lng: order.lng,
    clusterId: clusterByPointId[`order:${order.id}`] || 'cluster-1',
    priority: resolvePriority(order.rawPriority),
  }));

  const batchDrivers: BatchDriver[] = validDrivers.map((driver) => ({
    id: driver.id,
    name: driver.name,
    status: String(driver.status || '').toLowerCase(),
    lat: driver.lat,
    lng: driver.lng,
    activeOrders: activeByDriver.get(driver.id) || 0,
    clusterId: clusterByPointId[`driver:${driver.id}`] || 'cluster-1',
    hasBatchInCluster: false,
  }));

  const orderGroups = groupOrders(batchOrders, 2);
  const trips: DispatchTrip[] = [];
  const assignments: Array<{ orderId: string; driverId: string | null; applied: boolean }> = [];

  for (const group of orderGroups) {
    for (const driver of batchDrivers) {
      driver.hasBatchInCluster = Boolean(
        trips.some((trip) => trip.driverId === driver.id && trip.orders.some((order) => order.clusterId === group[0].clusterId))
      );
    }

    const scored = batchDrivers
      .filter((driver) => driver.status === 'available')
      .map((driver) => scoreDriverForGroup(group, driver))
      .sort((a, b) => a.score - b.score);

    const winner = scored[0]?.driver;
    if (!winner) {
      for (const order of group) {
        assignments.push({ orderId: order.id, driverId: null, applied: false });
      }
      continue;
    }

    const trip = buildTrip(winner, group);
    trips.push(trip);

    for (const stop of trip.orders) {
      assignments.push({ orderId: stop.id, driverId: winner.id, applied: false });
    }

    winner.activeOrders += group.length;
  }

  const applyAssignments = request.method === 'POST' && body?.dryRun !== true;
  if (applyAssignments) {
    for (const item of assignments) {
      if (!item.driverId) continue;
      try {
        const auditContext = extractSystemAuditContext({
          organizationId: tenantContext.organizationId,
          tenantId: tenantContext.tenantId,
          source: 'AUTO_DISPATCH',
        });
        const result = await OrderService.assignDriver({ orderId: item.orderId, driverId: item.driverId, source: 'AUTO', auditContext });
        item.applied = Boolean(result.applied);
      } catch {
        item.applied = false;
      }
    }
  }

  return { trips, assignments };
}

export const POST = withAuth(async (request: Request) => {
  const orgId = request.headers.get('x-organization-id') ?? getRateLimitId(request);
  const limit = dispatchRateLimiter.check(`dispatch:${orgId}`);
  if (!limit.allowed) {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    applyRateLimitHeaders(headers, limit, 30);
    return new NextResponse(JSON.stringify({ success: false, message: 'Too many dispatch requests' }), { status: 429, headers });
  }
  try {
    const tenantContext = await getTenantContext(request);
    const result = await buildBatchPlan(request, tenantContext);
    return NextResponse.json({
      success: true,
      message: 'Batch dispatch completed.',
      trips: result.trips,
      assignments: result.assignments,
      assignedDriver: result.trips[0]
        ? { driverId: result.trips[0].driverId, trip: result.trips[0], route: result.trips[0].route }
        : null,
    });
  } catch (error) {
    console.error('[dispatch/batch] POST failed:', error);
    return NextResponse.json({ success: false, message: 'Batch dispatch failed.', trips: [], assignments: [] }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER'] });

export const GET = withAuth(async (request: Request) => {
  const orgId = request.headers.get('x-organization-id') ?? getRateLimitId(request);
  const limit = dispatchRateLimiter.check(`dispatch:${orgId}`);
  if (!limit.allowed) {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    applyRateLimitHeaders(headers, limit, 30);
    return new NextResponse(JSON.stringify({ success: false, message: 'Too many dispatch requests' }), { status: 429, headers });
  }
  try {
    const tenantContext = await getTenantContext(request);
    const result = await buildBatchPlan(request, tenantContext);
    return NextResponse.json({
      success: true,
      dryRun: true,
      trips: result.trips,
      assignments: result.assignments,
    });
  } catch (error) {
    console.error('[dispatch/batch] GET failed:', error);
    return NextResponse.json({ success: false, message: 'Batch dispatch preview failed.', trips: [], assignments: [] }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER'] });
