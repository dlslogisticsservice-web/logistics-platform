import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';
import { getTenantContext } from '@/lib/tenant/context';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantContext = await getTenantContext(request);

    const warehouseId = searchParams.get('warehouseId') || searchParams.get('warehouse_id') || null;
    const branchId = searchParams.get('branchId') || searchParams.get('branch_id') || 'global';
    const status = searchParams.get('status') || null;
    const search = searchParams.get('search')?.trim() || null;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const result = await OrderService.listWarehouseShipments({
      warehouseId,
      branchId,
      status,
      search,
      page,
      pageSize: limit,
      organizationId: tenantContext.organizationId,
      tenantId: tenantContext.tenantId,
      auditContext: tenantContext,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Warehouse shipment listing error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}