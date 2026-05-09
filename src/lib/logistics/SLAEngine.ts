import { serializePayload, deserializePayload } from '@/lib/events/payload-helper';

/**
 * SLAEngine: Proactively detects delivery delays and driver stalls.
 */
export class SLAEngine {
  private static MAX_DRIFT_MINS = 15;        // Alert if delayed by > 15m
  private static STALL_THRESHOLD_MINS = 10;  // Alert if driver stationary > 10m
  private static DEDUPLICATION_WINDOW_MINS = 30; // Don't re-alert for 30m

  /**
   * monitorActiveRoutes: High-performance batch monitoring for the entire fleet.
   */
  static async monitorActiveRoutes() {
    console.log(`[SLAEngine] Starting audit of active routes...`);
    
    const activeRoutes = await prisma.route.findMany({
      where: { status: 'IN_PROGRESS' },
      include: {
        driver: true,
        stops: {
          where: { status: 'PENDING' },
          orderBy: { sequence: 'asc' },
          take: 3, // Optimization: Only monitor the next 3 upcoming stops
          include: { order: true }
        }
      }
    });

    for (const route of activeRoutes) {
      await this.processRouteSLA(route);
    }
  }

  /**
   * processRouteSLA: Evaluates a single route against reliability thresholds.
   */
  private static async processRouteSLA(route: any) {
    const alerts: any[] = [];

    // 1. Stall Detection (Stale GPS)
    if (route.driver?.lastLocationUpdate) {
      const idleTimeMins = (Date.now() - route.driver.lastLocationUpdate.getTime()) / 60000;
      if (idleTimeMins >= this.STALL_THRESHOLD_MINS) {
        alerts.push({ 
          type: 'STALL_DETECTED', 
          severity: 'HIGH', 
          details: `Driver ${route.driver.name} idle for ${Math.round(idleTimeMins)}m` 
        });
      }
    }

    // 2. Predictive Drift Detection (Comparing current ETA vs original promise)
    for (const stop of route.stops) {
      if (stop.estimatedArrival && stop.originalEstimatedArrival) {
        const driftMins = (stop.estimatedArrival.getTime() - stop.originalEstimatedArrival.getTime()) / 60000;

        if (driftMins >= this.MAX_DRIFT_MINS) {
          alerts.push({ 
            type: 'ETA_DRIFT', 
            severity: 'MEDIUM', 
            orderId: stop.orderId,
            details: `ETA drifted by ${Math.round(driftMins)}m from original promise.` 
          });
        }
      }
    }

    // 3. Deduplicated Alert Emission
    for (const alert of alerts) {
      const isDuplicate = await this.checkDuplicateAlert(route.id, alert.type);
      if (isDuplicate) continue;

      await prisma.integrationEvent.create({
        data: {
          eventType: 'SLA_VIOLATION',
          payload: serializePayload({
            routeId: route.id,
            driverId: route.driverId,
            ...alert,
            timestamp: new Date().toISOString()
          }),
          status: 'PENDING'
        }
      });
    }
  }

  /**
   * checkDuplicateAlert: Prevents "Alert Fatigue" by windowing similar events.
   */
  private static async checkDuplicateAlert(routeId: string, type: string) {
    const windowStart = new Date(Date.now() - (this.DEDUPLICATION_WINDOW_MINS * 60000));
    
    // We check if an alert for this specific route and type was created recently
    const recentEvents = await prisma.integrationEvent.findMany({
      where: {
        eventType: 'SLA_VIOLATION',
        createdAt: { gte: windowStart }
      }
    });

    // Manual filtering since SQLite doesn't support JSON path queries natively in Prisma
    return recentEvents.some(event => {
      const data = deserializePayload(event.payload);
      return data.routeId === routeId && data.type === type;
    });
  }
}
