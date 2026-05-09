/**
 * OrderEventBus — centralized post-transition side-effect dispatcher.
 *
 * After every committed shipment status change, call dispatchShipmentEvent().
 * Each handler is fire-and-forget: failures are logged but never propagate.
 *
 * Registered hooks:
 *   PICKED_UP    → auto-assign an available driver from the order's branch
 *   IN_WAREHOUSE → mark order warehouseStatus = "RECEIVED"
 *   DELIVERED    → release driver + trigger finance (COD + commission)
 *   FAILED       → release driver
 *   RETURNED     → release driver
 */

import prisma from "@/lib/prisma";
import { applyShippingDeliveryFinance } from "@/lib/shipping/finance";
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
    data: { warehouseStatus: "IN_WAREHOUSE" },
  });
}

async function handleSorted({ orderId }: ShipmentEvent): Promise<void> {
  await (prisma.order as any).update({
    where: { id: orderId },
    data: { warehouseStatus: "IN_WAREHOUSE" },
  });
}

async function handleOutForDelivery({ orderId }: ShipmentEvent): Promise<void> {
  await (prisma.order as any).update({
    where: { id: orderId },
    data: { warehouseStatus: "DISPATCHED" },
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
      data: { warehouseStatus: "IN_WAREHOUSE" },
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
