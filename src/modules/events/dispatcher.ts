import { ShipmentEvent, ShipmentEventType, ShipmentEventPayload } from './types';
import { getHandlersForEvent } from './registry';

export async function dispatchShipmentEvent(event: ShipmentEvent) {
  const handlers = getHandlersForEvent(event.type);
  
  console.log(`[EventDispatcher] Starting dispatch for ${event.type} (Order: ${event.payload.orderId}) - ${handlers.length} handlers found.`);
  
  // Execute handlers individually to prevent one failure from stopping others
  // and to ensure no errors propagate upwards
  for (const handler of handlers) {
    try {
      console.log(`[EventDispatcher] Running handler for ${event.type}...`);
      await handler(event);
      console.log(`[EventDispatcher] Handler for ${event.type} completed successfully.`);
    } catch (error) {
      console.error(`[EventDispatcher] CRITICAL ERROR in handler for ${event.type}:`, error);
      // We NEVER rethrow here to protect the main process
    }
  }

  // --- External Automation (n8n Webhook) ---
  const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || "http://localhost:5678/webhook/shipment-event";
  
  // Trigger n8n in the background (fire-and-forget)
  void (async () => {
    try {
      console.log(`[EventDispatcher] Triggering n8n automation for ${event.type}...`);
      const response = await fetch(N8N_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: event.type,
          payload: event.payload,
          timestamp: new Date().toISOString()
        })
      });
      console.log(`[EventDispatcher] n8n automation triggered. Status: ${response.status}`);
    } catch (err) {
      console.warn(`[EventDispatcher] n8n automation failed (non-blocking):`, err);
    }
  })();

  console.log(`[EventDispatcher] Finished dispatch for ${event.type}`);
}

// Helper for easier dispatching - FIRE AND FORGET
export function emitShipmentEvent(type: ShipmentEventType, payload: ShipmentEventPayload) {
  console.log(`[EventDispatcher] QUEUING event: ${type} for order: ${payload.orderId}`);
  
  // Use setTimeout to ensure this is truly non-blocking and moved out of the current stack
  setTimeout(() => {
    void dispatchShipmentEvent({ type, payload }).catch(err => {
      // This catch is a last resort, dispatchShipmentEvent should already be safe
      console.error(`[EventDispatcher] UNEXPECTED FATAL ERROR in background dispatch:`, err);
    });
  }, 0);
}
