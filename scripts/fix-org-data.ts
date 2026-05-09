import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log("Starting organization migration...");
  
  const firstOrg = await prisma.organization.findFirst();
  if (!firstOrg) {
    console.error("No organization found in database. Create one first.");
    return;
  }
  
  const result = await prisma.order.updateMany({
    where: { 
      OR: [
        { organizationId: null },
        { organizationId: 'NaN' },
        { organizationId: '' }
      ]
    },
    data: { organizationId: firstOrg.id }
  });
  
  console.log(`Updated ${result.count} orders with default organization: ${firstOrg.name} (${firstOrg.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
