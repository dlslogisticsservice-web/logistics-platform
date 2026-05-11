/**
 * GET /api/admin/warehouse/{warehouseId}/activity-feed
 * Get recent warehouse receiving activity
 * Shows timeline entries for warehouse lifecycle actions
 */

import { NextResponse } from 'next/server';
import { getTenantContext } from '@/lib/tenant/context';
import prisma from '@/lib/prisma';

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
        { status: 401 }
      );
    }
    if (!warehouseId) {
      return NextResponse.json(
        { success: false, message: 'Warehouse ID is required' },
        { status: 400 }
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
        { status: 404 }
      );
    }

    // Get orders for this warehouse
    const warehouseOrders = await prisma.order.findMany({
      where: {
        warehouseId: warehouseId,
        organizationId: tenantContext.organizationId,
      },
      select: { id: true },
    });

    const orderIds = warehouseOrders.map((o) => o.id);

    if (orderIds.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        meta: {
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          total: 0,
        },
      });
    }

    // Get timeline entries for these orders, filtered for warehouse-related actions
    const timeline = await prisma.orderTimeline.findMany({
      where: {
        orderId: { in: orderIds },
        organizationId: tenantContext.organizationId,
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

    return NextResponse.json({
      success: true,
      data: activities,
      meta: {
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        total: activities.length,
      },
    });
  } catch (error) {
    console.error('[Warehouse Activity Feed] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
