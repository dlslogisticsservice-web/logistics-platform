/**
 * Strict validation for order lifecycle enums.
 * Enforce these values at every write point to prevent data inconsistency.
 * No arbitrary strings allowed.
 */

// ─────────────────────────────────────────────────────────────────────────────

export const TIMELINE_ACTOR_TYPES = [
  'SYSTEM',
  'DRIVER',
  'DISPATCHER',
  'ADMIN',
  'MERCHANT',
  'WEBHOOK',
] as const;

export type TimelineActorType = (typeof TIMELINE_ACTOR_TYPES)[number];

export function isValidTimelineActorType(value: unknown): value is TimelineActorType {
  return typeof value === 'string' && (TIMELINE_ACTOR_TYPES as readonly string[]).includes(value);
}

export function validateTimelineActorType(value: unknown): TimelineActorType {
  if (!isValidTimelineActorType(value)) {
    throw new Error(
      `Invalid TimelineActorType: "${value}". Valid values: ${TIMELINE_ACTOR_TYPES.join(', ')}`
    );
  }
  return value;
}

// ─────────────────────────────────────────────────────────────────────────────

export const TIMELINE_SOURCES = [
  'MANUAL',
  'AUTO_DISPATCH',
  'BULK_IMPORT',
  'API',
  'DRIVER_APP',
  'SYSTEM',
  'WEBHOOK',
] as const;

export type TimelineSource = (typeof TIMELINE_SOURCES)[number];

export function isValidTimelineSource(value: unknown): value is TimelineSource {
  return typeof value === 'string' && (TIMELINE_SOURCES as readonly string[]).includes(value);
}

export function validateTimelineSource(value: unknown): TimelineSource {
  if (!isValidTimelineSource(value)) {
    throw new Error(
      `Invalid TimelineSource: "${value}". Valid values: ${TIMELINE_SOURCES.join(', ')}`
    );
  }
  return value;
}

// ─────────────────────────────────────────────────────────────────────────────

// Shipment statuses — must match ShipmentStatus from status.ts
export const SHIPMENT_STATUSES = [
  'CREATED',
  'PICKUP_REQUESTED',
  'HANDED_TO_DRIVER',
  'PICKUP_CONFIRMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'FAILED_DELIVERY',
  'DELIVERY_REJECTED',
  'RETURNED',
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export function isValidShipmentStatus(value: unknown): value is ShipmentStatus {
  return typeof value === 'string' && (SHIPMENT_STATUSES as readonly string[]).includes(value);
}

export function validateShipmentStatus(value: unknown): ShipmentStatus {
  if (!isValidShipmentStatus(value)) {
    throw new Error(
      `Invalid ShipmentStatus: "${value}". Valid values: ${SHIPMENT_STATUSES.join(', ')}`
    );
  }
  return value;
}

// ─────────────────────────────────────────────────────────────────────────────

/**
 * TimelineMetadata — JSON structure for flexible audit fields.
 * All keys optional to support incremental schema evolution.
 */
export interface TimelineMetadata {
  // Location tracking
  lat?: number;
  lng?: number;
  // Request metadata
  ip?: string;
  userAgent?: string;
  // Override/reason codes (for dispatcher actions)
  reason?: string;
  reasonCode?: string;
  approvalId?: string;
  // Custom contextual data
  [key: string]: unknown;
}

export function serializeTimelineMetadata(metadata: unknown): string | null {
  if (!metadata) return null;
  if (typeof metadata === 'string') return metadata; // already serialized
  try {
    return JSON.stringify(metadata);
  } catch {
    throw new Error('Failed to serialize TimelineMetadata');
  }
}

export function deserializeTimelineMetadata(metadata: unknown): TimelineMetadata {
  if (!metadata) return {};
  if (typeof metadata === 'string') {
    try {
      return JSON.parse(metadata) as TimelineMetadata;
    } catch {
      console.warn('[OrderValidation] Failed to parse TimelineMetadata:', metadata);
      return {};
    }
  }
  if (typeof metadata === 'object') {
    return metadata as TimelineMetadata;
  }
  return {};
}

// ─────────────────────────────────────────────────────────────────────────────

/**
 * ShipmentLogMetadata — JSON structure for override audit fields.
 */
export interface ShipmentLogMetadata {
  // Override details
  reason?: string;
  reasonCode?: string;
  approvalId?: string;
  overrideCode?: string;
  // Actor context
  actorEmail?: string;
  actorRole?: string;
  // Custom fields
  [key: string]: unknown;
}

export function serializeShipmentLogMetadata(metadata: unknown): string | null {
  if (!metadata) return null;
  if (typeof metadata === 'string') return metadata; // already serialized
  try {
    return JSON.stringify(metadata);
  } catch {
    throw new Error('Failed to serialize ShipmentLogMetadata');
  }
}

export function deserializeShipmentLogMetadata(metadata: unknown): ShipmentLogMetadata {
  if (!metadata) return {};
  if (typeof metadata === 'string') {
    try {
      return JSON.parse(metadata) as ShipmentLogMetadata;
    } catch {
      console.warn('[OrderValidation] Failed to parse ShipmentLogMetadata:', metadata);
      return {};
    }
  }
  if (typeof metadata === 'object') {
    return metadata as ShipmentLogMetadata;
  }
  return {};
}
