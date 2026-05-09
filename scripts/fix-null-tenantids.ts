/**
 * fix-null-tenantids.ts
 *
 * Finds the default tenant (linked to default-org-id) and backfills tenantId
 * on every Order and Driver row where it is currently NULL.
 *
 * Rules:
 *   - Never overwrites an existing tenantId
 *   - Matches records by organizationId first; falls back to "any null record"
 *     that belongs to the default org
 *   - Safe to run multiple times (idempotent)
 *
 * Usage:
 *   npx tsx scripts/fix-null-tenantids.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_ORG_ID = process.env.DEV_FALLBACK_ORG_ID ?? 'default-org-id';

async function main() {
  console.log('\n🔧  Backfilling null tenantIds\n');

  // ── 1. Resolve default tenant ────────────────────────────────────────────

  const tenant = await (prisma as any).tenant.findUnique({
    where: { organizationId: DEFAULT_ORG_ID },
  });

  if (!tenant) {
    console.error(`✗  No Tenant found for organizationId="${DEFAULT_ORG_ID}".`);
    console.error(`   Run "npm run db:seed:dev" first to bootstrap the default tenant.`);
    process.exit(1);
  }

  const TENANT_ID: string = tenant.id;
  console.log(`  Default tenantId : ${TENANT_ID}`);
  console.log(`  Organization     : ${DEFAULT_ORG_ID}\n`);

  // ── 2. Count before ──────────────────────────────────────────────────────

  const [driversBefore, ordersBefore] = await Promise.all([
    prisma.driver.count({ where: { tenantId: null } }),
    prisma.order.count({ where: { tenantId: null } }),
  ]);

  console.log(`  Drivers with null tenantId : ${driversBefore}`);
  console.log(`  Orders  with null tenantId : ${ordersBefore}\n`);

  if (driversBefore === 0 && ordersBefore === 0) {
    console.log('  ✓  Nothing to fix — all records already have tenantId.\n');
    return;
  }

  // ── 3. Build org → tenantId map for every org that has null records ────────

  // Collect distinct organizationIds that still have null tenantId
  const nullDriverOrgs = await prisma.driver.findMany({
    where: { tenantId: null },
    select: { organizationId: true },
    distinct: ['organizationId'],
  });
  const nullOrderOrgs = await prisma.order.findMany({
    where: { tenantId: null },
    select: { organizationId: true },
    distinct: ['organizationId'],
  });

  const allOrgIds = new Set<string | null>(
    [...nullDriverOrgs, ...nullOrderOrgs].map((r) => r.organizationId)
  );

  // For each org, resolve or create a Tenant
  const orgToTenant = new Map<string, string>(); // orgId → tenantId

  for (const orgId of allOrgIds) {
    if (!orgId) {
      // Truly orphaned rows → assign to default tenant
      orgToTenant.set('__null__', TENANT_ID);
      continue;
    }

    const t = await (prisma as any).tenant.findUnique({ where: { organizationId: orgId } });

    if (t) {
      orgToTenant.set(orgId, t.id);
    } else {
      // No tenant yet for this org → upsert one now
      const org = await prisma.organization.findUnique({ where: { id: orgId } });
      const newTenant = await (prisma as any).tenant.upsert({
        where: { organizationId: orgId },
        update: {},
        create: {
          organizationId: orgId,
          companyName: org?.name ?? orgId,
          brandColor: '#EFFF3A',
        },
      });
      orgToTenant.set(orgId, newTenant.id);
      console.log(`  ✓  Auto-created tenant for org ${orgId} → ${newTenant.id}`);
    }
  }

  // ── 4. Fix Drivers ───────────────────────────────────────────────────────

  let driversFixed = 0;

  if (driversBefore > 0) {
    for (const [orgKey, tid] of orgToTenant) {
      const orgFilter = orgKey === '__null__' ? null : orgKey;
      const r = await prisma.driver.updateMany({
        where: { tenantId: null, organizationId: orgFilter as any },
        data: {
          tenantId: tid,
          ...(orgFilter === null ? { organizationId: DEFAULT_ORG_ID } : {}),
        },
      });
      driversFixed += r.count;
    }
    console.log(`  ✓  Drivers fixed : ${driversFixed}`);
  }

  // ── 5. Fix Orders ────────────────────────────────────────────────────────

  let ordersFixed = 0;

  if (ordersBefore > 0) {
    for (const [orgKey, tid] of orgToTenant) {
      const orgFilter = orgKey === '__null__' ? null : orgKey;
      const r = await prisma.order.updateMany({
        where: { tenantId: null, organizationId: orgFilter as any },
        data: {
          tenantId: tid,
          ...(orgFilter === null ? { organizationId: DEFAULT_ORG_ID } : {}),
        },
      });
      ordersFixed += r.count;
    }
    console.log(`  ✓  Orders  fixed : ${ordersFixed}`);
  }

  // ── 5. Count after ───────────────────────────────────────────────────────

  const [driversAfter, ordersAfter] = await Promise.all([
    prisma.driver.count({ where: { tenantId: null } }),
    prisma.order.count({ where: { tenantId: null } }),
  ]);

  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Backfill complete

  Drivers still null : ${driversAfter}
  Orders  still null : ${ordersAfter}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);

  if (driversAfter > 0 || ordersAfter > 0) {
    console.warn(
      `  ⚠  Some records still have null tenantId — they belong to other\n` +
      `     organizations not handled by this script.\n`
    );
  }
}

main()
  .catch((err) => {
    console.error('\n✗ Script failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
