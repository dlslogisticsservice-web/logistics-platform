import prisma from "@/lib/prisma";
import { dispatchShipmentEvent } from "@/lib/events/OrderEventBus";
import { SHIPMENT_STATUS_TRANSITIONS, SHIPPING_TRANSITIONS } from '@/modules/orders/shipment_status/transitions';
import {
  canTransitionStatus,
  canTransitionShipmentStatus,
  isShipmentStatus,
  isShippingTransitionStatus,
} from '@/modules/orders/shipment_status/validator';
import { createTimelineEntry } from '@/lib/orders/timeline.service';
import type { TimelineMetadata } from '@/lib/orders/validation';

export { SHIPMENT_STATUS_TRANSITIONS, SHIPPING_TRANSITIONS };
export {
  canTransitionStatus,
  canTransitionShipmentStatus,
  isShipmentStatus,
  isShippingTransitionStatus,
};

const warnedWorkflowKeys = new Set<string>();

function isTransactionTimeoutError(error: any) {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();
  return code === 'P2028' || message.includes('transaction') && message.includes('timed out');
}

function warnWorkflowOnce(key: string, message: string, details: Record<string, unknown>) {
  if (warnedWorkflowKeys.has(key)) return;
  warnedWorkflowKeys.add(key);
  console.warn(message, details);
}

export type ShipmentStatus = keyof typeof SHIPMENT_STATUS_TRANSITIONS;

async function appendOrderStatusHistoryOnce(params: {
  db: any;
  orderId: string;
  status: string;
  createdAt?: Date;
}) {
  const latest = await params.db.orderStatusHistory.findFirst({
    where: { orderId: params.orderId },
    orderBy: { createdAt: "desc" },
    select: { status: true },
  });

  if (latest?.status === params.status) {
    return;
  }

  await params.db.orderStatusHistory.create({
    data: {
      orderId: params.orderId,
      status: params.status,
      createdAt: params.createdAt ?? new Date(),
    },
  });
}

export async function createOrderStatusHistory(params: {
  orderId: string;
  status: string;
  createdAt?: Date;
  db?: any;
}) {
  await appendOrderStatusHistoryOnce({
    db: params.db ?? prisma,
    orderId: params.orderId,
    status: params.status,
    createdAt: params.createdAt,
  });
}

export async function updateOrderStatus(params: {
  orderId: string;
  status: string;
  note?: string;
  updatedBy?: string;
  // New audit fields for Feature 1
  actorId?: string;
  actorType?: string; // SYSTEM | DRIVER | DISPATCHER | ADMIN | MERCHANT | WEBHOOK
  source?: string; // MANUAL | AUTO_DISPATCH | BULK_IMPORT | API | DRIVER_APP | SYSTEM | WEBHOOK
  organizationId?: string;
  tenantId?: string;
  metadata?: TimelineMetadata | string | null;
}) {
  if (!params.orderId || !params.orderId.trim()) {
    throw new Error("Order ID is required.");
  }

  const statusStr = String(params.status);
  if (!isShipmentStatus(statusStr)) {
    throw new Error(`Unsupported shipment status: ${statusStr}`);
  }

  let capturedFromStatus = "CREATED";

  let updatedOrder: any;
  try {
    updatedOrder = await prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findUnique({
        where: { id: params.orderId },
        select: {
          id: true,
          status: true,
          driverId: true,
        },
      });

      if (!existingOrder) {
        throw new Error("Order not found.");
      }

      const currentStatus = String(existingOrder.status || "CREATED");
      capturedFromStatus = currentStatus;

      if (!canTransitionStatus(currentStatus as ShipmentStatus, statusStr as ShipmentStatus)) {
        throw new Error(`Invalid status transition: ${currentStatus} -> ${statusStr}`);
      }

      const updatedOrder = await tx.order.update({
        where: { id: existingOrder.id },
        data: {
          status: statusStr,
        },
      });

      const now = new Date();

      if ((statusStr === 'DELIVERED' || statusStr === 'FAILED') && existingOrder.driverId) {
        try {
          await tx.driver.update({
            where: { id: existingOrder.driverId },
            data: { status: 'AVAILABLE' },
          });
        } catch {
          // Keep shipment transition non-blocking if driver row is missing.
        }
      }

      await createOrderStatusHistory({
        db: tx,
        orderId: existingOrder.id,
        status: statusStr,
        createdAt: now,
      });

      // Create timeline entry with full audit context
      // Note: createTimelineEntry uses prisma directly, so we can't use tx here
      // Timeline write happens after transaction commits (fire-and-forget, non-blocking)
      // The try-catch below ensures if timeline fails, order status update is not rolled back
      return updatedOrder;
    });
  } catch (error: any) {
    console.error('[OrderStatus] Transaction failed', {
      orderId: params.orderId,
      toStatus: statusStr,
      fromStatus: capturedFromStatus,
      timeout: isTransactionTimeoutError(error),
      code: String(error?.code || ''),
      message: String(error?.message || 'Unknown error'),
    });
    throw error;
  }

  // Write timeline entry AFTER transaction succeeds (non-blocking)
  // This ensures timeline is up-to-date with latest order state
  try {
    await createTimelineEntry({
      orderId: params.orderId,
      status: statusStr,
      fromStatus: capturedFromStatus,
      note: params.note,
      actorId: params.actorId,
      actorType: params.actorType || 'SYSTEM',
      source: params.source || 'SYSTEM',
      organizationId: params.organizationId,
      tenantId: params.tenantId,
      metadata: params.metadata,
    });
  } catch (timelineError) {
    console.error('[OrderStatus] Failed to create timeline entry:', timelineError);
    // Non-blocking — order status was updated successfully even if timeline fails
  }

  // Dispatch side-effect hooks after the transaction is committed.
  // Fire-and-forget — failures are logged and never propagate to the caller.
  try {
    dispatchShipmentEvent({
      orderId: params.orderId,
      toStatus: statusStr as ShipmentStatus,
      fromStatus: capturedFromStatus as ShipmentStatus,
    });
  } catch (dispatchError: any) {
    console.warn('[OrderStatus] Non-blocking dispatch hook failed', {
      orderId: params.orderId,
      toStatus: statusStr,
      message: String(dispatchError?.message || 'Unknown dispatch error'),
    });
    // dispatchShipmentEvent is non-critical - swallow errors
  }

  return updatedOrder;
}

export async function appendShipmentLog(params: {
  orderId: string;
  status: string;
  updatedBy: string;
  note?: string;
  fromStatus?: string | null;
  actorId?: string | null;
  actorType?: string | null;
  metadata?: unknown;
  organizationId?: string | null;
  tenantId?: string | null;
  db?: any;
}) {
  const db = params.db ?? (prisma as any);
  const timestamp = new Date();
  const serializedMetadata = params.metadata
    ? (typeof params.metadata === 'string' ? params.metadata : JSON.stringify(params.metadata))
    : null;
  const payload = {
    orderId: params.orderId,
    status: params.status,
    updatedBy: params.updatedBy,
    note: params.note || null,
  };

  // Keep backward compatibility with the existing timeline table.
  const statusStr = String(params.status);

  try {
    await db.orderTimeline.create({
      data: {
        orderId:     params.orderId,
        status:      statusStr,
        fromStatus:  params.fromStatus ?? null,
        note:        params.note || `Shipment status changed to ${statusStr}`,
        actorId:     params.actorId ?? null,
        actorType:   params.actorType ?? null,
        source:      params.actorType ? 'SYSTEM' : null,
        metadata:    serializedMetadata,
        organizationId: params.organizationId ?? null,
        tenantId:    params.tenantId ?? null,
        createdAt:   timestamp,
        description: params.note || `Shipment status changed to ${statusStr}`,
        timestamp:   timestamp,
      },
    });
  } catch (e: any) {
    console.warn("[Workflow] orderTimeline.create failed (non-critical):", e?.message);
  }

  // New shipping log table is additive and optional until migrations are applied.
  try {
    await db.shipmentLog.create({
      data: {
        ...payload,
        fromStatus: params.fromStatus ?? null,
        actorId: params.actorId ?? null,
        actorType: params.actorType ?? null,
        metadata: serializedMetadata,
        organizationId: params.organizationId ?? null,
        tenantId: params.tenantId ?? null,
      },
    });
  } catch (e: any) {
    const code = String(e?.code || '');
    if (code === 'P2021' || code === 'P2022') {
      warnWorkflowOnce(
        'shipment-log-schema-missing',
        '[Workflow] shipmentLog unavailable, continuing without shipmentLog writes',
        { code }
      );
      return;
    }

    console.warn('[Workflow] shipmentLog.create failed (non-critical)', {
      orderId: params.orderId,
      status: statusStr,
      message: String(e?.message || 'Unknown error'),
    });
  }
}
