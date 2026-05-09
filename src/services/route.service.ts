import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { serializePayload } from '@/lib/events/payload-helper';
import { RouteOptimizer } from '@/lib/logistics/RouteOptimizer';
import { ETAEngine } from '@/lib/logistics/ETAEngine';

export class RouteService {
  /**
   * createBatch: Clusters orders into a new Route.
   * Uses a transaction to ensure atomicity.
   */
  static async createBatch(params: { 
    organizationId: string; 
    zone: string; 
    maxOrders?: number 
  }) {
    const MAX_ORDERS = params.maxOrders || 25;

    return prisma.$transaction(async (tx) => {
      // 1. Find orders ready for dispatch in this zone that aren't already routed
      const orders = await tx.order.findMany({
        where: {
          organizationId: params.organizationId,
          governorate: params.zone,
          status: 'READY_FOR_DISPATCH',
          routeStop: null,
        },
        take: MAX_ORDERS,
      });

      if (orders.length === 0) return null;

      // 2. Create the Route record
      const route = await tx.route.create({
        data: {
          organizationId: params.organizationId,
          zone: params.zone,
          status: 'PENDING',
          totalOrders: orders.length,
        },
      });

      // 3. Optimize sequence (Nearest Neighbor V1 - Simple sort by age)
      const sortedOrders = [...orders].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

      // 4. Create RouteStops and link Orders
      for (const [index, order] of sortedOrders.entries()) {
        await tx.routeStop.create({
          data: {
            routeId: route.id,
            orderId: order.id,
            sequence: index + 1,
            status: 'PENDING',
          },
        });

        // Reserve the order so it's not picked up by other batches
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'BATCHED' }
        });
      }

      // 5. Emit Outbox Event for Warehouse Manifest
      await tx.integrationEvent.create({
        data: {
          eventType: 'ROUTE_CREATED',
          payload: serializePayload({ 
            routeId: route.id, 
            orderCount: orders.length,
            zone: params.zone 
          }),
          status: 'PENDING'
        }
      });

      return route;
    });
  }

  /**
   * assignDriver: Matches a driver to a tour.
   */
  static async assignDriver(routeId: string, driverId: string) {
    return prisma.$transaction(async (tx) => {
      const route = await tx.route.findUnique({
        where: { id: routeId },
        include: { stops: true }
      });

      if (!route || route.status !== 'PENDING') {
        throw new Error('Route is not available for assignment');
      }

      const driver = await tx.driver.findUnique({ where: { id: driverId } });
      if (!driver || driver.status !== 'AVAILABLE') {
        throw new Error('Driver is not available');
      }

      // 1. Update Route & Driver status
      const updatedRoute = await tx.route.update({
        where: { id: routeId },
        data: { 
          driverId, 
          status: 'ASSIGNED' 
        },
      });

      await tx.driver.update({
        where: { id: driverId },
        data: { status: 'BUSY' }
      });

      // 2. Cascade status update to all orders on this route
      await tx.order.updateMany({
        where: { id: { in: route.stops.map(s => s.orderId) } },
        data: { status: 'OUT_FOR_DELIVERY' }
      });

      // 3. Emit Outbox Event for Driver Notification
      await tx.integrationEvent.create({
        data: {
          eventType: 'ROUTE_ASSIGNED',
          payload: serializePayload({ 
            routeId: route.id, 
            driverId,
            stopCount: route.stops.length 
          }),
          status: 'PENDING'
        }
      });

      return updatedRoute;
    });
  }

  /**
   * handleAssignmentFailure: Marks route as failed if no driver accepts.
   */
  static async handleAssignmentFailure(routeId: string) {
    return prisma.$transaction(async (tx) => {
      const route = await tx.route.update({
        where: { id: routeId },
        data: { status: 'FAILED_ASSIGNMENT' }
      });

      // Emit event so Ops can be alerted via n8n/Slack
      await tx.integrationEvent.create({
        data: {
          eventType: 'ROUTE_ASSIGNMENT_FAILED',
          payload: serializePayload({ routeId: route.id, zone: route.zone }),
          status: 'PENDING'
        }
      });

      return route;
    });
  }

  /**
   * appendToRoute: Smart incremental logic for new orders.
   * Finds the most efficient gap in the route to insert the order.
   */
  static async appendToRoute(routeId: string, orderId: string) {
    return prisma.$transaction(async (tx) => {
      // 1. Fetch route, driver, and pending stops
      const route = await tx.route.findUnique({
        where: { id: routeId },
        include: { 
          driver: true,
          stops: { 
            where: { status: 'PENDING' },
            orderBy: { sequence: 'asc' },
            include: { order: true }
          } 
        }
      });

      if (!route || route.status === 'COMPLETED') {
        throw new Error('Cannot append to a completed route');
      }

      if (route.stops.length >= 30) {
        throw new Error('Route capacity exceeded');
      }

      const newOrder = await tx.order.findUnique({ where: { id: orderId } });
      if (!newOrder) throw new Error('Order not found');

      // 2. Find Best Insertion Slot
      const { bestSlotIndex } = RouteOptimizer.findBestInsertionSlot(
        { lat: route.driver?.latitude || 0, lng: route.driver?.longitude || 0 },
        route.stops,
        { lat: newOrder.driverLat || 0, lng: newOrder.driverLng || 0 }
      );

      // 3. Shift sequences for existing pending stops that come after the new slot
      const targetSequence = route.stops[bestSlotIndex] 
        ? route.stops[bestSlotIndex].sequence 
        : (route.stops[route.stops.length - 1]?.sequence || 0) + 1;

      await tx.routeStop.updateMany({
        where: { 
          routeId, 
          sequence: { gte: targetSequence } 
        },
        data: { sequence: { increment: 1 } }
      });

      // 4. Create the new Stop
      const stop = await tx.routeStop.create({
        data: {
          routeId,
          orderId,
          sequence: targetSequence,
          status: 'PENDING'
        }
      });

      // 5. Update Order Status
      await tx.order.update({
        where: { id: orderId },
        data: { status: route.status === 'ASSIGNED' ? 'OUT_FOR_DELIVERY' : 'BATCHED' }
      });

      // 6. Sync Route Stats
      await tx.route.update({
        where: { id: routeId },
        data: { totalOrders: { increment: 1 } }
      });

      // 7. Re-trigger ETA Engine (Atomic)
      await ETAEngine.updateRouteETAs({
        routeId,
        currentLat: route.driver?.latitude || 0,
        currentLng: route.driver?.longitude || 0
      });

      return stop;
    });
  }
}
