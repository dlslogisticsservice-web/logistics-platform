import prisma from '@/lib/prisma';
import { deserializePayload } from '@/lib/events/payload-helper';
import crypto from 'crypto';

// Configuration
const MAX_RETRIES = 5;
const LOCK_TIMEOUT_MINS = 5;
const WORKER_ID = `worker-${crypto.randomBytes(4).toString('hex')}`;

// Adaptive Batching State
let currentBatchSize = 50;
const MIN_BATCH = 5;
const MAX_BATCH = 100;

/**
 * processEvents: Hardened Distributed Bulk Processor.
 */
export async function processEvents() {
  const now = new Date();
  const stalledTime = new Date(Date.now() - LOCK_TIMEOUT_MINS * 60000);

  try {
    // 1. Atomic Claim (SKIP LOCKED)
    const claimedIds = await prisma.$queryRaw<{ id: string }[]>`
      UPDATE "IntegrationEvent"
      SET "status" = 'PROCESSING', "lockedBy" = ${WORKER_ID}, "lockedAt" = ${now}
      WHERE "id" IN (
        SELECT "id" FROM "IntegrationEvent"
        WHERE ("status" = 'PENDING' OR "status" = 'FAILED' OR ("status" = 'PROCESSING' AND "lockedAt" < ${stalledTime}))
          AND ("nextRetryAt" IS NULL OR "nextRetryAt" <= ${now})
          AND "retryCount" < ${MAX_RETRIES}
        ORDER BY "createdAt" ASC LIMIT ${currentBatchSize}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING "id"
    `;

    if (claimedIds.length === 0) return;

    const events = await prisma.integrationEvent.findMany({
      where: { id: { in: claimedIds.map(e => e.id) } }
    });

    // 2. Group events by Type
    const groups: Record<string, any[]> = {};
    events.forEach(e => {
      if (!groups[e.eventType]) groups[e.eventType] = [];
      groups[e.eventType].push({
        id: e.id,
        payload: deserializePayload(e.payload),
        retryCount: e.retryCount
      });
    });

    for (const [type, batchEvents] of Object.entries(groups)) {
      // Deterministic Batch ID for Idempotency
      const batchId = crypto.createHash('md5').update(batchEvents.map(e => e.id).sort().join(',')).digest('hex');
      
      try {
        const response = await triggerBulkWebhook(type, batchId, batchEvents);
        
        // 3. Surgical Update (Partial Success Handling)
        if (response?.results && Array.isArray(response.results)) {
          for (const res of response.results) {
            if (res.status === 'success') {
              await markCompleted(res.id);
            } else {
              await markFailed(res.id, res.error || "Partial failure reported by n8n");
            }
          }
        } else {
          // If no granular results, assume full success
          await markBatchCompleted(batchEvents.map(e => e.id));
        }

        // Scale up Batch Size on Success
        currentBatchSize = Math.min(MAX_BATCH, currentBatchSize + 2);

      } catch (error: any) {
        console.error(`[Worker] Batch ${batchId} Critical Failure. Scaling down batch size.`);
        
        // Adaptive Backpressure: Scale down
        currentBatchSize = Math.max(MIN_BATCH, Math.floor(currentBatchSize / 2));

        // Mark all as failed for retry
        for (const ev of batchEvents) {
          await markFailed(ev.id, error.message);
        }
      }
    }
  } catch (err) {
    console.error(`[Worker ${WORKER_ID}] Global Processing Error`, err);
  }
}

/**
 * Helpers for Surgical Event Management
 */
async function markCompleted(id: string) {
  await prisma.integrationEvent.update({
    where: { id },
    data: { status: "COMPLETED", lockedBy: null, lockedAt: null, updatedAt: new Date() }
  });
}

async function markBatchCompleted(ids: string[]) {
  await prisma.integrationEvent.updateMany({
    where: { id: { in: ids } },
    data: { status: "COMPLETED", lockedBy: null, lockedAt: null, updatedAt: new Date() }
  });
}

async function markFailed(id: string, error: string) {
  const event = await prisma.integrationEvent.findUnique({ where: { id } });
  if (!event) return;

  const newRetryCount = event.retryCount + 1;
  const nextRetryAt = new Date(Date.now() + Math.pow(2, newRetryCount) * 1000);

  await prisma.integrationEvent.update({
    where: { id },
    data: {
      status: newRetryCount >= MAX_RETRIES ? "FAILED_PERMANENT" : "FAILED",
      retryCount: newRetryCount,
      nextRetryAt,
      lockedBy: null,
      lockedAt: null,
      errorMessage: error
    }
  });

  // Audit Log for DLQ Tracking
  await prisma.eventExecutionLog.create({
    data: {
      eventId: id,
      attemptNumber: newRetryCount,
      payloadSnapshot: JSON.stringify(event.payload),
      errorMessage: error,
      status: newRetryCount >= MAX_RETRIES ? "DLQ" : "FAILED"
    }
  });
}

async function triggerBulkWebhook(eventType: string, batchId: string, events: any[]) {
  const url = process.env.N8N_BULK_WEBHOOK_URL || "http://localhost:5678/webhook/bulk-event";
  
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      batchId,
      eventType,
      count: events.length,
      events,
      workerId: WORKER_ID
    })
  });

  if (!response.ok) throw new Error(`n8n HTTP ${response.status}`);
  return await response.json();
}

async function start() {
  console.log(`🚀 Hardened Bulk Worker ${WORKER_ID} active.`);
  while (true) {
    await processEvents();
    await new Promise(r => setTimeout(r, 3000));
  }
}

if (process.env.RUN_WORKER === "true") {
  start();
}
