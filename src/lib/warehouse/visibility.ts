import { normalizeShipmentStatus } from '@/modules/orders/shipment_status/constants';

export const READY_QUEUE_DELIVERY_STATUSES = [
  'CREATED',
  'PICKUP_REQUESTED',
  'ASSIGNED',
  'PICKED_UP',
  'HANDED_TO_DRIVER',
  'PICKUP_CONFIRMED',
  'READY_FOR_DISPATCH',
  'RETURNED',
] as const;

export const TERMINAL_DELIVERY_STATUSES = [
  'DELIVERED',
  'FAILED',
  'FAILED_DELIVERY',
  'DELIVERY_REJECTED',
  'RETURNED',
] as const;

const READY_QUEUE_SET = new Set(
  READY_QUEUE_DELIVERY_STATUSES.map((status) => normalizeShipmentStatus(status))
);

const TERMINAL_SET = new Set(
  TERMINAL_DELIVERY_STATUSES.map((status) => normalizeShipmentStatus(status))
);

export function isReadyQueueDeliveryStatus(status: string | null | undefined): boolean {
  return READY_QUEUE_SET.has(normalizeShipmentStatus(status || 'CREATED'));
}

export function isTerminalDeliveryStatus(status: string | null | undefined): boolean {
  return TERMINAL_SET.has(normalizeShipmentStatus(status || 'CREATED'));
}
