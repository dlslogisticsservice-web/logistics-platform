/**
 * GET /api/admin/warehouse/{warehouseId}/activity-feed
 * Get recent warehouse receiving activity
 * Shows timeline entries for warehouse lifecycle actions
 */

import { NextResponse } from 'next/server';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import prisma from '@/lib/prisma';
import { isTerminalDeliveryStatus } from '@/lib/warehouse/visibility';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ warehouseId: string }> }
) {
  try {
    const { warehouseId } = await params;
    const { searchParams } = new URL(request.url);
    const tenantContext = await getTenantContext(request);

    if (!tenantContext.organizationId) {
      return NextResponse.json(
        { success: false, message: 'Organization context not found' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    if (!warehouseId) {
      return NextResponse.json(
        { success: false, message: 'Warehouse ID is required' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100);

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
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    // Get orders for this warehouse
    const warehouseOrders = await prisma.order.findMany({
      where: {
        warehouseId,
        ...tenantScopeWhere(tenantContext),
      },
      select: { id: true, status: true },
    });

    const orderIds = warehouseOrders
      .filter((order) => !isTerminalDeliveryStatus(order.status))
      .map((order) => order.id);

    if (orderIds.length === 0) {
      return NextResponse.json(
        {
          success: true,
          data: [],
          meta: {
            warehouseId: warehouse.id,
            warehouseName: warehouse.name,
            total: 0,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Get timeline entries for these orders, filtered for warehouse-related actions
    const timeline = await prisma.orderTimeline.findMany({
      where: {
        orderId: { in: orderIds },
        organizationId: tenantContext.organizationId,
        ...(tenantContext.tenantId ? { tenantId: tenantContext.tenantId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        order: {
          select: {
            id: true,
            trackingId: true,
            customerName: true,
            warehouseStatus: true,
          },
        },
      },
    });

    // Format activity feed
    const activities = timeline.map((entry) => ({
      id: entry.id,
      timestamp: entry.createdAt,
      orderId: entry.orderId,
      trackingId: entry.order.trackingId,
      customerName: entry.order.customerName,
      status: entry.status,
      note: entry.note || entry.description,
      actorId: entry.actorId,
      actorType: entry.actorType,
    }));

    return NextResponse.json(
      {
        success: true,
        data: activities,
        meta: {
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          total: activities.length,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('[Warehouse Activity Feed] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
