import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { runKMeans, type ClusterPoint, type ClusterResult } from '@/lib/clustering';

type DriverPoint = {
  id: string;
  name: string;
  phone: string;
  status: string;
  vehicleType?: string | null;
  lat: number;
  lng: number;
};

type ClusterWithDriver = ClusterResult & {
  driver: DriverPoint | null;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function toPointDistanceSquared(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const dLat = from.lat - to.lat;
  const dLng = from.lng - to.lng;
  return dLat * dLat + dLng * dLng;
}

function buildMockOrders(): ClusterPoint[] {
  return [
    { id: 'mock-order-1', lat: 30.0471, lng: 31.2382 },
    { id: 'mock-order-2', lat: 30.043, lng: 31.2315 },
    { id: 'mock-order-3', lat: 30.0528, lng: 31.2441 },
    { id: 'mock-order-4', lat: 30.0394, lng: 31.2278 },
    { id: 'mock-order-5', lat: 30.0335, lng: 31.2196 },
    { id: 'mock-order-6', lat: 30.0584, lng: 31.2535 },
  ];
}

function buildMockDrivers(): DriverPoint[] {
  return [
    {
      id: 'mock-driver-1',
      name: 'Driver One',
      phone: '01000000001',
      status: 'AVAILABLE',
      vehicleType: 'Car',
      lat: 30.045,
      lng: 31.236,
    },
    {
      id: 'mock-driver-2',
      name: 'Driver Two',
      phone: '01000000002',
      status: 'AVAILABLE',
      vehicleType: 'Motorbike',
      lat: 30.038,
      lng: 31.225,
    },
    {
      id: 'mock-driver-3',
      name: 'Driver Three',
      phone: '01000000003',
      status: 'AVAILABLE',
      vehicleType: 'Van',
      lat: 30.055,
      lng: 31.248,
    },
  ];
}

function assignNearestDrivers(clusters: ClusterResult[], drivers: DriverPoint[]): ClusterWithDriver[] {
  const availableDriverIds = new Set(drivers.map((driver) => driver.id));

  return clusters.map((cluster) => {
    let nearestDriver: DriverPoint | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const driver of drivers) {
      const isAvailable = availableDriverIds.has(driver.id);
      if (!isAvailable) continue;

      const distance = toPointDistanceSquared(cluster.centroid, driver);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestDriver = driver;
      }
    }

    if (!nearestDriver) {
      for (const driver of drivers) {
        const distance = toPointDistanceSquared(cluster.centroid, driver);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestDriver = driver;
        }
      }
    }

    if (nearestDriver) {
      availableDriverIds.delete(nearestDriver.id);
    }

    return {
      ...cluster,
      driver: nearestDriver,
    };
  });
}

async function loadOrdersFromDb(request: Request): Promise<ClusterPoint[]> {
  const tenantContext = await getTenantContext(request);
  const where = {
    ...tenantScopeWhere(tenantContext),
    status: {
      notIn: ['DELIVERED', 'CANCELLED'],
    },
  } as Record<string, unknown>;

  const orders = await prisma.order.findMany({
    where,
    take: 500,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      lat: true,
      lng: true,
      pickupLat: true,
      pickupLng: true,
      driverLat: true,
      driverLng: true,
    },
  });

  return orders
    .map((order) => ({
      id: order.id,
      lat: order.lat ?? order.pickupLat ?? order.driverLat,
      lng: order.lng ?? order.pickupLng ?? order.driverLng,
    }))
    .filter((point): point is ClusterPoint => isFiniteNumber(point.lat) && isFiniteNumber(point.lng));
}

async function loadDriversFromDb(request: Request): Promise<DriverPoint[]> {
  const tenantContext = await getTenantContext(request);

  const drivers = await prisma.driver.findMany({
    where: tenantScopeWhere(tenantContext),
    select: {
      id: true,
      name: true,
      phone: true,
      status: true,
      vehicleType: true,
      latitude: true,
      longitude: true,
    },
  });

  return drivers
    .map((driver) => ({
      id: driver.id,
      name: driver.name,
      phone: driver.phone,
      status: driver.status,
      vehicleType: driver.vehicleType,
      lat: driver.latitude,
      lng: driver.longitude,
    }))
    .filter((driver): driver is DriverPoint => isFiniteNumber(driver.lat) && isFiniteNumber(driver.lng));
}

export async function POST(request: Request) {
  try {
    let [points, drivers] = await Promise.all([
      loadOrdersFromDb(request),
      loadDriversFromDb(request),
    ]);

    if (drivers.length === 0 || points.length === 0) {
      points = points.length > 0 ? points : buildMockOrders();
      drivers = drivers.length > 0 ? drivers : buildMockDrivers();
    }

    if (drivers.length === 0 || points.length === 0) {
      return NextResponse.json([] as ClusterWithDriver[]);
    }

    const k = drivers.length;
    const clusters = runKMeans(points, k);
    const withDrivers = assignNearestDrivers(clusters, drivers);

    return NextResponse.json(withDrivers);
  } catch (error) {
    console.error('POST /api/clustering/run failed:', error);

    const mockPoints = buildMockOrders();
    const mockDrivers = buildMockDrivers();
    const clusters = runKMeans(mockPoints, mockDrivers.length);
    const withDrivers = assignNearestDrivers(clusters, mockDrivers);

    return NextResponse.json(withDrivers);
  }
}
