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

  const updatedOrder = await prisma.$transaction(async (tx) => {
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

    const timelineNote = params.note || `Order moved to ${statusStr}`;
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
  });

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
  dispatchShipmentEvent({
    orderId: params.orderId,
    toStatus: statusStr as ShipmentStatus,
    fromStatus: capturedFromStatus as ShipmentStatus,
  });

  return updatedOrder;
}

export async function appendShipmentLog(params: {
  orderId: string;
  status: string;
  updatedBy: string;
  note?: string;
}) {
  const payload = {
    orderId: params.orderId,
    status: params.status,
    updatedBy: params.updatedBy,
    note: params.note || null,
  };

  // Keep backward compatibility with the existing timeline table.
  const statusStr = String(params.status);

  await prisma.orderTimeline.create({
    data: {
      orderId: params.orderId,
      status: statusStr,
      note: params.note || `Shipment status changed to ${statusStr}`,
      createdAt: new Date(),
      description: params.note || `Shipment status changed to ${statusStr}`,
      timestamp: new Date(),
    },
  });

  // New shipping log table is additive and optional until migrations are applied.
  try {
    await (prisma as any).shipmentLog.create({ data: payload });
  } catch {
    // No-op to avoid breaking runtime on environments that haven't migrated yet.
  }
}
