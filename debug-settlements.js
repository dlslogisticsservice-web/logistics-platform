const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  // Simulate what POST /api/settlements does for the first merchant
  const merchantId = 'fd386301-cc83-4899-9481-e68baa5f79b4';

  const ordersToSettle = await p.order.findMany({
    where: { merchantId, status: 'DELIVERED', settlementId: null }
  });

  if (ordersToSettle.length === 0) {
    console.log('No orders to settle for this merchant');
    return;
  }

  const totalCOD = ordersToSettle.reduce((acc, curr) => acc + (curr.codAmount || 0), 0);
  const companyRevenue = totalCOD * 0.10;
  const paidToMerchant = totalCOD - companyRevenue;

  console.log(`Settling ${ordersToSettle.length} orders`);
  console.log(`Total COD: ${totalCOD}`);
  console.log(`Company Revenue (10%): ${companyRevenue}`);
  console.log(`Paid to Merchant: ${paidToMerchant}`);

  const settlement = await p.settlement.create({
    data: { merchantId, totalCOD, companyRevenue, paidToMerchant, remainingBalance: 0 }
  });

  await p.order.updateMany({
    where: { id: { in: ordersToSettle.map(o => o.id) } },
    data: { settlementId: settlement.id, status: 'SETTLED' }
  });

  console.log('\nSettlement created:', settlement.id);

  // Verify
  const allSettlements = await p.settlement.findMany({ include: { merchant: true } });
  console.log('\nAll settlements now:', allSettlements.length);
  allSettlements.forEach(s => {
    console.log(`- ${s.merchant?.companyName} | COD: ${s.totalCOD} | Paid: ${s.paidToMerchant} | Date: ${s.createdAt}`);
  });
}

main().catch(console.error).finally(() => p.$disconnect());
