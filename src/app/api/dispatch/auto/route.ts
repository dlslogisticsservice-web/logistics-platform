import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// Haversine distance in km between two GPS points
function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Score driver for an order (lower = better)
function scoreDriver(driver: any, order: any, activeOrdersCount: number): number {
  const MAX_DISTANCE = 50;
  const MAX_ORDERS = 10;

  const driverLat = Number(driver.latitude) || 30.0444;
  const driverLng = Number(driver.longitude) || 31.2357;
  const orderLat = Number(order.lat) || 30.0444;
  const orderLng = Number(order.lng) || 31.2357;

  const distKm = haversineKm(driverLat, driverLng, orderLat, orderLng);
  const distScore = Math.min(distKm / MAX_DISTANCE, 1);
  const loadScore = Math.min(activeOrdersCount / MAX_ORDERS, 1);

  // 60% distance weight, 40% load weight
  return distScore * 0.6 + loadScore * 0.4;
}

export async function POST(request: Request) {
  try {
    const { organizationId, maxOrdersPerDriver = 5, dryRun = false } = await request.json();

    // 1. Get unassigned pending orders
    const pendingOrders = await prisma.order.findMany({
      where: {
        status: { in: ['CREATED', 'CONFIRMED'] },
        driverId: null,
        ...(organizationId ? { organizationId } : {}),
      },
      select: {
        id: true,
        trackingId: true,
        deliveryAddress: true,
        governorate: true,
        lat: true,
        lng: true,
        codAmount: true,
      },
      take: 100,
    });

    if (!pendingOrders.length) {
      return NextResponse.json({ message: 'No pending orders to dispatch', assigned: [] });
    }

    // 2. Get available drivers with their current load
    const drivers = await (prisma.driver as any).findMany({
      where: {
        status: { in: ['AVAILABLE', 'BUSY'] },
        ...(organizationId ? { organizationId } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        status: true,
        latitude: true,
        longitude: true,
        vehicleType: true,
        orders: {
          where: { status: { in: ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'] } },
          select: { id: true },
        },
      },
    });

    if (!drivers.length) {
      return NextResponse.json({ message: 'No available drivers', assigned: [] });
    }

    // 3. Greedy assignment algorithm
    const assignments: Array<{
      orderId: string;
      trackingId: string;
      driverId: string;
      driverName: string;
      distanceKm: number;
      score: number;
    }> = [];

    // Track current load per driver during this batch
    const driverLoad: Record<string, number> = {};
    for (const d of drivers) {
      driverLoad[d.id] = d.orders.length;
    }

    for (const order of pendingOrders) {
      // Find best driver for this order
      let bestDriver: any = null;
      let bestScore = Infinity;
      let bestDist = 0;

      for (const driver of drivers) {
        const currentLoad = driverLoad[driver.id] || 0;
        if (currentLoad >= maxOrdersPerDriver) continue;

        const score = scoreDriver(driver, order, currentLoad);
        if (score < bestScore) {
          bestScore = score;
          bestDriver = driver;
          bestDist = haversineKm(
            Number(driver.latitude) || 30.0444,
            Number(driver.longitude) || 31.2357,
            Number(order.lat) || 30.0444,
            Number(order.lng) || 31.2357
          );
        }
      }

      if (bestDriver) {
        assignments.push({
          orderId: order.id,
          trackingId: order.trackingId,
          driverId: bestDriver.id,
          driverName: bestDriver.name,
          distanceKm: Math.round(bestDist * 10) / 10,
          score: Math.round(bestScore * 100) / 100,
        });
        driverLoad[bestDriver.id] = (driverLoad[bestDriver.id] || 0) + 1;
      }
    }

    // 4. Apply assignments to DB (unless dry run)
    if (!dryRun && assignments.length) {
      for (const a of assignments) {
        await prisma.order.update({
          where: { id: a.orderId },
          data: { driverId: a.driverId, status: 'ASSIGNED' },
        });
        await (prisma.driver as any)
          .update({
            where: { id: a.driverId },
            data: { status: 'BUSY' },
          })
          .catch(() => {});
      }
    }

    return NextResponse.json({
      message: dryRun
        ? `Preview: ${assignments.length} orders would be assigned`
        : `Successfully assigned ${assignments.length} orders`,
      assigned: assignments,
      unassigned: pendingOrders.length - assignments.length,
      dryRun,
    });
  } catch (error: any) {
    console.error('[Auto Dispatch]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
