const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const org = await prisma.organization.findFirst();
  const merchant = await prisma.merchant.findFirst();
  console.log('ORG_ID:', org?.id);
  console.log('MERCHANT_ID:', merchant?.id);
  await prisma.$disconnect();
}

main();
