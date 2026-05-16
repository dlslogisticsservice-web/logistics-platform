import { ShipmentEvent } from '../types';
import prisma from '@/lib/prisma';
import { emitRealtimeEvent } from '@/lib/socket-client';
import { OrderService } from '@/services/order.service';
import { extractSystemAuditContext } from '@/lib/orders/audit-context';

export const handleOrderCreated = async (event: ShipmentEvent) => {
  const { orderId } = event.payload;

  console.log(`[Handler: ORDER_CREATED] Processing order ${orderId}`);

  try {
    // 1. Log timeline entry
    await prisma.orderTimeline.create({
      data: {
        orderId,
        status: 'CREATED',
        fromStatus: null,
        note: 'Order created successfully. Triggering auto-assignment...',
        actorId: null,
        actorType: 'SYSTEM',
        source: 'SYSTEM',
        metadata: null,
        organizationId: null,
        tenantId: null,
        createdAt: new Date(),
        description: 'Order created successfully. Triggering auto-assignment...',
        timestamp: new Date(),
      },
    });

    // Real-time: Notify about new order
    emitRealtimeEvent('order_created', { orderId });

    // 2. Auto Driver Assignment Logic — scoped to order's organization
    console.log(`[Handler: ORDER_CREATED] Searching for available drivers...`);

    // Fetch order org/tenant context for proper tenant scoping
    const orderCtx = await prisma.order.findUnique({
      where: { id: orderId },
      select: { organizationId: true, tenantId: true },
    });

    if (!orderCtx?.organizationId) {
      console.warn(`[Handler: ORDER_CREATED] Cannot auto-assign — missing organizationId for order ${orderId}`);
      return;
    }

    const availableDriver = await prisma.driver.findFirst({
      where: {
        status: 'AVAILABLE',
        organizationId: orderCtx.organizationId,
      },
    });

    if (availableDriver) {
      console.log(`[Handler: ORDER_CREATED] Found driver: ${availableDriver.name} (${availableDriver.id}). Assigning...`);

      const auditContext = extractSystemAuditContext({
        organizationId: orderCtx.organizationId,
        tenantId: orderCtx.tenantId ?? undefined,
        source: 'AUTO_ASSIGN',
      });

      const assignment = await OrderService.assignDriver({
        orderId,
        driverId: availableDriver.id,
        source: 'AUTO',
        auditContext,
      });

      if (!assignment.applied) {
        console.log(`[Handler: ORDER_CREATED] Skipping auto-assignment for ${orderId}. Reason: ${assignment.reason || 'NO_CHANGE'}`);
        return;
      }

      // Real-time: Notify about assignment
      emitRealtimeEvent('driver_assigned', { 
        orderId, 
        driverId: availableDriver.id,
        driverName: availableDriver.name
      });

      console.log(`[Handler: ORDER_CREATED] Successfully assigned order ${orderId} to driver ${availableDriver.id}`);
    } else {
      console.log(`[Handler: ORDER_CREATED] No available drivers found for order ${orderId}. Leaving in PENDING state.`);
    }

  } catch (error) {
    console.error(`[Handler: ORDER_CREATED] Failed to process order ${orderId}:`, error);
    throw error;
  }
};
