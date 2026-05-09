import prisma from '@/lib/prisma';

/**
 * ETAEngine: Calculates dynamic arrival windows for logistics routes.
 */
export class ETAEngine {
  private static AVG_SPEED_KMH = 30;    // Average urban speed
  private static SERVICE_TIME_MINS = 5; // Time spent per stop for handover

  /**
   * updateRouteETAs: Recalculates all pending stop ETAs based on current driver position.
   */
  static async updateRouteETAs(params: { 
    routeId: string; 
    currentLat: number; 
    currentLng: number 
  }) {
    const { routeId, currentLat, currentLng } = params;

    // 1. Fetch the route and its pending stops in sequence
    const route = await prisma.route.findUnique({
      where: { id: routeId },
      include: {
        stops: {
          where: { status: 'PENDING' },
          orderBy: { sequence: 'asc' },
          include: { order: true }
        }
      }
    });

    if (!route || route.stops.length === 0) return [];

    let lastLat = currentLat;
    let lastLng = currentLng;
    let cumulativeTimeMins = 0;
    const now = new Date();

    const etaUpdates = [];

    // 2. Chained calculation loop
    for (const stop of route.stops) {
      // Use delivery coordinates from the linked order
      const targetLat = stop.order.driverLat || 0;
      const targetLng = stop.order.driverLng || 0;

      // Distance from previous point to this stop
      const distance = this.getHaversineDistance(lastLat, lastLng, targetLat, targetLng);
      
      // Time = (Distance / Speed) + Handover Buffer
      const travelTimeMins = (distance / this.AVG_SPEED_KMH) * 60;
      cumulativeTimeMins += (travelTimeMins + this.SERVICE_TIME_MINS);

      const estimatedArrival = new Date(now.getTime() + cumulativeTimeMins * 60000);

      etaUpdates.push({
        stopId: stop.id,
        estimatedArrival,
        distanceFromLast: distance
      });

      // Set this stop as the starting point for the next one
      lastLat = targetLat;
      lastLng = targetLng;
    }

    // 3. Persist updates to DB in a transaction
    await prisma.$transaction(
      etaUpdates.map(u => 
        prisma.routeStop.update({
          where: { id: u.stopId },
          data: { estimatedArrival: u.estimatedArrival }
        })
      )
    );

    // 4. Emit Outbox Event for real-time UI/Notification updates
    await prisma.integrationEvent.create({
      data: {
        eventType: 'ROUTE_ETA_UPDATED',
        payload: JSON.stringify({ 
          routeId, 
          updatedStops: etaUpdates.length,
          lastCalculation: now.toISOString() 
        }),
        status: 'PENDING'
      }
    });

    return etaUpdates;
  }

  /**
   * getHaversineDistance: Helper for KM distance
   */
  private static getHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 5; // Default penalty distance
    
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
      
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }
}
