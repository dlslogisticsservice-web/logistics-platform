import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const drivers = await prisma.driver.findMany({
    include: {
      locations: {
        orderBy: { createdAt: "desc" },
        take: 1
      }
    }
  });
  console.log("Success:", drivers.length);
}

main().catch(console.error).finally(() => prisma.$disconnect());
