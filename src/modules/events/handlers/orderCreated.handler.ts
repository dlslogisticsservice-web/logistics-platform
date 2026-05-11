import { ShipmentEvent } from '../types';
import prisma from '@/lib/prisma';
import { emitRealtimeEvent } from '@/lib/socket-client';
import { OrderService } from '@/services/order.service';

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

    // 2. Auto Driver Assignment Logic
    console.log(`[Handler: ORDER_CREATED] Searching for available drivers...`);
    const availableDriver = await prisma.driver.findFirst({
      where: {
        status: "AVAILABLE"
      }
    });

    if (availableDriver) {
      console.log(`[Handler: ORDER_CREATED] Found driver: ${availableDriver.name} (${availableDriver.id}). Assigning...`);

      const assignment = await OrderService.assignDriver({
        orderId,
        driverId: availableDriver.id,
        source: 'AUTO',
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
