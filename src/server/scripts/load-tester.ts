import { OrderService } from '@/services/order.service';
import prisma from '@/lib/prisma';

/**
 * LoadTester: Simulates high-volume logistics activity.
 * Target: 10,000 orders + 10,000 events.
 */
async function runLoadTest(orderCount: number = 1000) {
  console.log(`[LoadTest] Starting stress test for ${orderCount} orders...`);
  const startTime = Date.now();

  const organization = await prisma.organization.findFirst();
  const merchant = await prisma.merchant.findFirst();

  if (!organization || !merchant) {
    console.error("Setup required: Need at least one Org and Merchant in DB.");
    return;
  }

  const zones = ['Cairo', 'Alexandria', 'Giza', 'Mansoura', 'Suez'];
  const promises = [];

  // 1. Concurrent Injection
  for (let i = 0; i < orderCount; i++) {
    const zone = zones[i % zones.length];
    promises.push(
      OrderService.createOrder({
        organizationId: organization.id,
        merchantId: merchant.id,
        customerName: `Stress Test User ${i}`,
        customerPhone: `010${Math.floor(10000000 + Math.random() * 90000000)}`,
        deliveryAddress: `${i} Stress St, ${zone}`,
        city: zone,
        codAmount: 100 + i,
        productName: "Performance Widget",
        quantity: 1
      })
    );

    // Batch promises to avoid overwhelming local memory/pool
    if (promises.length >= 50) {
      await Promise.all(promises);
      promises.length = 0;
      process.stdout.write(".");
    }
  }

  await Promise.all(promises);
  const endTime = Date.now();
  const duration = (endTime - startTime) / 1000;

  console.log(`\n[LoadTest] COMPLETED INJECTION.`);
  console.log(`[Metrics] Total Orders: ${orderCount}`);
  console.log(`[Metrics] Total Time: ${duration.toFixed(2)}s`);
  console.log(`[Metrics] Throughput: ${(orderCount / duration).toFixed(2)} orders/sec`);

  // 2. Monitor Worker Progress
  console.log(`[LoadTest] Monitoring Outbox Queue...`);
  
  const monitorInterval = setInterval(async () => {
    const pending = await prisma.integrationEvent.count({ where: { status: 'PENDING' } });
    const processing = await prisma.integrationEvent.count({ where: { status: 'PROCESSING' } });
    const completed = await prisma.integrationEvent.count({ where: { status: 'COMPLETED' } });
    
    console.log(`[Queue] PENDING: ${pending} | PROCESSING: ${processing} | COMPLETED: ${completed}`);

    if (pending === 0 && processing === 0) {
      console.log(`[LoadTest] All events processed!`);
      clearInterval(monitorInterval);
      process.exit(0);
    }
  }, 3000);
}

runLoadTest(1000); // Start with 1k for safety, scale up as needed.
