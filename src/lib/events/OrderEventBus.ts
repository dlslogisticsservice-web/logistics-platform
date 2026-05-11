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

  // Skip if order already has a driver assigned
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

  await prisma.$transaction([
    prisma.order.update({ where: { id: orderId }, data: { driverId: driver.id } }),
    prisma.driver.update({ where: { id: driver.id }, data: { status: "BUSY" } }),
  ]);
}

async function handleInWarehouse({ orderId }: ShipmentEvent): Promise<void> {
  await (prisma.order as any).update({
    where: { id: orderId },
    data: { warehouseStatus: "RECEIVED_AT_WAREHOUSE" },
  });
}

async function handleSorted({ orderId }: ShipmentEvent): Promise<void> {
  await (prisma.order as any).update({
    where: { id: orderId },
    data: { warehouseStatus: "SORTING" },
  });
}

async function handleOutForDelivery({ orderId }: ShipmentEvent): Promise<void> {
  await (prisma.order as any).update({
    where: { id: orderId },
    data: { warehouseStatus: "READY_FOR_DISPATCH" },
  });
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
      .catch(() => {});
  }

  // Trigger COD + commission finance flow
  await applyShippingDeliveryFinance({
    orderId: order.id,
    merchantId: order.merchantId,
    organizationId: order.organizationId,
    codAmount: typeof order.codAmount === "number" ? order.codAmount : 0,
  });
}

async function handleReturned({ orderId }: ShipmentEvent): Promise<void> {
  await handleTerminal({ orderId, toStatus: "RETURNED", fromStatus: "FAILED" });
  await (prisma.order as any)
    .update({
      where: { id: orderId },
      data: { warehouseStatus: "RETURNED_TO_WAREHOUSE" },
    })
    .catch(() => {});
}

async function handleTerminal({ orderId }: ShipmentEvent): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { driverId: true },
  });

  if (!order?.driverId) return;

  await prisma.driver
    .update({ where: { id: order.driverId }, data: { status: "AVAILABLE" } })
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
  FAILED: handleTerminal,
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
