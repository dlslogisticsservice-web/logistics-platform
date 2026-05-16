export type WorkflowSyncEvent = {
  id: string;
  timestamp: number;
  source: string;
  warehouseId?: string | null;
  driverId?: string | null;
  orderId?: string | null;
  orderIds?: string[];
  trackingId?: string | null;
  status?: string | null;
  action?: string | null;
};

const CHANNEL_NAME = 'dls-workflow-sync';
const WINDOW_EVENT = 'dls-workflow-sync';
const STORAGE_KEY = 'dls-workflow-sync';

function generateEventId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeOrderIds(payload: WorkflowSyncEvent): string[] {
  return [payload.orderId, ...(payload.orderIds ?? [])]
    .map((value) => String(value || '').trim())
    .filter(Boolean);
}

export function publishWorkflowSync(payload: Omit<WorkflowSyncEvent, 'id' | 'timestamp'> & Partial<Pick<WorkflowSyncEvent, 'id' | 'timestamp'>>): WorkflowSyncEvent {
  const event: WorkflowSyncEvent = {
    id: payload.id || generateEventId(),
    timestamp: payload.timestamp || Date.now(),
    source: payload.source || 'unknown',
    warehouseId: payload.warehouseId ?? null,
    driverId: payload.driverId ?? null,
    orderId: payload.orderId ?? null,
    orderIds: payload.orderIds,
    trackingId: payload.trackingId ?? null,
    status: payload.status ?? null,
    action: payload.action ?? null,
  };

  if (typeof window === 'undefined') {
    return event;
  }

  window.dispatchEvent(new CustomEvent<WorkflowSyncEvent>(WINDOW_EVENT, { detail: event }));

  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage(event);
      channel.close();
    }
  } catch {
    // BroadcastChannel is best-effort only.
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(event));
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage events are best-effort only.
  }

  return event;
}

export function subscribeWorkflowSync(handler: (event: WorkflowSyncEvent) => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const seenIds = new Set<string>();
  let channel: BroadcastChannel | null = null;

  const deliver = (event: WorkflowSyncEvent | null | undefined) => {
    if (!event?.id || seenIds.has(event.id)) {
      return;
    }

    seenIds.add(event.id);
    handler(event);
  };

  const onWindowEvent = (event: Event) => {
    const detail = (event as CustomEvent<WorkflowSyncEvent>).detail;
    deliver(detail);
  };

  const onStorageEvent = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) {
      return;
    }

    try {
      deliver(JSON.parse(event.newValue) as WorkflowSyncEvent);
    } catch {
      // Ignore malformed sync payloads.
    }
  };

  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (message) => deliver(message.data as WorkflowSyncEvent);
  }

  window.addEventListener(WINDOW_EVENT, onWindowEvent as EventListener);
  window.addEventListener('storage', onStorageEvent);

  return () => {
    window.removeEventListener(WINDOW_EVENT, onWindowEvent as EventListener);
    window.removeEventListener('storage', onStorageEvent);
    channel?.close();
  };
}

export function isQueueInvalidatingWorkflowStatus(status: string | null | undefined): boolean {
  const normalized = String(status || '').trim().toUpperCase();
  return new Set([
    'HANDED_TO_DRIVER',
    'PICKUP_CONFIRMED',
    'PICKED_UP',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'FAILED',
    'FAILED_DELIVERY',
    'DELIVERY_REJECTED',
    'RETURNED_TO_WAREHOUSE',
  ]).has(normalized);
}

export function getAffectedOrderIds(event: WorkflowSyncEvent): string[] {
  return normalizeOrderIds(event);
}