/**
 * GET /api/admin/warehouse/incoming
 * List incoming shipments awaiting receipt at specified warehouse(s)
 * Filters by warehouseStatus=PENDING_RECEIPT by default
 */

import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';
import { getTenantContext } from '@/lib/tenant/context';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantContext = await getTenantContext(request);

    const warehouseId = searchParams.get('warehouseId') || searchParams.get('warehouse_id') || null;
    const branchId = searchParams.get('branchId') || searchParams.get('branch_id') || 'global';
    const warehouseStatus = searchParams.get('warehouseStatus') || 'PENDING_RECEIPT';
    const search = searchParams.get('search')?.trim() || null;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    if (!tenantContext.organizationId) {
      return NextResponse.json(
        { success: false, message: 'Organization context not found' },
        { status: 401 }
      );
    }

    // Use existing listWarehouseShipments with PENDING_RECEIPT status filter
    const result = await OrderService.listWarehouseShipments({
      warehouseId,
      branchId,
      status: warehouseStatus,
      // FIX: Exclude terminal delivery-state orders from all warehouse incoming views.
      deliveryStatusNotIn: [
        'DELIVERED',
        'FAILED',
        'FAILED_DELIVERY',
        'DELIVERY_REJECTED',
        'RETURNED',
      ],
      search,
      page,
      pageSize: limit,
      organizationId: tenantContext.organizationId,
      tenantId: tenantContext.tenantId,
      auditContext: tenantContext,
    });

    return NextResponse.json({
      success: true,
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    console.error('[Warehouse Incoming] List error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
