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

export function canTransitionStatus(
  currentStatus: string | ShipmentStatus,
  nextStatus: string | ShipmentStatus
): boolean {
  const currStr = normalizeShipmentStatus(String(currentStatus));
  const nextStr = normalizeShipmentStatus(String(nextStatus));

  if (!currStr || !nextStr || currStr === nextStr) {
    return false;
  }

  const normalizedTo = normalizeShipmentStatus(nextStr);
  if (normalizedTo === 'FAILED' || normalizedTo === 'RETURNED') {
    return true;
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

  if (normalizedTo === 'FAILED' || normalizedTo === 'RETURNED') {
    return true;
  }

  return (SHIPMENT_STATUS_TRANSITIONS[normalizedFrom] ?? []).includes(normalizedTo);
}

export function getAllowedNextStatuses(currentStatus: string): string[] {
  const normalizedStatus = normalizeShipmentStatus(currentStatus);
  return SHIPMENT_STATUS_TRANSITIONS[normalizedStatus] || [];
}
