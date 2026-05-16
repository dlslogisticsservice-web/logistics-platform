/**
 * GET /api/admin/warehouse/{warehouseId}/counters
 * Get warehouse operational counters by status
 * Counts: awaiting_receipt, received, sorting, ready_for_dispatch
 */

import { NextResponse } from 'next/server';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import prisma from '@/lib/prisma';
import { normalizeWarehouseStatus, WAREHOUSE_STATUS_LABELS } from '@/lib/warehouse/lifecycle';
import { isReadyQueueDeliveryStatus, isTerminalDeliveryStatus } from '@/lib/warehouse/visibility';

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
    if (!warehouseId) {
      return NextResponse.json(
        { success: false, message: 'Warehouse ID is required' },
        { status: 400 }
      );
    }

    // Verify warehouse exists and belongs to this organization
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: warehouseId,
        organizationId: tenantContext.organizationId,
      },
      select: { id: true, name: true },
    });

    if (!warehouse) {
      return NextResponse.json(
        { success: false, message: 'Warehouse not found' },
        { status: 404 }
      );
    }

    // Get count of orders by warehouse status
    const orders = await prisma.order.findMany({
      where: {
        warehouseId,
        ...tenantScopeWhere(tenantContext),
      },
      select: { warehouseStatus: true, status: true },
    });

    // Build counters grouped by status
    const counters: Record<string, number> = {
      awaiting_receipt: 0,
      received: 0,
      sorting: 0,
      ready_for_dispatch: 0,
      returned: 0,
    };

    const statusCounts: Record<string, number> = {};

    orders.forEach((order) => {
      // FIX: Exclude terminal delivery-state orders from ALL warehouse counters.
      if (isTerminalDeliveryStatus(order.status)) {
        return;
      }
      const normalized = normalizeWarehouseStatus(order.warehouseStatus || 'PENDING_RECEIPT');
      if (normalized === 'READY_FOR_DISPATCH' && !isReadyQueueDeliveryStatus(order.status)) {
        return;
      }
      statusCounts[normalized] = (statusCounts[normalized] || 0) + 1;
    });

    // Map to counter keys
    counters.awaiting_receipt = statusCounts['PENDING_RECEIPT'] || 0;
    counters.received = statusCounts['RECEIVED_AT_WAREHOUSE'] || 0;
    counters.sorting = statusCounts['SORTING'] || 0;
    counters.ready_for_dispatch = statusCounts['READY_FOR_DISPATCH'] || 0;
    counters.returned = statusCounts['RETURNED_TO_WAREHOUSE'] || 0;

    const total = Object.values(counters).reduce((a, b) => a + b, 0);

    return NextResponse.json({
      success: true,
      data: {
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        counters,
        total,
        labels: WAREHOUSE_STATUS_LABELS,
      },
    });
  } catch (error) {
    console.error('[Warehouse Counters] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
