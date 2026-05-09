import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding default organization...");
  
  const org = await prisma.organization.upsert({
    where: { id: 'default-org-id' },
    update: {},
    create: {
      id: 'default-org-id',
      name: 'Main Logistics Org',
      country: 'Egypt',
      currency: 'EGP',
      status: 'ACTIVE'
    }
  });
  
  console.log("Default organization created:", org.name, "(", org.id, ")");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
