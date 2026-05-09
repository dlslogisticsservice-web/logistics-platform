import { getRoute } from "@/lib/routing/ors";

export type Driver = {
  id: string;
  latitude: number;
  longitude: number;
  ordersCount: number;
  zone?: string | null;
  etaBiasMinutes?: number;
};

export type Order = {
  id: string;
  lat: number;
  lng: number;
  zone?: string | null;
};

const AVERAGE_SPEED_KMH = 32;
const ETA_TIMEOUT_MS = 1200;
const WEIGHTS = {
  DISTANCE: 0.35,
  WORKLOAD: 0.20,
  ETA: 0.45,
};

function normalizeZone(value: string | null | undefined): string {
  return String(value || "").trim().toLowerCase();
}

function haversineDistanceKm(driver: Driver, order: Order): number {
  const lat1 = Number(driver.latitude);
  const lon1 = Number(driver.longitude);
  const lat2 = Number(order.lat);
  const lon2 = Number(order.lng);

  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) {
    return 50;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
}

function routeDistanceKm(points: [number, number][]): number {
  if (points.length < 2) return 0;

  let sum = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [lat1, lng1] = points[i - 1];
    const [lat2, lng2] = points[i];
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    sum += 6371 * c;
  }

  return sum;
}

async function estimateEtaMinutes(driver: Driver, order: Order): Promise<number> {
  const directDistanceKm = haversineDistanceKm(driver, order);
  const fallbackTravelMinutes = (directDistanceKm / AVERAGE_SPEED_KMH) * 60;
  const workloadDelay = Math.max(0, Number(driver.ordersCount) || 0) * 5;
  const etaBias = Math.max(0, Number(driver.etaBiasMinutes) || 0);

  const routingPromise = getRoute([
    [driver.latitude, driver.longitude],
    [order.lat, order.lng],
  ]);

  const timeoutPromise = new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), ETA_TIMEOUT_MS);
  });

  const routed = await Promise.race([routingPromise, timeoutPromise]);
  const routedDistanceKm = Array.isArray(routed) && routed.length >= 2
    ? routeDistanceKm(routed as [number, number][])
    : directDistanceKm;

  const travelMinutes = (routedDistanceKm / AVERAGE_SPEED_KMH) * 60;
  return Math.max(1, travelMinutes + workloadDelay + etaBias);
}

export async function scoreDriver(driver: Driver, order: Order): Promise<number> {
  const distanceKm = haversineDistanceKm(driver, order);
  const workload = Math.max(0, Number(driver.ordersCount) || 0);
  const etaMinutes = await estimateEtaMinutes(driver, order);
  const sameZone = normalizeZone(order.zone) && normalizeZone(order.zone) === normalizeZone(driver.zone);
  const zonePenalty = sameZone ? -3 : 6;

  return (
    distanceKm * WEIGHTS.DISTANCE +
    workload * WEIGHTS.WORKLOAD +
    etaMinutes * WEIGHTS.ETA +
    zonePenalty
  );
}

// ---------------------------------------------------------------------------
// Smart Dispatch — assignBestDriver
// ---------------------------------------------------------------------------

/** Driver shape accepted by assignBestDriver. Extends the base Driver type. */
export type DispatchDriver = Driver & {
  /** Only "available" drivers are considered. */
  status: string;
};

/** Pickup location with optional zone. Subset of the existing Order type. */
export type DispatchOrder = {
  lat: number;
  lng: number;
  zone?: string | null;
};

/** Result returned by assignBestDriver. */
export type DispatchResult = {
  driverId: string;
  /** Composite score — lower is better. */
  score: number;
  /** Straight-line distance from driver to pickup, in km. */
  distanceKm: number;
  /** Estimated travel time to pickup, in minutes. */
  etaMinutes: number;
};

const SMART_DISPATCH_WEIGHTS = {
  DISTANCE: 0.5,
  WORKLOAD: 0.3,
  ETA: 0.2,
} as const;

const SMART_DISPATCH_SPEED_KMH = 40;

/**
 * assignBestDriver — synchronous, never throws.
 *
 * Scoring (lower = better):
 *   totalScore = distanceKm × 0.5 + activeOrders × 0.3 + etaMinutes × 0.2
 *
 * Only drivers with status === "available" are considered.
 * Returns null when no eligible driver exists.
 */
export function assignBestDriver(
  order: DispatchOrder,
  drivers: DispatchDriver[]
): DispatchResult | null {
  try {
    if (!Array.isArray(drivers) || drivers.length === 0) return null;

    const orderLat = Number(order?.lat);
    const orderLng = Number(order?.lng);
    if (!Number.isFinite(orderLat) || !Number.isFinite(orderLng)) return null;

    // Filter: available drivers with valid coordinates
    const candidates = drivers.filter((driver) => {
      if (String(driver.status ?? "").toLowerCase() !== "available") return false;
      const lat = Number(driver.latitude);
      const lng = Number(driver.longitude);
      return Number.isFinite(lat) && Number.isFinite(lng);
    });

    if (candidates.length === 0) return null;

    let bestResult: DispatchResult | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (const driver of candidates) {
      const distanceKm = haversineDistanceKm(
        driver,
        { id: "", lat: orderLat, lng: orderLng }
      );
      const activeOrders = Math.max(0, Number(driver.ordersCount) || 0);
      const etaMinutes = (distanceKm / SMART_DISPATCH_SPEED_KMH) * 60;

      const score =
        distanceKm * SMART_DISPATCH_WEIGHTS.DISTANCE +
        activeOrders * SMART_DISPATCH_WEIGHTS.WORKLOAD +
        etaMinutes * SMART_DISPATCH_WEIGHTS.ETA;

      if (score < bestScore) {
        bestScore = score;
        bestResult = {
          driverId: driver.id,
          score: Math.round(score * 1000) / 1000,
          distanceKm: Math.round(distanceKm * 100) / 100,
          etaMinutes: Math.round(etaMinutes * 10) / 10,
        };
      }
    }

    return bestResult;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Legacy batch assignment (unchanged)
// ---------------------------------------------------------------------------

export async function assignDriver(order: Order, drivers: Driver[]): Promise<Driver | null> {
  const requestedZone = normalizeZone(order.zone);
  const zoneCandidates = requestedZone
    ? drivers.filter((driver) => normalizeZone(driver.zone) === requestedZone)
    : [];
  const candidatePool = zoneCandidates.length > 0 ? zoneCandidates : drivers;

  let best: Driver | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const driver of candidatePool) {
    const score = await scoreDriver(driver, order);

    if (score < bestScore) {
      bestScore = score;
      best = driver;
    }
  }

  return best;
}
