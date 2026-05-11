import { ShipmentEvent, ShipmentEventType, ShipmentEventPayload } from './types';
import { getHandlersForEvent } from './registry';

export async function dispatchShipmentEvent(event: ShipmentEvent) {
  const handlers = getHandlersForEvent(event.type);
  const dispatchId = `${event.type}:${event.payload.orderId}:${Date.now().toString(36)}`;
  const startedAt = Date.now();
  let failedHandlers = 0;

  console.log(`[EventDispatcher] Dispatch start ${dispatchId} handlers=${handlers.length}`);
  
  // Execute handlers individually to prevent one failure from stopping others
  // and to ensure no errors propagate upwards
  for (const [index, handler] of handlers.entries()) {
    try {
      await handler(event);
    } catch (error) {
      failedHandlers += 1;
      console.error(`[EventDispatcher] Handler failed ${dispatchId} index=${index}`, {
        type: event.type,
        orderId: event.payload.orderId,
        message: String((error as any)?.message || 'Unknown handler error'),
      });
      // We NEVER rethrow here to protect the main process
    }
  }

  // --- External Automation (n8n Webhook) ---
  const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || "http://localhost:5678/webhook/shipment-event";
  
  // Trigger n8n in the background (fire-and-forget)
  void (async () => {
    try {
      const response = await fetch(N8N_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dispatchId,
          type: event.type,
          payload: event.payload,
          timestamp: new Date().toISOString()
        })
      });
      if (!response.ok) {
        console.warn(`[EventDispatcher] n8n non-2xx ${dispatchId} status=${response.status}`);
      }
    } catch (err) {
      console.warn(`[EventDispatcher] n8n automation failed (non-blocking) ${dispatchId}`, {
        message: String((err as any)?.message || 'Unknown n8n error'),
      });
    }
  })();

  const durationMs = Date.now() - startedAt;
  if (failedHandlers > 0) {
    console.warn(
      `[EventDispatcher] Dispatch completed ${dispatchId} failed=${failedHandlers}/${handlers.length} durationMs=${durationMs}`
    );
  } else {
    console.log(`[EventDispatcher] Dispatch completed ${dispatchId} failed=0/${handlers.length} durationMs=${durationMs}`);
  }

  return {
    dispatchId,
    ok: failedHandlers === 0,
    failedHandlers,
    totalHandlers: handlers.length,
    durationMs,
  };
}

// Helper for easier dispatching - FIRE AND FORGET
export function emitShipmentEvent(type: ShipmentEventType, payload: ShipmentEventPayload) {
  console.log(`[EventDispatcher] Queue event type=${type} order=${payload.orderId}`);
  
  // Use setTimeout to ensure this is truly non-blocking and moved out of the current stack
  setTimeout(() => {
    void dispatchShipmentEvent({ type, payload })
      .then((result) => {
        if (!result.ok) {
          console.warn(`[EventDispatcher] Background dispatch completed with failures id=${result.dispatchId}`);
        }
      })
      .catch(err => {
        // This catch is a last resort, dispatchShipmentEvent should already be safe
        console.error(`[EventDispatcher] UNEXPECTED FATAL ERROR in background dispatch`, {
          type,
          orderId: payload.orderId,
          message: String((err as any)?.message || 'Unknown fatal dispatch error'),
        });
      });
  }, 0);
}
