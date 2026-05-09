import {
  LEGACY_ORDER_STATUS_FLOW,
  SHIPMENT_STATUS_FLOW,
  type ShipmentStatus,
  type LegacyOrderStatus,
  type OrderStatus,
} from '../types/order.types';

export { LEGACY_ORDER_STATUS_FLOW, SHIPMENT_STATUS_FLOW };
export type { ShipmentStatus, LegacyOrderStatus, OrderStatus };

export const STATUS_LABELS: Record<ShipmentStatus, string> = {
  CREATED: 'Created',
  PICKUP_REQUESTED: 'Pickup Requested',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  FAILED: 'Failed',
  RETURNED: 'Returned',
};

const STATUS_ALIASES: Record<string, ShipmentStatus> = {
  CREATED: 'CREATED',
  PENDING: 'CREATED',
  PICKUP_REQUESTED: 'PICKUP_REQUESTED',
  ASSIGNED: 'PICKUP_REQUESTED',
  PICKED: 'PICKED_UP',
  PICKED_UP: 'PICKED_UP',
  IN_WAREHOUSE: 'IN_TRANSIT',
  IN_TRANSIT: 'IN_TRANSIT',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
  RETURNED: 'RETURNED',
};

function normalizeStatusKey(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]+/g, '_');
}

export function normalizeShipmentStatus(value: string): ShipmentStatus {
  return STATUS_ALIASES[normalizeStatusKey(value)] ?? 'CREATED';
}

export function isSupportedShipmentStatus(value: string): boolean {
  return normalizeStatusKey(value) in STATUS_ALIASES;
}

export function getShipmentStatusLabel(value: string): string {
  return STATUS_LABELS[normalizeShipmentStatus(value)];
}

export function isDeliveredShipmentStatus(value: string): boolean {
  return normalizeShipmentStatus(value) === 'DELIVERED';
}

export function isTerminalShipmentStatus(value: string): boolean {
  const normalized = normalizeShipmentStatus(value);
  return normalized === 'DELIVERED' || normalized === 'FAILED' || normalized === 'RETURNED';
}

export function isAssignableShipmentStatus(value: string): boolean {
  return normalizeShipmentStatus(value) === 'CREATED';
}

export function isDeliveryActiveShipmentStatus(value: string): boolean {
  return !isTerminalShipmentStatus(value);
}

export function isPendingDashboardShipmentStatus(value: string): boolean {
  return ['CREATED', 'PICKUP_REQUESTED', 'PICKED_UP', 'IN_TRANSIT'].includes(normalizeShipmentStatus(value));
}

export function isTransitDashboardShipmentStatus(value: string): boolean {
  return normalizeShipmentStatus(value) === 'OUT_FOR_DELIVERY';
}
