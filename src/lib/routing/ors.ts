import { logger } from "@/lib/logger";

type LatLng = [number, number];

type CachedRoute = {
  value: LatLng[];
  durationSeconds: number;
  expiresAt: number;
  staleUntil: number;
};

const routeCache = new Map<string, CachedRoute>();
const inflightRouteRequests = new Map<string, Promise<LatLng[]>>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const STALE_CACHE_TTL_MS = 20 * 60 * 1000;
const FALLBACK_SPEED_KMH = 40;

// ENV-configurable routing settings
// ROUTING_PROVIDER=osrm|fallback  – set to "fallback" to bypass OSRM entirely
// ROUTING_TIMEOUT_MS=1500         – per-request hard timeout
// ROUTING_MAX_RETRIES=1           – retries after initial failure (total = retries + 1)
const ROUTING_PROVIDER = (process.env.ROUTING_PROVIDER ?? "osrm") as "osrm" | "fallback";
const OSRM_TIMEOUT_MS = Math.max(500, Number(process.env.ROUTING_TIMEOUT_MS) || 1500);
const OSRM_MAX_ATTEMPTS = 1 + Math.max(0, Number(process.env.ROUTING_MAX_RETRIES) || 1); // = 2 total

const ROUTING_PROVIDER_BASES = [
  "https://router.project-osrm.org",
  "https://routing.openstreetmap.de/routed-car",
];

function cacheKey(points: LatLng[]): string {
  const origin = points[0];
  const destination = points[points.length - 1];
  return `${origin[0].toFixed(5)},${origin[1].toFixed(5)}->${destination[0].toFixed(5)},${destination[1].toFixed(5)}`;
}

function fromCache(points: LatLng[], options?: { allowStale?: boolean }): CachedRoute | null {
  const key = cacheKey(points);
  const hit = routeCache.get(key);
  if (!hit) return null;
  const now = Date.now();
  const isFresh = now <= hit.expiresAt;
  if (isFresh) return hit;

  if (options?.allowStale && now <= hit.staleUntil) {
    return hit;
  }

  if (now > hit.staleUntil) {
    routeCache.delete(key);
  }

  return null;
}

function toCache(points: LatLng[], route: LatLng[], durationSeconds: number): void {
  const now = Date.now();
  routeCache.set(cacheKey(points), {
    value: route,
    durationSeconds,
    expiresAt: now + CACHE_TTL_MS,
    staleUntil: now + STALE_CACHE_TTL_MS,
  });
}

function haversineDistanceKm(from: LatLng, to: LatLng): number {
  const [lat1, lng1] = from;
  const [lat2, lng2] = to;
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return r * c;
}

function routeDistanceKm(route: LatLng[]): number {
  if (route.length < 2) return 0;
  let sum = 0;
  for (let i = 1; i < route.length; i += 1) {
    sum += haversineDistanceKm(route[i - 1], route[i]);
  }
  return sum;
}

function estimateEtaSecondsByDistance(distanceKm: number): number {
  return Math.max(60, Math.round((distanceKm / FALLBACK_SPEED_KMH) * 3600));
}

function fallbackRoute(points: LatLng[]): { route: LatLng[]; durationSeconds: number } {
  const route = points;
  const distanceKm = routeDistanceKm(route);
  return {
    route,
    durationSeconds: estimateEtaSecondsByDistance(distanceKm),
  };
}

function osrmUrl(baseUrl: string, coordinates: LatLng[]): string {
  const coords = coordinates.map(([lat, lng]) => `${lng},${lat}`).join(";");
  return `${baseUrl}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException("Routing timeout", "TimeoutError")), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

function activeRoutingProviders(): string[] {
  const fromEnv = process.env.ROUTING_PROVIDER_BASES?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  return fromEnv && fromEnv.length > 0 ? fromEnv : ROUTING_PROVIDER_BASES;
}

async function fetchJsonWithRetry(coordinates: LatLng[], cacheKeyValue: string): Promise<any | null> {
  if (ROUTING_PROVIDER === "fallback") return null;

  const providers = activeRoutingProviders();

  for (let attempt = 1; attempt <= OSRM_MAX_ATTEMPTS; attempt += 1) {
    const providerBase = providers[(attempt - 1) % providers.length];
    const url = osrmUrl(providerBase, coordinates);

    try {
      const res = await fetchWithTimeout(url, OSRM_TIMEOUT_MS);
      if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      const isLast = attempt === OSRM_MAX_ATTEMPTS;
      logger.warn(isLast ? "OSRM routing exhausted – using fallback" : "OSRM attempt failed, retrying", {
        providerBase,
        attempt,
        total: OSRM_MAX_ATTEMPTS,
        cacheKey: cacheKeyValue,
        timeoutMs: OSRM_TIMEOUT_MS,
        error: err instanceof Error ? err.message : String(err),
      });

      if (isLast) return null;
    }
  }

  return null;
}

function mapGeoJsonCoordinatesToLatLng(input: unknown): LatLng[] {
  if (!Array.isArray(input)) return [];

  return input
    .map((pair) => {
      if (!Array.isArray(pair) || pair.length < 2) return null;
      const lng = Number(pair[0]);
      const lat = Number(pair[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return [lat, lng] as LatLng;
    })
    .filter((point): point is LatLng => point !== null);
}

/**
 * safeRoute – named wrapper that guarantees no exceptions reach callers.
 * Returns {route, durationSeconds, source} matching OSRM response shape.
 * source: 'osrm' | 'stale' | 'fallback'
 */
export async function safeRoute(
  origin: LatLng,
  destination: LatLng
): Promise<{ route: LatLng[]; durationSeconds: number; source: "osrm" | "stale" | "fallback" }> {
  // Immediate fallback when ROUTING_PROVIDER=fallback
  if (ROUTING_PROVIDER === "fallback") {
    const fb = fallbackRoute([origin, destination]);
    return { ...fb, source: "fallback" };
  }

  const points: LatLng[] = [origin, destination];
  const key = cacheKey(points);

  const fresh = fromCache(points);
  if (fresh) return { route: fresh.value, durationSeconds: fresh.durationSeconds, source: "osrm" };

  try {
    const route = await getRoute(points);
    const cached = fromCache(points);
    return {
      route,
      durationSeconds: cached?.durationSeconds ?? estimateEtaSecondsByDistance(routeDistanceKm(route)),
      source: routeCache.has(key) ? "osrm" : "stale",
    };
  } catch {
    const stale = fromCache(points, { allowStale: true });
    if (stale) return { route: stale.value, durationSeconds: stale.durationSeconds, source: "stale" };
    const fb = fallbackRoute(points);
    return { ...fb, source: "fallback" };
  }
}

export async function getRoute(coordinates: LatLng[]): Promise<LatLng[]> {
  try {
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      throw new Error("At least 2 coordinates are required");
    }

    const cached = fromCache(coordinates);
    if (cached) {
      return cached.value;
    }

    const key = cacheKey(coordinates);
    const existingInflight = inflightRouteRequests.get(key);
    if (existingInflight) {
      return existingInflight;
    }

    const requestPromise = (async () => {
      const data = (await fetchJsonWithRetry(coordinates, key)) as {
        routes?: Array<{ geometry?: { coordinates?: unknown }; duration?: unknown }>;
        error?: unknown;
      } | null;

      if (!data || !Array.isArray(data.routes) || data.routes.length === 0) {
        const stale = fromCache(coordinates, { allowStale: true });
        if (stale) {
          logger.info("Using stale cached route after routing failure", { cacheKey: key });
          return stale.value;
        }

        const fallback = fallbackRoute(coordinates);
        toCache(coordinates, fallback.route, fallback.durationSeconds);
        return fallback.route;
      }

      const route = mapGeoJsonCoordinatesToLatLng(data.routes[0]?.geometry?.coordinates);
      if (route.length === 0) {
        const stale = fromCache(coordinates, { allowStale: true });
        if (stale) {
          logger.info("Using stale cached route after invalid OSRM geometry", { cacheKey: key });
          return stale.value;
        }

        const fallback = fallbackRoute(coordinates);
        toCache(coordinates, fallback.route, fallback.durationSeconds);
        return fallback.route;
      }

      const apiDuration = Number(data.routes[0]?.duration);
      const durationSeconds = Number.isFinite(apiDuration)
        ? Math.max(60, Math.round(apiDuration))
        : estimateEtaSecondsByDistance(routeDistanceKm(route));

      toCache(coordinates, route, durationSeconds);
      return route;
    })();

    inflightRouteRequests.set(key, requestPromise);
    try {
      return await requestPromise;
    } finally {
      inflightRouteRequests.delete(key);
    }
  } catch (err) {
    logger.error("ROUTE ERROR", {
      error: err instanceof Error ? err.message : String(err),
      points: Array.isArray(coordinates) ? coordinates.length : 0,
    });

    const cached = fromCache(coordinates, { allowStale: true });
    if (cached) {
      return cached.value;
    }

    if (Array.isArray(coordinates) && coordinates.length >= 2) {
      return fallbackRoute(coordinates).route;
    }

    return Array.isArray(coordinates) ? coordinates : [];
  }
}
