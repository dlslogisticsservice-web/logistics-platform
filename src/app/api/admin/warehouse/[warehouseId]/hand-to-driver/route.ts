import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { appendShipmentLog } from '@/lib/shipping/workflow';
import { isValidTransition } from '@/lib/orders/status';
import { normalizeShipmentStatus } from '@/modules/orders/shipment_status/constants';
import prisma from '@/lib/prisma';

const handToDriverSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  handoverBy: z.string().min(1).optional(),
  handoverAt: z.string().datetime().optional(),
  assignedAt: z.string().datetime().optional(),
  note: z.string().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ warehouseId: string }> }
) {
  try {
    const { warehouseId } = await params;
    const tenantContext = await getTenantContext(request);

    if (!tenantContext.organizationId) {
      return NextResponse.json(
        { success: false, message: 'Organization context not found' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validated = handToDriverSchema.parse(body);

    const warehouse = await prisma.warehouse.findFirst({
      where: { id: warehouseId, organizationId: tenantContext.organizationId },
      select: { id: true, name: true },
    });

    if (!warehouse) {
      return NextResponse.json(
        { success: false, message: 'Warehouse not found' },
        { status: 404 }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        id: validated.orderId,
        warehouseId,
        ...tenantScopeWhere(tenantContext),
      },
      include: {
        driver: { select: { id: true, name: true, phone: true } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, message: 'Order not found or not assigned to this warehouse' },
        { status: 404 }
      );
    }

    if (!order.driverId || !order.driver) {
      return NextResponse.json(
        { success: false, message: 'No driver assigned to this order. Assign a driver before confirming handover.' },
        { status: 422 }
      );
    }

    if (order.warehouseStatus !== 'READY_FOR_DISPATCH') {
      return NextResponse.json(
        { success: false, message: 'Order is not in READY_FOR_DISPATCH queue' },
        { status: 422 }
      );
    }

    const currentStatus = normalizeShipmentStatus(order.status);

    if (currentStatus !== 'PICKUP_REQUESTED' && currentStatus !== 'PICKED_UP' && currentStatus !== 'RETURNED') {
      return NextResponse.json(
        { success: false, message: 'Driver handover requires PICKUP_REQUESTED, PICKED_UP, or RETURNED status' },
        { status: 422 }
      );
    }

    const handoverTimestamp = validated.handoverAt ? new Date(validated.handoverAt) : new Date();
    const assignedTimestamp = validated.assignedAt ? new Date(validated.assignedAt) : new Date();
    const handoverBy = validated.handoverBy || 'WAREHOUSE_OPERATOR';

    const handoverNote =
      validated.note ||
      `Handed to driver ${order.driver.name} at ${warehouse.name}`;

    const shouldAdvanceStatus = isValidTransition(currentStatus, 'HANDED_TO_DRIVER');
    if (!shouldAdvanceStatus) {
      return NextResponse.json(
        { success: false, message: `Invalid transition: cannot move from ${currentStatus} to HANDED_TO_DRIVER` },
        { status: 422 }
      );
    }

    const nextStatus: string = shouldAdvanceStatus ? 'HANDED_TO_DRIVER' : currentStatus;

    await prisma.$transaction(async (tx) => {
      if (shouldAdvanceStatus) {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'HANDED_TO_DRIVER' },
        });
      }

      await appendShipmentLog({
        orderId: order.id,
        status: nextStatus,
        fromStatus: currentStatus,
        updatedBy: 'WAREHOUSE_HANDOVER',
        note: handoverNote,
        actorId: null,
        actorType: 'DISPATCHER',
        metadata: {
          assignedDriverId: order.driverId,
          assignedAt: assignedTimestamp.toISOString(),
          handoverBy,
          handoverTimestamp: handoverTimestamp.toISOString(),
        },
        organizationId: tenantContext.organizationId,
        tenantId: tenantContext.tenantId ?? null,
        db: tx,
      });

      await tx.integrationEvent.create({
        data: {
          eventType: 'ORDER_HANDED_TO_DRIVER',
          payload: JSON.stringify({
            orderId: order.id,
            trackingId: order.trackingId,
            warehouseId,
            warehouseName: warehouse.name,
            driverId: order.driverId,
            driverName: order.driver?.name ?? null,
            previousStatus: currentStatus,
            nextStatus,
            assignedDriverId: order.driverId,
            assignedAt: assignedTimestamp.toISOString(),
            handoverBy,
            handoverTimestamp: handoverTimestamp.toISOString(),
            note: handoverNote,
            timestamp: new Date().toISOString(),
          }),
          status: 'PENDING',
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: 'Pickup confirmation recorded',
      data: {
        orderId: order.id,
        trackingId: order.trackingId,
        previousStatus: currentStatus,
        nextStatus,
        assignedAt: assignedTimestamp,
        handoverBy,
        handoverTimestamp,
        driverId: order.driverId,
        driverName: order.driver.name,
      },
    });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, message: (error.issues ?? error.errors)?.[0]?.message || 'Validation error' },
        { status: 400 }
      );
    }
    console.error('[warehouse/hand-to-driver] POST error', error);
    const err = error as { message?: string; statusCode?: number };
    return NextResponse.json(
      { success: false, message: err?.message || 'Internal server error' },
      { status: err?.statusCode ?? 500 }
    );
  }
}
