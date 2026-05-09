import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ trackingId: string }> }
) {
  try {
    const { trackingId } = await params;
    const order = await prisma.order.findUnique({
      where: { trackingId },
      include: {
        driver: { 
          select: { 
            id: true, 
            name: true, 
            phone: true, 
            latitude: true, 
            longitude: true,
            vehicleType: true
          } 
        },
        routeStop: { 
          include: { 
            route: { 
              include: { 
                stops: { 
                  where: { status: 'PENDING' }, 
                  orderBy: { sequence: 'asc' } 
                } 
              } 
            } 
          } 
        }
      }
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Calculate queue position if assigned to a route
    const pendingStops = order.routeStop?.route?.stops || [];
    const queuePosition = pendingStops.findIndex(s => s.orderId === order.id) + 1;

    return NextResponse.json({
      order: {
        id: order.id,
        trackingId: order.trackingId,
        status: order.status,
        customerName: order.customerName,
        deliveryAddress: order.deliveryAddress,
        lat: order.driverLat, // Delivery point lat
        lng: order.driverLng  // Delivery point lng
      },
      driver: order.driver,
      eta: order.routeStop?.estimatedArrival,
      queuePosition: queuePosition > 0 ? queuePosition : null,
      totalPendingStops: pendingStops.length > 0 ? pendingStops.length : null
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
