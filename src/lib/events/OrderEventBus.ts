/**
 * OrderEventBus — centralized post-transition side-effect dispatcher.
 *
 * After every committed shipment status change, call dispatchShipmentEvent().
 * Each handler is fire-and-forget: failures are logged but never propagate.
 *
 * Registered hooks:
 *   PICKED_UP    → auto-assign an available driver from the order's branch
 *   IN_WAREHOUSE → mark order warehouseStatus = "RECEIVED_AT_WAREHOUSE"
 *   SORTED       → mark order warehouseStatus = "SORTING"
 *   OUT_FOR_DELIVERY → mark order warehouseStatus = "READY_FOR_DISPATCH"
 *   RETURNED     → mark order warehouseStatus = "RETURNED_TO_WAREHOUSE"
 *   DELIVERED    → release driver + trigger finance (COD + commission)
 *   FAILED       → release driver
 */

import prisma from "@/lib/prisma";
import { applyShippingDeliveryFinance } from "@/lib/shipping/finance";
import { appendShipmentLog } from "@/lib/shipping/workflow";
import {
  getWarehouseStatusLabel,
  normalizeWarehouseStatus,
  type WarehouseLifecycleStatus,
} from "@/lib/warehouse/lifecycle";
import type { ShipmentStatus } from "@/lib/shipping/workflow";

export interface ShipmentEvent {
  orderId: string;
  toStatus: ShipmentStatus;
  fromStatus: ShipmentStatus;
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

async function handlePickedUp({ orderId }: ShipmentEvent): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, driverId: true, branchId: true, organizationId: true },
  });

  // Skip if order already has a driver assigned (idempotency)
  if (!order || order.driverId) return;

  // Find the first available driver in the same branch/org
  const driver = await prisma.driver.findFirst({
    where: {
      status: "AVAILABLE",
      organizationId: order.organizationId,
      ...(order.branchId ? { branchId: order.branchId } : {}),
    },
    orderBy: { createdAt: "asc" },
  });

  if (!driver) return;

  try {
    await prisma.$transaction([
      prisma.order.update({ where: { id: orderId }, data: { driverId: driver.id } }),
      prisma.driver.update({ where: { id: driver.id }, data: { status: "BUSY" } }),
    ]);
  } catch (err) {
    console.error(`[OrderEventBus] handlePickedUp: driver assignment failed — orderId=${orderId} driverId=${driver.id}:`, err);
  }
}

async function handleInWarehouse({ orderId }: ShipmentEvent): Promise<void> {
  // Idempotency: skip if already in this warehouse status
  const current = await prisma.order.findUnique({ where: { id: orderId }, select: { warehouseStatus: true } });
  if (!current || (current as any).warehouseStatus === 'RECEIVED_AT_WAREHOUSE') return;
  try {
    await (prisma.order as any).update({
      where: { id: orderId },
      data: { warehouseStatus: "RECEIVED_AT_WAREHOUSE" },
    });
  } catch (err) {
    console.error(`[OrderEventBus] handleInWarehouse: update failed — orderId=${orderId}:`, err);
  }
}

async function handleSorted({ orderId }: ShipmentEvent): Promise<void> {
  // Idempotency: skip if already in this warehouse status
  const current = await prisma.order.findUnique({ where: { id: orderId }, select: { warehouseStatus: true } });
  if (!current || (current as any).warehouseStatus === 'SORTING') return;
  try {
    await (prisma.order as any).update({
      where: { id: orderId },
      data: { warehouseStatus: "SORTING" },
    });
  } catch (err) {
    console.error(`[OrderEventBus] handleSorted: update failed — orderId=${orderId}:`, err);
  }
}

async function handleOutForDelivery({ orderId }: ShipmentEvent): Promise<void> {
  // FIX 3: OUT_FOR_DELIVERY means the driver already has the order and it has LEFT
  // the warehouse. Clearing warehouseStatus so the order no longer appears in
  // warehouse operational queues. Setting to null is not possible on a required
  // column so we retain the current warehouseStatus — we must NOT set it to
  // READY_FOR_DISPATCH (which means 'waiting in warehouse for driver').
  // This event was previously mis-setting warehouseStatus; now it is a no-op
  // for the warehouse state, correctly leaving the last warehouse state intact.
  // The order will be removed from queue by delivery-status-in filtering.
}

async function handleDelivered({ orderId }: ShipmentEvent): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      merchantId: true,
      organizationId: true,
      codAmount: true,
      driverId: true,
    },
  });

  if (!order) return;

  // Release driver back to available pool
  if (order.driverId) {
    await prisma.driver
      .update({ where: { id: order.driverId }, data: { status: "AVAILABLE" } })
      .catch((err) => console.error(`[OrderEventBus] handleDelivered: driver release failed — orderId=${orderId} driverId=${order.driverId}:`, err));
  }

  // Disconnect delivered order from warehouse (removes from all warehouse queues)
  await (prisma.order as any)
    .update({ where: { id: orderId }, data: { warehouseId: null } })
    .catch((err: unknown) => console.error(`[OrderEventBus] handleDelivered: warehouse disconnect failed — orderId=${orderId}:`, err));

  // Trigger COD + commission finance flow (dead-letter on failure)
  try {
    await applyShippingDeliveryFinance({
      orderId: order.id,
      merchantId: order.merchantId,
      organizationId: order.organizationId,
      codAmount: typeof order.codAmount === "number" ? order.codAmount : 0,
    });
  } catch (financeErr) {
    console.error(`[OrderEventBus] handleDelivered: FINANCE FAILED — orderId=${orderId}:`, financeErr);
    // Persist to dead-letter queue so the failure is visible and re-processable
    await prisma.integrationEvent
      .create({
        data: {
          eventType: 'FINANCE_DELIVERY_FAILED',
          payload: JSON.stringify({
            orderId: order.id,
            merchantId: order.merchantId,
            organizationId: order.organizationId,
            codAmount: typeof order.codAmount === 'number' ? order.codAmount : 0,
            failedAt: new Date().toISOString(),
            error: financeErr instanceof Error ? financeErr.message : String(financeErr),
          }),
          status: 'FAILED',
        },
      })
      .catch((dlErr: unknown) => console.error(`[OrderEventBus] dead-letter write failed — orderId=${orderId}:`, dlErr));
  }
}

async function handleReturned({ orderId }: ShipmentEvent): Promise<void> {
  await handleTerminal({ orderId, toStatus: "RETURNED", fromStatus: "FAILED" });
  await (prisma.order as any)
    .update({ where: { id: orderId }, data: { warehouseStatus: "RETURNED_TO_WAREHOUSE" } })
    .catch((err: unknown) => console.error(`[OrderEventBus] handleReturned: warehouseStatus update failed — orderId=${orderId}:`, err));
}

async function handleTerminal({ orderId }: ShipmentEvent): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { driverId: true },
  });

  if (!order?.driverId) return;

  await prisma.driver
    .update({ where: { id: order.driverId }, data: { status: "AVAILABLE" } })
    .catch((err) => console.error(`[OrderEventBus] handleTerminal: driver release failed — orderId=${orderId} driverId=${order.driverId}:`, err));
}

async function handleFailed({ orderId }: ShipmentEvent): Promise<void> {
  // Release driver first
  await handleTerminal({ orderId, toStatus: 'FAILED', fromStatus: 'FAILED' });

  // FIX 4: Disconnect failed order from warehouse.
  // Same strategy as DELIVERED: clearing warehouseId removes the order from all
  // warehouse counters and operational queries which are scoped by warehouseId.
  await (prisma.order as any)
    .update({
      where: { id: orderId },
      data: { warehouseId: null },
    })
    .catch(() => {});
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

const HANDLERS: Partial<
  Record<ShipmentStatus, (event: ShipmentEvent) => Promise<void>>
> = {
  PICKED_UP: handlePickedUp,
  IN_WAREHOUSE: handleInWarehouse,
  SORTED: handleSorted,
  OUT_FOR_DELIVERY: handleOutForDelivery,
  DELIVERED: handleDelivered,
  FAILED: handleFailed,
  RETURNED: handleReturned,
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fire-and-forget dispatcher. Call this after a shipment status transition
 * is successfully committed to the database. Failures are logged and isolated.
 */
export function dispatchShipmentEvent(event: ShipmentEvent): void {
  const handler = HANDLERS[event.toStatus];
  if (!handler) return;

  void handler(event).catch((err) => {
    console.error(
      `[OrderEventBus] handler failed — status=${event.toStatus} orderId=${event.orderId}:`,
      err
    );
  });
}

export type WarehouseLifecycleAction =
  | 'ASSIGN'
  | 'RECEIVE'
  | 'SORT'
  | 'READY_FOR_DISPATCH'
  | 'RETURN_TO_WAREHOUSE';

export async function recordWarehouseLifecycle(params: {
  orderId: string;
  action: WarehouseLifecycleAction;
  warehouseId?: string | null;
  warehouseName?: string | null;
  previousStatus?: string | null;
  nextStatus?: string | null;
  note?: string | null;
  organizationId?: string | null;
  tenantId?: string | null;
  actorId?: string | null;
  actorType?: string | null;
  updatedBy?: string;
  db?: any;
}): Promise<void> {
  const nextStatus: WarehouseLifecycleStatus = normalizeWarehouseStatus(
    params.nextStatus ||
      (params.action === 'ASSIGN'
        ? 'PENDING_RECEIPT'
        : params.action === 'RECEIVE'
          ? 'RECEIVED_AT_WAREHOUSE'
          : params.action === 'SORT'
            ? 'SORTING'
            : params.action === 'READY_FOR_DISPATCH'
              ? 'READY_FOR_DISPATCH'
              : 'RETURNED_TO_WAREHOUSE')
  );

  const note =
    params.note ||
    `Warehouse ${params.action.toLowerCase().replace(/_/g, ' ')}${params.warehouseName ? `: ${params.warehouseName}` : ''} (${getWarehouseStatusLabel(nextStatus)})`;

  await appendShipmentLog({
    orderId: params.orderId,
    status: nextStatus,
    updatedBy: params.updatedBy || 'WAREHOUSE',
    note,
    fromStatus: params.previousStatus ?? null,
    actorId: params.actorId ?? null,
    actorType: params.actorType ?? null,
    metadata: {
      action: params.action,
      warehouseId: params.warehouseId ?? null,
      warehouseName: params.warehouseName ?? null,
      warehouseStatus: nextStatus,
    },
    organizationId: params.organizationId ?? null,
    tenantId: params.tenantId ?? null,
    db: params.db,
  });
}
