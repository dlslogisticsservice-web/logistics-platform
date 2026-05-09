import prisma from '@/lib/prisma';
import { RouteService } from '@/services/route.service';

/**
 * Configuration for the Batching Engine
 */
const POLL_INTERVAL_MS = 5 * 60 * 1000; // Check every 5 minutes
const CAPACITY_THRESHOLD = 15;        // Batch if we have this many orders
const SLA_TIMEOUT_MINUTES = 60;       // Batch anyway if oldest order waited this long

/**
 * runBatchScheduler: Main execution logic
 */
export async function runBatchScheduler() {
  const now = new Date();
  console.log(`[BatchScheduler] Cycle started at ${now.toLocaleTimeString()}`);

  try {
    // 1. Cluster pending orders by Zone (Governorate)
    // We only look at orders ready for dispatch and not already in a route
    const pendingClusters = await prisma.order.groupBy({
      by: ['organizationId', 'governorate'],
      where: {
        status: 'READY_FOR_DISPATCH',
        routeStop: null,
      },
      _count: { id: true },
      _min: { createdAt: true }, // Find the oldest order in the cluster
    });

    if (pendingClusters.length === 0) {
      console.log("[BatchScheduler] No orders ready for batching.");
      return;
    }

    for (const cluster of pendingClusters) {
      const { organizationId, governorate, _count, _min } = cluster;
      const orderCount = _count.id;
      const oldestOrderTime = _min.createdAt;
      
      if (!governorate || !organizationId) continue;

      const waitTimeMinutes = oldestOrderTime 
        ? (now.getTime() - oldestOrderTime.getTime()) / (1000 * 60)
        : 0;

      // 2. Evaluate Smart Triggers
      const isCapacityReached = orderCount >= CAPACITY_THRESHOLD;
      const isSLAViolated = waitTimeMinutes >= SLA_TIMEOUT_MINUTES;

      if (isCapacityReached || isSLAViolated) {
        console.log(`[BatchScheduler] [TRIGGER] Zone: ${governorate} | Orders: ${orderCount} | Wait: ${Math.round(waitTimeMinutes)}m`);
        
        const route = await RouteService.createBatch({
          organizationId,
          zone: governorate,
        });

        if (route) {
          console.log(`[BatchScheduler] [SUCCESS] Created Route ${route.id} with ${orderCount} orders.`);
        }
      } else {
        console.log(`[BatchScheduler] [SKIP] Zone: ${governorate} | ${orderCount}/${CAPACITY_THRESHOLD} orders | ${Math.round(waitTimeMinutes)}/${SLA_TIMEOUT_MINUTES}m wait.`);
      }
    }
  } catch (error) {
    console.error(`[BatchScheduler] [ERROR] Cycle failed:`, error);
  }
}

/**
 * Self-invoking runner
 */
async function start() {
  console.log("🚀 Batch Scheduler started. Automating route creation...");
  
  // Run once immediately on start
  await runBatchScheduler();

  // Then run on interval
  setInterval(async () => {
    try {
      await runBatchScheduler();
    } catch (err) {
      console.error("[BatchScheduler Fatal]", err);
    }
  }, POLL_INTERVAL_MS);
}

// Start if executed directly
if (require.main === module || process.env.RUN_SCHEDULER === "true") {
  start();
}
