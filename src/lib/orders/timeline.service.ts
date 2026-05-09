/**
 * Timeline service — all writes to OrderTimeline happen here.
 * Enforces strict validation for actorType, source, and metadata serialization.
 * Single source of truth for order lifecycle recording.
 */

import prisma from '@/lib/prisma';
import {
  validateTimelineActorType,
  validateTimelineSource,
  validateShipmentStatus,
  serializeTimelineMetadata,
  type TimelineActorType,
  type TimelineSource,
  type TimelineMetadata,
} from './validation';

export interface CreateTimelineEntryParams {
  orderId: string;
  status: string; // Will be validated as ShipmentStatus
  fromStatus?: string | null;
  note?: string;
  actorId?: string | null;
  actorType?: string | null; // Will be validated
  source?: string | null; // Will be validated
  metadata?: TimelineMetadata | string | null;
  organizationId?: string | null;
  tenantId?: string | null;
}

/**
 * Create a single timeline entry with full audit context.
 * All fields are validated and serialized here — no validation in callers.
 * This is the ONLY place OrderTimeline.create() is called.
 */
export async function createTimelineEntry(params: CreateTimelineEntryParams) {
  // Validate required fields
  const status = validateShipmentStatus(params.status);

  // Validate optional enums (permit null for legacy compatibility)
  let validatedActorType: TimelineActorType | null = null;
  if (params.actorType) {
    validatedActorType = validateTimelineActorType(params.actorType);
  }

  let validatedSource: TimelineSource | null = null;
  if (params.source) {
    validatedSource = validateTimelineSource(params.source);
  }

  // Serialize metadata
  const serializedMetadata = serializeTimelineMetadata(params.metadata);

  // Generate backward-compatible fields for existing UI
  const description =
    params.note ||
    `Order moved to ${status}${params.actorId ? ` by ${params.actorId}` : ''}`;

  const now = new Date();

  return prisma.orderTimeline.create({
    data: {
      orderId: params.orderId,
      status,
      fromStatus: params.fromStatus || null,
      note: params.note || null,
      actorId: params.actorId || null,
      actorType: validatedActorType,
      source: validatedSource,
      metadata: serializedMetadata,
      organizationId: params.organizationId || null,
      tenantId: params.tenantId || null,
      // Backward-compatible fields (read by existing UI)
      description,
      timestamp: now,
      createdAt: now,
    },
  });
}

/**
 * Get full timeline for an order with parsed metadata.
 * Used by timeline UI and audit endpoints.
 */
export async function getOrderTimeline(orderId: string) {
  return prisma.orderTimeline.findMany({
    where: { orderId },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      status: true,
      fromStatus: true,
      note: true,
      actorId: true,
      actorType: true,
      source: true,
      metadata: true, // Raw string from DB
      organizationId: true,
      tenantId: true,
      description: true,
      timestamp: true,
      createdAt: true,
    },
  });
}

/**
 * Format timeline entry for API response — deserialize metadata.
 */
export function formatTimelineEntry(entry: Awaited<ReturnType<typeof getOrderTimeline>>[0]) {
  const { deserializeTimelineMetadata } = require('./validation');
  return {
    ...entry,
    metadata: deserializeTimelineMetadata(entry.metadata),
  };
}
