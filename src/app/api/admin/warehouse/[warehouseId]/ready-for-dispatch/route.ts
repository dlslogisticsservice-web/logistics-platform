/**
 * GET  /api/admin/warehouse/{warehouseId}/ready-for-dispatch
 *   List orders in READY_FOR_DISPATCH warehouseStatus for this warehouse.
 *
 * PATCH /api/admin/warehouse/{warehouseId}/ready-for-dispatch
 *   Assign a driver to one or more orders from the warehouse queue.
 *   Reuses OrderService.assignDriver — no duplicate dispatch logic.
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { OrderService } from '@/services/order.service';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { normalizeShipmentStatus } from '@/modules/orders/shipment_status/constants';
import { READY_QUEUE_DELIVERY_STATUSES } from '@/lib/warehouse/visibility';
import prisma from '@/lib/prisma';

// ─── GET ─────────────────────────────────────────────────────────────────────

export async function GET(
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

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const pageSize = Math.min(50, parseInt(searchParams.get('pageSize') || '20', 10));
    const branchId = searchParams.get('branchId') || 'global';

    const result = await OrderService.listWarehouseShipments({
      warehouseId,
      branchId: branchId === 'global' ? null : branchId,
      status: 'READY_FOR_DISPATCH',
      deliveryStatusIn: [...READY_QUEUE_DELIVERY_STATUSES],
      search: search || null,
      page,
      pageSize,
      organizationId: tenantContext.organizationId,
      tenantId: tenantContext.tenantId,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[warehouse/ready-for-dispatch] GET error', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

// ─── PATCH (assign driver) ────────────────────────────────────────────────────

const assignDriverSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1, 'At least one order ID is required'),
  driverId: z.string().min(1, 'Driver ID is required'),
});

export async function PATCH(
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
    const validated = assignDriverSchema.parse(body);

    // Verify warehouse belongs to this org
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

    const eligibleOrders = await prisma.order.findMany({
      where: {
        id: { in: validated.orderIds },
        warehouseId,
        warehouseStatus: 'READY_FOR_DISPATCH',
        status: {
          in: READY_QUEUE_DELIVERY_STATUSES.map((value) => normalizeShipmentStatus(value)),
        },
        ...tenantScopeWhere(tenantContext),
      },
      select: { id: true },
    });

    const eligibleOrderIds = new Set(eligibleOrders.map((order) => order.id));
    const nonEligibleOrderIds = validated.orderIds.filter((orderId) => !eligibleOrderIds.has(orderId));

    // Assign driver to each order using existing OrderService — no new dispatch logic
    const results = await Promise.allSettled(
      Array.from(eligibleOrderIds).map((orderId) =>
        OrderService.assignDriver({
          orderId,
          driverId: validated.driverId,
          source: 'MANUAL',
          organizationId: tenantContext.organizationId,
          tenantId: tenantContext.tenantId,
        })
      )
    );

    const succeeded: string[] = [];
    const failed: Array<{ orderId: string; reason: string }> = nonEligibleOrderIds.map((orderId) => ({
      orderId,
      reason: 'Order is not eligible for READY_FOR_DISPATCH assignment',
    }));

    results.forEach((result, idx) => {
      const orderId = Array.from(eligibleOrderIds)[idx];
      if (result.status === 'fulfilled') {
        succeeded.push(orderId);
      } else {
        failed.push({
          orderId,
          reason: String((result.reason as any)?.message || 'Unknown error'),
        });
      }
    });

    return NextResponse.json({
      success: true,
      message: `${succeeded.length} order(s) assigned successfully`,
      data: { succeeded, failed },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, message: (error.issues ?? error.errors)?.[0]?.message || 'Validation error' },
        { status: 400 }
      );
    }
    console.error('[warehouse/ready-for-dispatch] PATCH error', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Internal server error' },
      { status: error?.statusCode ?? 500 }
    );
  }
}

// ─── POST (re-dispatch returned shipments) ───────────────────────────────────

const redispatchSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1, 'At least one order ID is required'),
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
    const validated = redispatchSchema.parse(body);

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

    const candidates = await prisma.order.findMany({
      where: {
        id: { in: validated.orderIds },
        warehouseId,
        warehouseStatus: 'RETURNED_TO_WAREHOUSE',
        status: {
          in: ['RETURNED', 'FAILED_DELIVERY', 'DELIVERY_REJECTED', 'FAILED'].map((value) =>
            normalizeShipmentStatus(value)
          ),
        },
        ...tenantScopeWhere(tenantContext),
      },
      select: { id: true, trackingId: true },
    });

    const candidateIds = new Set(candidates.map((order) => order.id));
    const nonEligibleOrderIds = validated.orderIds.filter((orderId) => !candidateIds.has(orderId));

    const results = await Promise.allSettled(
      candidates.map((order) =>
        OrderService.updateWarehouseLifecycle({
          orderId: order.id,
          action: 'READY_FOR_DISPATCH',
          warehouseId,
          note: validated.note || `Re-dispatch queued from return flow (${order.trackingId})`,
          organizationId: tenantContext.organizationId,
          tenantId: tenantContext.tenantId,
          actorType: 'ADMIN',
        })
      )
    );

    const succeeded: string[] = [];
    const failed: Array<{ orderId: string; reason: string }> = nonEligibleOrderIds.map((orderId) => ({
      orderId,
      reason: 'Order is not eligible for re-dispatch from RETURNED_TO_WAREHOUSE',
    }));

    results.forEach((result, idx) => {
      const orderId = candidates[idx]?.id;
      if (!orderId) return;
      if (result.status === 'fulfilled') {
        succeeded.push(orderId);
      } else {
        failed.push({
          orderId,
          reason: String((result.reason as any)?.message || 'Unknown error'),
        });
      }
    });

    return NextResponse.json({
      success: true,
      message: `${succeeded.length} order(s) moved back to READY_FOR_DISPATCH`,
      data: { succeeded, failed },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, message: (error.issues ?? error.errors)?.[0]?.message || 'Validation error' },
        { status: 400 }
      );
    }

    console.error('[warehouse/ready-for-dispatch] POST error', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Internal server error' },
      { status: error?.statusCode ?? 500 }
    );
  }
}
