import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  const missing = await prisma.order.count({ where: { OR: [{ lat: null }, { lng: null }] } });
  const withCoords = await prisma.order.count({ where: { lat: { not: null }, lng: { not: null } } });
  const withDriver = await prisma.order.count({ where: { driverId: { not: null }, lat: { not: null }, lng: { not: null } } });
  console.log(JSON.stringify({ missingLatLng: missing, withCoords, withDriver }, null, 2));
}

run()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
