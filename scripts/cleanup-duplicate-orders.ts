/**
 * Cleanup script: removes duplicate orders from the database.
 *
 * A "duplicate" is defined as rows sharing the same trackingId.
 * For each group, the LATEST order (by createdAt) is kept; the rest are deleted.
 *
 * Run with:
 *   npx ts-node --project tsconfig.json scripts/cleanup-duplicate-orders.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔍 Scanning for duplicate orders...');

  // Fetch all orders, sorted oldest-first so we can keep the latest
  const allOrders = await prisma.order.findMany({
    select: { id: true, trackingId: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });

  // Group by trackingId
  const groups = new Map<string, typeof allOrders>();
  for (const order of allOrders) {
    const key = order.trackingId;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(order);
  }

  // Collect IDs to delete (all except the last in each group)
  const toDelete: string[] = [];
  for (const [trackingId, orders] of groups.entries()) {
    if (orders.length > 1) {
      console.log(`  ⚠️  trackingId "${trackingId}" has ${orders.length} duplicates — keeping latest.`);
      // Keep last (latest) entry; delete all others
      const duplicateIds = orders.slice(0, -1).map(o => o.id);
      toDelete.push(...duplicateIds);
    }
  }

  if (toDelete.length === 0) {
    console.log('✅ No duplicates found. Database is clean.');
    return;
  }

  console.log(`\n🗑️  Deleting ${toDelete.length} duplicate rows...`);
  const result = await prisma.order.deleteMany({
    where: { id: { in: toDelete } },
  });

  console.log(`✅ Done. Deleted ${result.count} duplicate orders.`);
}

main()
  .catch(err => {
    console.error('❌ Script failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
