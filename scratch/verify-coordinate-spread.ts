import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  const rows = await prisma.order.findMany({
    where: { lat: { not: null }, lng: { not: null }, driverId: { not: null } },
    select: { id: true, trackingId: true, lat: true, lng: true, driverId: true },
    take: 20,
  });

  const duplicateGroups = new Map<string, number>();
  for (const r of rows) {
    const key = `${r.lat?.toFixed(4)},${r.lng?.toFixed(4)}`;
    duplicateGroups.set(key, (duplicateGroups.get(key) || 0) + 1);
  }

  const overlapping = Array.from(duplicateGroups.values()).filter((v) => v > 1).reduce((a, b) => a + b, 0);

  console.log(JSON.stringify({
    sampledOrders: rows.length,
    overlappingInSample: overlapping,
    sample: rows.slice(0, 8).map((r) => ({ trackingId: r.trackingId, lat: r.lat, lng: r.lng, driverId: r.driverId }))
  }, null, 2));
}

run()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
