/**
 * POST /api/admin/warehouse/{warehouseId}/receive
 * Transition a shipment to RECEIVED_AT_WAREHOUSE status
 * Updates warehouse operational status and records timeline entry
 */

import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';
import { getTenantContext } from '@/lib/tenant/context';
import { z } from 'zod';
import prisma from '@/lib/prisma';

const receiveShipmentSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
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

    const body = await request.json();
    const validated = receiveShipmentSchema.parse(body);

    // Verify order exists and is assigned to this warehouse
    const order = await prisma.order.findFirst({
      where: {
        id: validated.orderId,
        warehouseId: warehouseId,
        organizationId: tenantContext.organizationId,
      },
      select: {
        id: true,
        trackingId: true,
        warehouseStatus: true,
        warehouseId: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, message: 'Order not found or not assigned to this warehouse' },
        { status: 404 }
      );
    }

    // Update warehouse lifecycle using existing OrderService
    const result = await OrderService.updateWarehouseLifecycle({
      orderId: validated.orderId,
      action: 'RECEIVE',
      warehouseId: warehouseId,
      note: validated.note || `Shipment ${order.trackingId} received at ${warehouse.name}`,
      organizationId: tenantContext.organizationId,
      tenantId: tenantContext.tenantId,
      actorType: 'ADMIN',
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Shipment received successfully',
        data: result.data,
      },
      { status: 200 }
    );
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          message: 'Validation error',
          errors: error.flatten(),
        },
        { status: 400 }
      );
    }

    if (error?.statusCode) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.statusCode }
      );
    }

    console.error('[Warehouse Receive] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
