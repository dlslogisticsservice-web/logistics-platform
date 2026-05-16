import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { trackingRateLimiter, getRateLimitId, applyRateLimitHeaders } from '@/lib/rate-limit';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ trackingId: string }> }
) {
  const limitResult = trackingRateLimiter.check(getRateLimitId(request, 'track'));
  if (!limitResult.allowed) {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    applyRateLimitHeaders(headers, limitResult, 60);
    return new NextResponse(
      JSON.stringify({ success: false, message: 'Too many requests' }),
      { status: 429, headers }
    );
  }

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

    // Fetch timeline for public display — exclude sensitive fields (orgId, tenantId, actorId, metadata)
    const timelineEntries = await prisma.orderTimeline.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: 'asc' },
      select: {
        status: true,
        fromStatus: true,
        note: true,
        description: true,
        actorType: true,
        timestamp: true,
        createdAt: true,
      },
    });

    const timeline = timelineEntries.map(entry => ({
      status: entry.status,
      fromStatus: entry.fromStatus ?? null,
      note: entry.note ?? entry.description ?? null,
      actorType: entry.actorType ?? null,
      timestamp: entry.timestamp ?? entry.createdAt,
      time: entry.timestamp ?? entry.createdAt,
    }));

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
      totalPendingStops: pendingStops.length > 0 ? pendingStops.length : null,
      timeline,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
