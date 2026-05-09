/**
 * fix-order-coordinates.ts
 *
 * Backfills missing order coordinates for tracking map visibility.
 *
 * Behavior:
 *  - Only updates records with missing lat/lng (never overwrites both valid values)
 *  - Uses assigned driver coordinates when available
 *  - Falls back to latest DriverLocation for that driver
 *  - Falls back to another org driver with coordinates
 *  - Final fallback: Cairo default coordinate with deterministic jitter
 *
 * NOTE:
 *  - Schema has no pickupLat/pickupLng fields. Tracking uses lat/lng and driverLat/driverLng,
 *    so this script fills those existing fields only (no schema changes).
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CAIRO_DEFAULT: [number, number] = [30.0444, 31.2357];

function hashNumber(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function jitterAround(base: [number, number], seed: string): [number, number] {
  const h = hashNumber(seed);
  // About +/- 0.006 degrees max (~650m), enough to unstack markers while
  // remaining in the same city area.
  const latDelta = ((h % 200) - 100) * 0.00006;
  const lngDelta = (((Math.floor(h / 200)) % 200) - 100) * 0.00006;
  return [base[0] + latDelta, base[1] + lngDelta];
}

async function getLatestDriverLocationByDriverId(driverIds: string[]) {
  if (driverIds.length === 0) return new Map<string, [number, number]>();

  const rows = await prisma.driverLocation.findMany({
    where: { driverId: { in: driverIds } },
    orderBy: { createdAt: 'desc' },
  });

  const latest = new Map<string, [number, number]>();
  for (const row of rows) {
    if (!latest.has(row.driverId)) {
      latest.set(row.driverId, [row.lat, row.lng]);
    }
  }
  return latest;
}

async function main() {
  console.log('\n📍 Backfilling missing order coordinates\n');

  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { lat: null },
        { lng: null },
      ],
    },
    select: {
      id: true,
      trackingId: true,
      organizationId: true,
      driverId: true,
      lat: true,
      lng: true,
      driverLat: true,
      driverLng: true,
    },
  });

  console.log(`  Orders with missing lat/lng: ${orders.length}`);
  if (orders.length === 0) {
    console.log('  ✓ Nothing to fix.\n');
    return;
  }

  const driverIds = Array.from(new Set(orders.map((o) => o.driverId).filter((v): v is string => Boolean(v))));
  const orgIds = Array.from(new Set(orders.map((o) => o.organizationId).filter((v): v is string => Boolean(v))));

  const [drivers, latestLocations] = await Promise.all([
    prisma.driver.findMany({
      where: {
        OR: [
          { id: { in: driverIds } },
          { organizationId: { in: orgIds } },
        ],
      },
      select: {
        id: true,
        organizationId: true,
        latitude: true,
        longitude: true,
      },
    }),
    getLatestDriverLocationByDriverId(driverIds),
  ]);

  const driverCoordById = new Map<string, [number, number]>();
  const firstOrgDriverCoord = new Map<string, [number, number]>();

  for (const d of drivers) {
    const fromDriver =
      typeof d.latitude === 'number' && typeof d.longitude === 'number'
        ? ([d.latitude, d.longitude] as [number, number])
        : null;

    const fromLocation = latestLocations.get(d.id) ?? null;
    const coord = fromDriver ?? fromLocation;
    if (!coord) continue;

    driverCoordById.set(d.id, coord);

    if (d.organizationId && !firstOrgDriverCoord.has(d.organizationId)) {
      firstOrgDriverCoord.set(d.organizationId, coord);
    }
  }

  let updated = 0;

  for (const order of orders) {
    let target: [number, number] | null = null;

    // Prefer explicit existing values if partially present.
    if (typeof order.lat === 'number' && typeof order.lng === 'number') {
      target = [order.lat, order.lng];
    }

    // Prefer assigned driver coordinate.
    if (!target && order.driverId) {
      const coord = driverCoordById.get(order.driverId);
      if (coord) {
        target = jitterAround(coord, order.id);
      }
    }

    // Fall back to same-org first known driver coordinate.
    if (!target && order.organizationId) {
      const coord = firstOrgDriverCoord.get(order.organizationId);
      if (coord) {
        target = jitterAround(coord, order.id);
      }
    }

    // Final fallback in Cairo area.
    if (!target) {
      target = jitterAround(CAIRO_DEFAULT, order.id);
    }

    const nextLat = typeof order.lat === 'number' ? order.lat : target[0];
    const nextLng = typeof order.lng === 'number' ? order.lng : target[1];
    const nextDriverLat = typeof order.driverLat === 'number' ? order.driverLat : nextLat;
    const nextDriverLng = typeof order.driverLng === 'number' ? order.driverLng : nextLng;

    await prisma.order.update({
      where: { id: order.id },
      data: {
        lat: nextLat,
        lng: nextLng,
        driverLat: nextDriverLat,
        driverLng: nextDriverLng,
      },
    });

    updated += 1;
    process.stdout.write(`  ✓ ${order.trackingId || order.id}\n`);
  }

  const remaining = await prisma.order.count({
    where: {
      OR: [
        { lat: null },
        { lng: null },
      ],
    },
  });

  console.log(`\n  Updated orders: ${updated}`);
  console.log(`  Remaining missing lat/lng: ${remaining}\n`);
}

main()
  .catch((err) => {
    console.error('\n✗ Failed to fix order coordinates:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
