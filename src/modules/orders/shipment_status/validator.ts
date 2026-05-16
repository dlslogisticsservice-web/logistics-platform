import { normalizeShipmentStatus } from './constants';
import { SHIPMENT_STATUS_TRANSITIONS, SHIPPING_TRANSITIONS } from './transitions';
import type { ShipmentStatus } from '../types/order.types';

export function canTransitionShipmentStatus(currentStatus: string, nextStatus: string) {
  if (!currentStatus || !nextStatus || currentStatus === nextStatus) {
    return false;
  }

  const allowedNext = SHIPPING_TRANSITIONS[currentStatus] || [];
  return allowedNext.includes(nextStatus);
}

export function isShippingTransitionStatus(status: string) {
  return Object.prototype.hasOwnProperty.call(SHIPPING_TRANSITIONS, status);
}

export function isShipmentStatus(status: string): status is ShipmentStatus {
  return Object.prototype.hasOwnProperty.call(SHIPMENT_STATUS_TRANSITIONS, status);
}

// Terminal states that cannot transition to anything else.
// DELIVERED is a hard operational terminal: no regression allowed.
const HARD_TERMINAL_STATUSES = new Set<string>(['DELIVERED']);

// States from which FAILED is a valid transition.
const ALLOWED_SOURCES_FOR_FAILED = new Set<string>([
  'CREATED',
  'PICKUP_REQUESTED',
  'HANDED_TO_DRIVER',
  'PICKUP_CONFIRMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERY_REJECTED',
]);

// States from which RETURNED is a valid transition.
const ALLOWED_SOURCES_FOR_RETURNED = new Set<string>([
  'CREATED',
  'PICKUP_REQUESTED',
  'HANDED_TO_DRIVER',
  'PICKUP_CONFIRMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'FAILED',
  'FAILED_DELIVERY',
  'DELIVERY_REJECTED',
]);

export function canTransitionStatus(
  currentStatus: string | ShipmentStatus,
  nextStatus: string | ShipmentStatus
): boolean {
  const currStr = normalizeShipmentStatus(String(currentStatus));
  const nextStr = normalizeShipmentStatus(String(nextStatus));

  if (!currStr || !nextStr || currStr === nextStr) {
    return false;
  }

  // Hard terminal: DELIVERED cannot transition to anything.
  if (HARD_TERMINAL_STATUSES.has(currStr)) {
    return false;
  }

  const normalizedTo = normalizeShipmentStatus(nextStr);
  if (normalizedTo === 'FAILED') {
    return ALLOWED_SOURCES_FOR_FAILED.has(currStr);
  }
  if (normalizedTo === 'RETURNED') {
    return ALLOWED_SOURCES_FOR_RETURNED.has(currStr);
  }

  const allowedNext = SHIPMENT_STATUS_TRANSITIONS[currStr as keyof typeof SHIPMENT_STATUS_TRANSITIONS] || [];
  return allowedNext.includes(normalizedTo);
}

export function isValidTransition(from: string, to: string): boolean {
  const normalizedFrom = normalizeShipmentStatus(from);
  const normalizedTo = normalizeShipmentStatus(to);

  if (normalizedFrom === normalizedTo) {
    return false;
  }

  // Hard terminal: DELIVERED cannot transition to anything.
  if (HARD_TERMINAL_STATUSES.has(normalizedFrom)) {
    return false;
  }

  if (normalizedTo === 'FAILED') {
    return ALLOWED_SOURCES_FOR_FAILED.has(normalizedFrom);
  }
  if (normalizedTo === 'RETURNED') {
    return ALLOWED_SOURCES_FOR_RETURNED.has(normalizedFrom);
  }

  return (SHIPMENT_STATUS_TRANSITIONS[normalizedFrom] ?? []).includes(normalizedTo);
}

export function getAllowedNextStatuses(currentStatus: string): string[] {
  const normalizedStatus = normalizeShipmentStatus(currentStatus);
  return SHIPMENT_STATUS_TRANSITIONS[normalizedStatus] || [];
}
