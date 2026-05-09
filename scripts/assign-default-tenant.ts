/**
 * assign-default-tenant.ts
 *
 * Fills tenantId = <default tenant> on drivers and orders that have tenantId = null
 * and belong to the default organization (organizationId = 'default-org-id').
 *
 * Records that already have a tenantId are never touched.
 *
 * Usage:
 *   npx tsx scripts/assign-default-tenant.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ORG_ID = process.env.DEV_FALLBACK_ORG_ID ?? 'default-org-id';

async function main() {
  console.log('\n🔧  Assigning default tenantId to unscoped records\n');

  // ── 1. Resolve tenant for the default org ─────────────────────────────────

  const tenant = await (prisma as any).tenant.findUnique({
    where: { organizationId: ORG_ID },
  });

  if (!tenant) {
    console.error(`✗ No Tenant found for organizationId "${ORG_ID}".`);
    console.error('  Run: npx tsx scripts/seed-default-tenant.ts  first.');
    process.exit(1);
  }

  const TENANT_ID: string = tenant.id;
  console.log(`  Default org    : ${ORG_ID}`);
  console.log(`  Default tenant : ${TENANT_ID}\n`);

  // ── 2. Drivers ─────────────────────────────────────────────────────────────

  // Count before so we can report accurately
  const driversBefore = await prisma.driver.count({
    where: { organizationId: ORG_ID, tenantId: null },
  });

  const driversResult = await prisma.driver.updateMany({
    where: { organizationId: ORG_ID, tenantId: null },
    data: { tenantId: TENANT_ID } as any,
  });

  console.log(`  Drivers updated : ${driversResult.count} / ${driversBefore} had null tenantId`);

  // Also update drivers that have the right tenantId already but no organizationId
  // (edge case — leave untouched: we promised not to overwrite tenantId)

  // ── 3. Orders ──────────────────────────────────────────────────────────────

  const ordersBefore = await prisma.order.count({
    where: { organizationId: ORG_ID, tenantId: null },
  });

  const ordersResult = await prisma.order.updateMany({
    where: { organizationId: ORG_ID, tenantId: null },
    data: { tenantId: TENANT_ID } as any,
  });

  console.log(`  Orders  updated : ${ordersResult.count} / ${ordersBefore} had null tenantId`);

  // ── 4. Summary ─────────────────────────────────────────────────────────────

  const remaining = {
    drivers: await prisma.driver.count({ where: { organizationId: ORG_ID, tenantId: null } }),
    orders:  await prisma.order.count({  where: { organizationId: ORG_ID, tenantId: null } }),
  };

  console.log(`\n  Remaining null tenantIds:`);
  console.log(`    Drivers : ${remaining.drivers}`);
  console.log(`    Orders  : ${remaining.orders}`);

  if (remaining.drivers === 0 && remaining.orders === 0) {
    console.log('\n✅  All records for the default org are now tenant-scoped.\n');
  } else {
    console.warn('\n⚠️   Some records still have null tenantId — they may belong to other orgs.\n');
  }
}

main()
  .catch((err) => {
    console.error('\n✗ Failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
