/**
 * seed-default-tenant.ts
 *
 * Idempotent seed that creates the default tenant used by the dev fallback
 * in src/lib/tenant/context.ts plus a set of sample records:
 *   - 1 default organization  (id = "default-org-id")
 *   - 1 tenant linked to that org
 *   - 1 merchant
 *   - 1 customer
 *   - 3 drivers  (with latitude/longitude and DriverLocation rows)
 *   - 5 orders   (assigned to drivers, with coordinates)
 *
 * Safe to run multiple times — every record is upserted or skipped when
 * already present.
 *
 * Usage:
 *   npx tsx scripts/seed-default-tenant.ts
 *   # or add to package.json:  "db:seed:dev": "tsx scripts/seed-default-tenant.ts"
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ─── Constants ────────────────────────────────────────────────────────────────

const ORG_ID = process.env.DEV_FALLBACK_ORG_ID ?? 'default-org-id';

/** Cairo area coordinates used as base for simulated driver/order positions */
const CAIRO_BASE = { lat: 30.0444, lng: 31.2357 };

function hashNumber(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Deterministic pseudo-random offset so repeated runs remain stable/idempotent,
 * while markers are spread enough to avoid visual overlap.
 */
function jitterAround(baseLat: number, baseLng: number, seed: string, maxDelta = 0.006): { lat: number; lng: number } {
  const h = hashNumber(seed);
  const unitA = (h % 1000) / 1000;
  const unitB = (Math.floor(h / 1000) % 1000) / 1000;
  const lat = baseLat + (unitA * 2 - 1) * maxDelta;
  const lng = baseLng + (unitB * 2 - 1) * maxDelta;
  return { lat, lng };
}

// ─── Sample data ──────────────────────────────────────────────────────────────

const DRIVERS = [
  {
    id: 'dev-driver-001',
    name: 'Ahmed Kareem',
    phone: '01001000001',
    vehicleType: 'Motorcycle',
    status: 'AVAILABLE',
    driverType: 'BOTH',
    latitude: CAIRO_BASE.lat + 0.012,
    longitude: CAIRO_BASE.lng + 0.008,
  },
  {
    id: 'dev-driver-002',
    name: 'Omar Youssef',
    phone: '01001000002',
    vehicleType: 'Car',
    status: 'AVAILABLE',
    driverType: 'BOTH',
    latitude: CAIRO_BASE.lat - 0.009,
    longitude: CAIRO_BASE.lng + 0.021,
  },
  {
    id: 'dev-driver-003',
    name: 'Nour Ibrahim',
    phone: '01001000003',
    vehicleType: 'Van',
    status: 'AVAILABLE',
    driverType: 'LOGISTICS',
    latitude: CAIRO_BASE.lat + 0.025,
    longitude: CAIRO_BASE.lng - 0.014,
  },
] as const;

/** Each order entry keeps a small offset from Cairo center so pins are spread on the map */
const ORDER_SEEDS = [
  {
    id: 'dev-order-001',
    trackingId: 'DEV-TRK-001',
    customerName: 'Fatima Ali',
    customerPhone: '01099000001',
    deliveryAddress: '12 Tahrir Square, Cairo',
    governorate: 'Cairo',
    codAmount: 450,
    lat: CAIRO_BASE.lat + 0.005,
    lng: CAIRO_BASE.lng + 0.003,
    driverIndex: 0,   // dev-driver-001
    status: 'OUT_FOR_DELIVERY',
  },
  {
    id: 'dev-order-002',
    trackingId: 'DEV-TRK-002',
    customerName: 'Sara Mohamed',
    customerPhone: '01099000002',
    deliveryAddress: '7 Nasr City Street, Cairo',
    governorate: 'Cairo',
    codAmount: 1200,
    lat: CAIRO_BASE.lat - 0.011,
    lng: CAIRO_BASE.lng + 0.017,
    driverIndex: 1,   // dev-driver-002
    status: 'PICKED_UP',
  },
  {
    id: 'dev-order-003',
    trackingId: 'DEV-TRK-003',
    customerName: 'Hassan Khalil',
    customerPhone: '01099000003',
    deliveryAddress: '3 Mohandessin Ave, Giza',
    governorate: 'Giza',
    codAmount: 750,
    lat: CAIRO_BASE.lat + 0.019,
    lng: CAIRO_BASE.lng - 0.009,
    driverIndex: 2,   // dev-driver-003
    status: 'OUT_FOR_DELIVERY',
  },
  {
    id: 'dev-order-004',
    trackingId: 'DEV-TRK-004',
    customerName: 'Layla Samir',
    customerPhone: '01099000004',
    deliveryAddress: '20 Alexandria Road, Giza',
    governorate: 'Giza',
    codAmount: 320,
    lat: CAIRO_BASE.lat - 0.004,
    lng: CAIRO_BASE.lng + 0.031,
    driverIndex: 0,   // dev-driver-001
    status: 'CREATED',
  },
  {
    id: 'dev-order-005',
    trackingId: 'DEV-TRK-005',
    customerName: 'Youssef Badr',
    customerPhone: '01099000005',
    deliveryAddress: '55 Heliopolis Street, Cairo',
    governorate: 'Cairo',
    codAmount: 2100,
    lat: CAIRO_BASE.lat + 0.033,
    lng: CAIRO_BASE.lng + 0.011,
    driverIndex: 1,   // dev-driver-002
    status: 'CREATED',
  },
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function log(msg: string) {
  process.stdout.write(`  ${msg}\n`);
}

function ok(entity: string, id: string, wasCreated: boolean) {
  const badge = wasCreated ? '✓ created' : '↩ exists ';
  log(`${badge}  ${entity.padEnd(16)} ${id}`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🌱  Seeding default tenant sample data\n');

  // ── 1. Organization ───────────────────────────────────────────────────────

  const orgBefore = await prisma.organization.findUnique({ where: { id: ORG_ID } });
  const org = await prisma.organization.upsert({
    where: { id: ORG_ID },
    update: {},
    create: {
      id: ORG_ID,
      name: 'Default Logistics Organization',
      country: 'Egypt',
      currency: 'EGP',
      subscriptionPlan: 'PRO',
      subscriptionState: 'ACTIVE',
      status: 'ACTIVE',
    },
  });
  ok('Organization', org.id, !orgBefore);

  // ── 2. Tenant ─────────────────────────────────────────────────────────────

  const tenantBefore = await (prisma as any).tenant.findUnique({ where: { organizationId: ORG_ID } });
  const tenant = await (prisma as any).tenant.upsert({
    where: { organizationId: ORG_ID },
    update: {},
    create: {
      organizationId: ORG_ID,
      companyName: org.name,
      brandColor: '#EFFF3A',
    },
  });
  ok('Tenant', tenant.id, !tenantBefore);

  const TENANT_ID: string = tenant.id;

  // ── 3. Merchant ───────────────────────────────────────────────────────────

  const merchantBefore = await prisma.merchant.findFirst({ where: { organizationId: ORG_ID } });
  const merchant = merchantBefore ?? await prisma.merchant.create({
    data: {
      organizationId: ORG_ID,
      companyName: 'Default E-Commerce Co.',
      name: 'Default E-Commerce Co.',
      contactName: 'Admin User',
      phone: '01000000000',
      email: 'admin@default-org.dev',
      address: 'Cairo, Egypt',
      country: 'Egypt',
      shippingStatus: 'ACTIVE',
      isShippingMerchant: true,
    },
  });
  ok('Merchant', merchant.id, !merchantBefore);

  // ── 4. Customer ───────────────────────────────────────────────────────────

  const customerBefore = await prisma.customer.findFirst({ where: { organizationId: ORG_ID } });
  const customer = customerBefore ?? await prisma.customer.create({
    data: {
      organizationId: ORG_ID,
      name: 'Default Customer',
      phone: '01099999999',
      address: 'Cairo, Egypt',
    },
  });
  ok('Customer', customer.id, !customerBefore);

  // ── 5. Drivers with locations ─────────────────────────────────────────────

  console.log('');
  const driverIds: string[] = [];

  for (const d of DRIVERS) {
    const existing = await prisma.driver.findUnique({ where: { id: d.id } });
    const driverPos = jitterAround(d.latitude, d.longitude, d.id, 0.0045);

    const driver = existing ?? await prisma.driver.create({
      data: {
        id: d.id,
        organizationId: ORG_ID,
        tenantId: TENANT_ID,
        name: d.name,
        phone: d.phone,
        vehicleType: d.vehicleType,
        status: d.status,
        driverType: d.driverType,
        latitude: driverPos.lat,
        longitude: driverPos.lng,
        lastLocationUpdate: new Date(),
      } as any,
    });

    // Always ensure at least one DriverLocation row exists for the tracking map
    const hasLocation = await prisma.driverLocation.findFirst({ where: { driverId: driver.id } });
    if (!hasLocation) {
      await prisma.driverLocation.create({
        data: { driverId: driver.id, lat: driverPos.lat, lng: driverPos.lng },
      });
    }

    ok('Driver', `${driver.id}  ${d.name}`, !existing);
    driverIds.push(driver.id);
  }

  // ── 6. Orders assigned to drivers ─────────────────────────────────────────

  console.log('');

  for (const o of ORDER_SEEDS) {
    const existing = await prisma.order.findUnique({ where: { id: o.id } });
    const orderPos = jitterAround(o.lat, o.lng, o.id, 0.0055);

    if (existing) {
      const needsCoordinateFix =
        existing.lat == null ||
        existing.lng == null ||
        existing.driverLat == null ||
        existing.driverLng == null;

      if (needsCoordinateFix) {
        await prisma.order.update({
          where: { id: existing.id },
          data: {
            lat: existing.lat ?? orderPos.lat,
            lng: existing.lng ?? orderPos.lng,
            driverLat: existing.driverLat ?? (existing.lat ?? orderPos.lat),
            driverLng: existing.driverLng ?? (existing.lng ?? orderPos.lng),
          },
        });
      }

      ok('Order', `${o.trackingId}  (${o.status})${needsCoordinateFix ? ' +coords' : ''}`, false);
      continue;
    }

    const assignedDriverId = driverIds[o.driverIndex];

    await prisma.order.create({
      data: {
        id: o.id,
        organizationId: ORG_ID,
        tenantId: TENANT_ID,
        trackingId: o.trackingId,
        merchantId: merchant.id,
        customerId: customer.id,
        driverId: assignedDriverId,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        deliveryAddress: o.deliveryAddress,
        governorate: o.governorate,
        codAmount: o.codAmount,
        currency: 'EGP',
        status: o.status,
        productName: 'Sample Product',
        quantity: 1,
        // Delivery destination coordinates
        lat: orderPos.lat,
        lng: orderPos.lng,
        // Legacy fields kept in sync so tracking UI works
        driverLat: orderPos.lat,
        driverLng: orderPos.lng,
      } as any,
    });

    ok('Order', `${o.trackingId}  (${o.status})`, true);
  }

  // ── 7. Summary ────────────────────────────────────────────────────────────

  const totals = await Promise.all([
    prisma.driver.count({ where: { organizationId: ORG_ID } }),
    prisma.order.count({ where: { organizationId: ORG_ID } }),
    prisma.driverLocation.count(),
  ]);

  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Default tenant seed complete

  Organization : ${ORG_ID}
  Tenant       : ${TENANT_ID}
  Drivers      : ${totals[0]}
  Orders       : ${totals[1]}
  Location rows: ${totals[2]}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
}

main()
  .catch((err) => {
    console.error('\n✗ Seed failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
