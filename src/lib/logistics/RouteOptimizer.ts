/**
 * RouteOptimizer: Advanced dynamic routing logic.
 * Optimizes stop sequences using Best-Fit Insertion.
 */

export type LatLngStop = {
  lat: number;
  lng: number;
};

export type OptimizeRouteResult = {
  orderedStops: LatLngStop[];
  totalDistanceKm: number;
  estimatedEtaMinutes: number;
};

export class RouteOptimizer {
  private static MAX_DETOUR_KM = 5.0; // Don't append if it adds > 5km to the route
  private static AVG_SPEED_KMH = 40;

  /**
   * findBestInsertionSlot: Iterates through all possible gaps in a route
   * to find the one that minimizes the total distance increase.
   */
  static findBestInsertionSlot(
    driverLoc: { lat: number; lng: number },
    pendingStops: any[], 
    newOrderLoc: { lat: number; lng: number }
  ) {
    let bestSlotIndex = pendingStops.length; // Default to end
    let minAddedDistance = Infinity;

    // We test every gap:
    // Gap 0: Between Driver and Stop[0]
    // Gap 1: Between Stop[0] and Stop[1]
    // ...
    // Gap N: After the last Stop
    for (let i = 0; i <= pendingStops.length; i++) {
      const prev = i === 0 
        ? driverLoc 
        : { lat: pendingStops[i - 1].order.driverLat, lng: pendingStops[i - 1].order.driverLng };
      
      const next = i === pendingStops.length 
        ? null 
        : { lat: pendingStops[i].order.driverLat, lng: pendingStops[i].order.driverLng };

      const addedDistance = this.calculateMarginalCost(prev, next, newOrderLoc);

      if (addedDistance < minAddedDistance) {
        minAddedDistance = addedDistance;
        bestSlotIndex = i;
      }
    }

    return {
      bestSlotIndex,
      addedDistance: parseFloat(minAddedDistance.toFixed(2)),
      isAcceptable: minAddedDistance <= this.MAX_DETOUR_KM
    };
  }

  /**
   * calculateMarginalCost: (Dist A->X + Dist X->B) - Dist A->B
   */
  private static calculateMarginalCost(prev: any, next: any, target: any): number {
    const distToTarget = this.getHaversine(prev.lat, prev.lng, target.lat, target.lng);
    
    if (!next) {
      return distToTarget; // Appending at the very end
    }

    const distFromTargetToNext = this.getHaversine(target.lat, target.lng, next.lat, next.lng);
    const originalDist = this.getHaversine(prev.lat, prev.lng, next.lat, next.lng);

    return (distToTarget + distFromTargetToNext) - originalDist;
  }

  /**
   * optimizeRoute: Fast nearest-neighbor optimization for multi-stop delivery.
   * No external APIs and no heavy optimization routines.
   */
  static optimizeRoute(stops: LatLngStop[], driverLocation: LatLngStop): OptimizeRouteResult {
    try {
      if (!Array.isArray(stops) || stops.length === 0) {
        return {
          orderedStops: [],
          totalDistanceKm: 0,
          estimatedEtaMinutes: 0,
        };
      }

      const validStops = stops.filter((stop) =>
        Number.isFinite(Number(stop?.lat)) && Number.isFinite(Number(stop?.lng))
      );

      if (validStops.length === 0) {
        return {
          orderedStops: [],
          totalDistanceKm: 0,
          estimatedEtaMinutes: 0,
        };
      }

      const startLat = Number(driverLocation?.lat);
      const startLng = Number(driverLocation?.lng);
      const hasValidStart = Number.isFinite(startLat) && Number.isFinite(startLng);
      const current = hasValidStart
        ? { lat: startLat, lng: startLng }
        : { lat: Number(validStops[0].lat), lng: Number(validStops[0].lng) };

      const remaining = validStops.map((stop) => ({
        lat: Number(stop.lat),
        lng: Number(stop.lng),
      }));

      const orderedStops: LatLngStop[] = [];
      let totalDistanceKm = 0;

      while (remaining.length > 0) {
        let nearestIndex = 0;
        let nearestDistance = Number.POSITIVE_INFINITY;

        for (let i = 0; i < remaining.length; i += 1) {
          const candidate = remaining[i];
          const distKm = this.getHaversine(current.lat, current.lng, candidate.lat, candidate.lng);

          if (distKm < nearestDistance) {
            nearestDistance = distKm;
            nearestIndex = i;
          }
        }

        const [nextStop] = remaining.splice(nearestIndex, 1);
        orderedStops.push(nextStop);
        totalDistanceKm += nearestDistance;
        current.lat = nextStop.lat;
        current.lng = nextStop.lng;
      }

      const estimatedEtaMinutes = Math.max(
        0,
        Math.ceil((totalDistanceKm / this.AVG_SPEED_KMH) * 60)
      );

      return {
        orderedStops,
        totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
        estimatedEtaMinutes,
      };
    } catch {
      return {
        orderedStops: [],
        totalDistanceKm: 0,
        estimatedEtaMinutes: 0,
      };
    }
  }

  private static getHaversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
    if (![lat1, lon1, lat2, lon2].every((value) => Number.isFinite(Number(value)))) return 10;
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

// Convenience export with the exact requested call style:
// optimizeRoute(stops, driverLocation)
export function optimizeRoute(stops: LatLngStop[], driverLocation: LatLngStop): OptimizeRouteResult {
  return RouteOptimizer.optimizeRoute(stops, driverLocation);
}
