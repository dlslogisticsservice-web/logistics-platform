'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { connectSocket, onSocketStatus } from '@/lib/socket/client';
import { subscribeWorkflowSync } from '@/lib/runtime-sync';
import markerStyles from './tracking-markers.module.css';
import { createDriverIcon, createOrderIcon, headingBetween } from './markerIcons';
import { useTranslation } from '@/components/I18nContext';

interface TrackingOrder {
  id: string;
  trackingId: string;
  status: string;
  customerName: string;
  deliveryAddress: string;
  lat: number | null;
  lng: number | null;
  pickupLat?: number | null;
  pickupLng?: number | null;
  driverLat?: number | null;
  driverLng?: number | null;
}

interface TrackingDriver {
  id: string;
  name: string;
  phone: string;
  status: string;
  vehicleType?: string | null;
  location: {
    lat: number;
    lng: number;
    createdAt?: string;
  } | null;
  orders: TrackingOrder[];
}

type LocatedOrder = TrackingOrder & {
  _lat: number;
  _lng: number;
};

type SequencedOrder = LocatedOrder & {
  stopNumber: number;
  displayLat: number;
  displayLng: number;
};

type InvalidOrderWarning = {
  id: string;
  trackingId: string;
  customerName: string;
  reasonKey: 'missing' | 'invalid';
};

type DriverRouteSummary = {
  driverId: string;
  etaMinutes: number;
  distanceKm: number;
  optimizationGain: number;
  orderedOrders: SequencedOrder[];
  invalidOrders: InvalidOrderWarning[];
  mode: 'trip' | 'route' | 'fallback';
};

type RouteCacheEntry = {
  key: string;
  route: [number, number][];
  etaMinutes: number;
  distanceKm: number;
  stopOrderIds: string[];
  optimizationGain: number;
  mode: 'trip' | 'route' | 'fallback';
};

type DriverLocationSocketPayload = {
  driverId?: string;
  location?: {
    lat?: number | string;
    lng?: number | string;
  };
  lat?: number | string;
  lng?: number | string;
  timestamp?: string | number;
  meta?: {
    protocolVersion?: string;
    source?: string;
    transport?: string;
  };
};

type RoutingSource = 'osrm' | 'cache' | 'fallback';

type RouteFetchResult = {
  route: [number, number][];
  durationSeconds: number;
  source: RoutingSource;
};

type TripFetchResult = {
  route: [number, number][];
  durationSeconds: number;
  orderedOrders: LocatedOrder[];
  source: RoutingSource;
};

type CachedOsrmRoute = {
  route: [number, number][];
  durationSeconds: number;
  expiresAt: number;
};

// 1 retry after initial attempt = 2 total. Mirrors ROUTING_MAX_RETRIES=1 in ors.ts.
const OSRM_TIMEOUT_MS = 1500;
const OSRM_MAX_ATTEMPTS = 2;
const OSRM_CACHE_TTL_MS = 5 * 60 * 1000;
const osrmRouteCache = new Map<string, CachedOsrmRoute>();

const ROUTING_PROXY = '/api/route-planner';

// Throttled warn – each unique key logs at most once per 30 s to prevent log spam.
const _routingWarnedAt = new Map<string, number>();
function routingWarn(key: string, message: string, detail?: unknown): void {
  const last = _routingWarnedAt.get(key) ?? 0;
  if (Date.now() - last >= 30_000) {
    console.warn(`[routing] ${message}`, detail ?? '');
    _routingWarnedAt.set(key, Date.now());
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return isFiniteNumber(lat) && isFiniteNumber(lng);
}

function normalizeRealtimeTimestamp(value: string | number | undefined): string {
  const parsed = new Date(value ?? Date.now());
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return new Date().toISOString();
}

function getStatusTone(status: string): string {
  switch (status) {
    case 'DELIVERED':
      return 'text-green-700 bg-green-100 dark:text-green-400 dark:bg-green-950/40';
    case 'IN_TRANSIT':
    case 'PICKED_UP':
    case 'OUT_FOR_DELIVERY':
      return 'text-teal-700 bg-teal-100 dark:text-teal-400 dark:bg-teal-950/40';
    default:
      return 'text-indigo-700 bg-indigo-100 dark:text-indigo-400 dark:bg-indigo-950/40';
  }
}

function getLocalizedTrackingStatus(status: string, t: (key: string) => string): string {
  const normalized = String(status || '').toUpperCase();
  const key = `tracking.status.${normalized}`;
  const translated = t(key);
  return translated === key ? status : translated;
}

function getLocalizedRouteMode(mode: 'trip' | 'route' | 'fallback', t: (key: string) => string): string {
  if (mode === 'trip') return t('tracking.routeMode.trip');
  if (mode === 'route') return t('tracking.routeMode.route');
  return t('tracking.routeMode.fallback');
}

function getRouteModeTooltip(mode: 'trip' | 'route' | 'fallback'): string {
  if (mode === 'trip') return 'OSRM Trip API — AI-optimised stop sequence: visits each delivery in the shortest total distance order';
  if (mode === 'route') return 'OSRM Route API — point-to-point road routing along the pre-set stop sequence';
  return 'Straight-line estimate — live routing unavailable; actual travel time may differ';
}

function isCompletedStatus(status: string): boolean {
  return status === 'DELIVERED';
}

function getDriverLegendDotClass(key: 'available' | 'busy' | 'offline'): string {
  switch (key) {
    case 'available':
      return 'bg-[#22c55e]';
    case 'busy':
      return 'bg-[#3b82f6]';
    default:
      return 'bg-[#9ca3af]';
  }
}

function getStopLegendDotClass(key: 'deliveryStops' | 'inTransit' | 'delivered'): string {
  switch (key) {
    case 'inTransit':
      return 'bg-[#0f766e]';
    case 'delivered':
      return 'bg-[#94a3b8]';
    default:
      return 'bg-[#2563eb]';
  }
}

function getOrderCoordinateReason(order: TrackingOrder): 'missing' | 'invalid' {
  const lat = order.lat ?? order.pickupLat ?? order.driverLat;
  const lng = order.lng ?? order.pickupLng ?? order.driverLng;

  if (!isFiniteNumber(lat) || !isFiniteNumber(lng)) {
    return 'missing';
  }

  return 'invalid';
}

function buildDisplayCoordinates(orders: LocatedOrder[]): Array<{ displayLat: number; displayLng: number }> {
  if (!Array.isArray(orders) || orders.length === 0) return [];
  const groups = new Map<string, LocatedOrder[]>();

  for (const order of orders) {
    const key = `${order._lat.toFixed(4)},${order._lng.toFixed(4)}`;
    const existing = groups.get(key) ?? [];
    existing.push(order);
    groups.set(key, existing);
  }

  const byId = new Map<string, { displayLat: number; displayLng: number }>();

  for (const group of groups.values()) {
    if (group.length === 1) {
      const [single] = group;
      byId.set(single.id, { displayLat: single._lat, displayLng: single._lng });
      continue;
    }

    const radius = 0.00018;
    group.forEach((order, index) => {
      const angle = (Math.PI * 2 * index) / group.length;
      byId.set(order.id, {
        displayLat: order._lat + Math.sin(angle) * radius,
        displayLng: order._lng + Math.cos(angle) * radius,
      });
    });
  }

  return orders.map((order) => byId.get(order.id) ?? { displayLat: order._lat, displayLng: order._lng });
}

function haversineKm(from: [number, number], to: [number, number]): number {
  const [lat1, lng1] = from;
  const [lat2, lng2] = to;
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function routeDistanceKm(route: [number, number][]): number {
  if (route.length < 2) return 0;
  let sum = 0;
  for (let i = 1; i < route.length; i++) {
    sum += haversineKm(route[i - 1], route[i]);
  }
  return sum;
}

function calculateStopSequenceDistance(driverPos: [number, number], orders: LocatedOrder[]): number {
  let totalDist = 0;
  if (!Array.isArray(orders) || orders.length === 0) return 0;
  let currentPos = driverPos;

  for (const order of orders) {
    totalDist += haversineKm(currentPos, [order._lat, order._lng]);
    currentPos = [order._lat, order._lng];
  }

  return totalDist;
}

function osrmPointKey([lat, lng]: [number, number]): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

function osrmOriginDestinationKey(points: [number, number][]): string {
  const origin = points[0];
  const destination = points[points.length - 1];
  return `${osrmPointKey(origin)}->${osrmPointKey(destination)}`;
}

function getCachedOsrmRoute(key: string): CachedOsrmRoute | null {
  const cached = osrmRouteCache.get(key);
  if (!cached) return null;
  if (Date.now() > cached.expiresAt) {
    osrmRouteCache.delete(key);
    return null;
  }
  return cached;
}

function setCachedOsrmRoute(key: string, value: Omit<CachedOsrmRoute, 'expiresAt'>): void {
  osrmRouteCache.set(key, {
    ...value,
    expiresAt: Date.now() + OSRM_CACHE_TTL_MS,
  });
}

async function fetchRouteViaProxy(points: [number, number][], mode: 'route' | 'trip' = 'route'): Promise<RouteFetchResult | null> {
  if (points.length < 2) return null;
  const key = osrmOriginDestinationKey(points);
  const cached = getCachedOsrmRoute(key);
  if (cached) return { route: cached.route, durationSeconds: cached.durationSeconds, source: 'cache' };
  try {
    const pointsParam = points.map(([lat, lng]) => `${lat},${lng}`).join(';');
    const url = `${ROUTING_PROXY}?points=${encodeURIComponent(pointsParam)}&mode=${mode}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Proxy ${res.status}`);
    const data = await res.json();
    const path: [number, number][] = data?.path;
    if (!Array.isArray(path) || path.length < 2) return { route: points, durationSeconds: Math.max(60, Math.round((routeDistanceKm(points) / 40) * 3600)), source: 'fallback' };
    const durationSeconds = Math.max(60, Math.round((routeDistanceKm(path) / 40) * 3600));
    setCachedOsrmRoute(key, { route: path, durationSeconds });
    return { route: path, durationSeconds, source: data.source === 'osrm' ? 'osrm' : 'fallback' };
  } catch {
    const stale = getCachedOsrmRoute(key);
    if (stale) return { route: stale.route, durationSeconds: stale.durationSeconds, source: 'cache' };
    return { route: points, durationSeconds: Math.max(60, Math.round((routeDistanceKm(points) / 40) * 3600)), source: 'fallback' };
  }
}

async function fetchOSRMRoute(points: [number, number][]): Promise<RouteFetchResult | null> {
  return fetchRouteViaProxy(points, 'route');
}

async function fetchOSRMTrip(driverPos: [number, number], orders: LocatedOrder[]): Promise<TripFetchResult | null> {
  const points: [number, number][] = [driverPos, ...orders.map((o) => [o._lat, o._lng] as [number, number])];
  const result = await fetchRouteViaProxy(points, 'trip');
  if (!result) return null;
  return { route: result.route, durationSeconds: result.durationSeconds, orderedOrders: orders, source: result.source === 'osrm' ? 'osrm' : 'fallback' };
}

function fallbackOptimizeOrderSequence(driverPos: [number, number], orders: LocatedOrder[]): LocatedOrder[] {
  if (orders.length <= 1) return orders;

  const optimized: LocatedOrder[] = [];
  const remaining = new Set(orders.map((_, index) => index));
  let currentPos = driverPos;

  while (remaining.size > 0) {
    let nearestIdx = -1;
    let nearestDist = Infinity;

    for (const idx of remaining) {
      const dist = haversineKm(currentPos, [orders[idx]._lat, orders[idx]._lng]);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = idx;
      }
    }

    if (nearestIdx !== -1) {
      optimized.push(orders[nearestIdx]);
      currentPos = [orders[nearestIdx]._lat, orders[nearestIdx]._lng];
      remaining.delete(nearestIdx);
    }
  }

  return optimized;
}

export default function TrackingPage() {
  const { t, language } = useTranslation();
  const isArabic = language === 'ar';
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const driverMarkersRef = useRef<Record<string, any>>({});
  const orderMarkersRef = useRef<Record<string, any[]>>({});
  const orderMarkerIndexRef = useRef<Record<string, any>>({});
  const polylinesRef = useRef<Record<string, any>>({});
  const routeAnimationFrameByDriverRef = useRef<Record<string, number | null>>({});
  const routeCacheRef = useRef<Record<string, RouteCacheEntry>>({});
  const locationQueueRef = useRef<Map<string, { lat: number; lng: number; timestamp: string }>>(new Map());
  const animationFrameByDriverRef = useRef<Record<string, number | null>>({});
  const headingByDriverRef = useRef<Record<string, number>>({});
  const lastStateSyncAtRef = useRef(0);
  const trackingAuthBlockedRef = useRef(false);

  const [drivers, setDrivers] = useState<TrackingDriver[]>([]);
  const [routeSummaries, setRouteSummaries] = useState<Record<string, DriverRouteSummary>>({});
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [mapDataInvalid, setMapDataInvalid] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [expandedDrivers, setExpandedDrivers] = useState<Record<string, boolean>>({});
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);

  const setDriverExpanded = useCallback((driverId: string, nextExpanded: boolean) => {
    setExpandedDrivers((prev) => ({ ...prev, [driverId]: nextExpanded }));
  }, []);

  const isDriverExpanded = useCallback(
    (driverId: string) => expandedDrivers[driverId] !== false,
    [expandedDrivers]
  );

  const buildPartialRoute = useCallback((route: [number, number][], progress: number): [number, number][] => {
    if (route.length <= 2) return route;
    const clamped = Math.max(0, Math.min(1, progress));
    const maxSegment = route.length - 1;
    const scaled = clamped * maxSegment;
    const segmentIndex = Math.floor(scaled);
    const segmentProgress = scaled - segmentIndex;

    const partial = route.slice(0, Math.max(1, segmentIndex + 1));
    if (segmentIndex < maxSegment) {
      const [fromLat, fromLng] = route[segmentIndex];
      const [toLat, toLng] = route[segmentIndex + 1];
      partial.push([
        fromLat + (toLat - fromLat) * segmentProgress,
        fromLng + (toLng - fromLng) * segmentProgress,
      ]);
    }

    return partial;
  }, []);

  const animateRoutePolyline = useCallback(
    (
      L: any,
      driverId: string,
      map: any,
      routePath: [number, number][],
      emphasized: boolean
    ) => {
      if (routePath.length < 2) return;

      const polylines = polylinesRef.current;
      const previousFrame = routeAnimationFrameByDriverRef.current[driverId];
      if (previousFrame) {
        cancelAnimationFrame(previousFrame);
      }

      const targetOpacity = emphasized ? 1 : 0.92;
      const targetWeight = emphasized ? 5 : 4;

      if (!polylines[driverId]) {
        polylines[driverId] = L.polyline([routePath[0]], {
          color: '#2563eb',
          weight: targetWeight,
          dashArray: '8 4',
          opacity: 0,
          className: 'tracking-route-line',
        }).addTo(map);
      }

      const polyline = polylines[driverId];
      polyline.setStyle({ weight: targetWeight, opacity: 0, className: 'tracking-route-line' });

      const duration = 260;
      const start = performance.now();

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        polyline.setLatLngs(buildPartialRoute(routePath, eased));
        polyline.setStyle({ opacity: targetOpacity * eased });

        if (t < 1) {
          routeAnimationFrameByDriverRef.current[driverId] = requestAnimationFrame(tick);
        } else {
          routeAnimationFrameByDriverRef.current[driverId] = null;
          polyline.setLatLngs(routePath);
          polyline.setStyle({ opacity: targetOpacity });
        }
      };

      routeAnimationFrameByDriverRef.current[driverId] = requestAnimationFrame(tick);
    },
    [buildPartialRoute]
  );

  const animateMarkerTo = useCallback((driverId: string, target: [number, number]) => {
    const marker = driverMarkersRef.current[driverId];
    if (!marker) return;

    const start = marker.getLatLng();
    const startLat = Number(start?.lat || target[0]);
    const startLng = Number(start?.lng || target[1]);
    const targetLat = target[0];
    const targetLng = target[1];
    const durationMs = 900;
    const startTime = performance.now();
    const heading = headingBetween([startLat, startLng], [targetLat, targetLng]);
    headingByDriverRef.current[driverId] = heading;

    const markerElement = marker.getElement();
    if (markerElement) {
      const iconRoot = markerElement.querySelector('.driver-marker') as HTMLElement | null;
      if (iconRoot) {
        iconRoot.style.setProperty('--rotation-deg', `${heading}deg`);
      }
    }

    const prevFrame = animationFrameByDriverRef.current[driverId];
    if (prevFrame) {
      cancelAnimationFrame(prevFrame);
    }

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const nextLat = startLat + (targetLat - startLat) * eased;
      const nextLng = startLng + (targetLng - startLng) * eased;
      marker.setLatLng([nextLat, nextLng]);

      if (t < 1) {
        animationFrameByDriverRef.current[driverId] = requestAnimationFrame(tick);
      } else {
        animationFrameByDriverRef.current[driverId] = null;
      }
    };

    animationFrameByDriverRef.current[driverId] = requestAnimationFrame(tick);
  }, []);

  const fetchTrackingData = useCallback(async () => {
    if (trackingAuthBlockedRef.current) {
      return;
    }

    try {
      const res = await fetch('/api/tracking', { cache: 'no-store', credentials: 'same-origin' });
      if (res.status === 401 || res.status === 403) {
        trackingAuthBlockedRef.current = true;
        setError('Tracking access requires a valid session.');
        setMapDataInvalid(true);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const incomingDrivers = Array.isArray(data?.drivers) ? data.drivers : [];
      const normalizedDrivers: TrackingDriver[] = incomingDrivers.map((driver: any) => ({
        id: String(driver?.id ?? ''),
        name: String(driver?.name ?? 'Unknown Driver'),
        phone: String(driver?.phone ?? '-'),
        status: String(driver?.status ?? 'OFFLINE'),
        vehicleType: driver?.vehicleType ? String(driver.vehicleType) : null,
        location:
          driver?.location && isValidLatLng(driver.location.lat, driver.location.lng)
            ? {
                lat: driver.location.lat,
                lng: driver.location.lng,
                createdAt: driver.location.createdAt,
              }
            : null,
        orders: Array.isArray(driver?.orders) ? driver.orders : [],
      }));

      setMapDataInvalid(!Array.isArray(data?.drivers));
      setDrivers(normalizedDrivers);
      setLastUpdate(new Date());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setMapDataInvalid(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTrackingData();
  }, [fetchTrackingData]);

  useEffect(() => {
    return subscribeWorkflowSync(() => {
      if (trackingAuthBlockedRef.current) {
        return;
      }
      void fetchTrackingData();
    });
  }, [fetchTrackingData]);

  useEffect(() => {
    const socket = connectSocket();

    const removeStatusListener = onSocketStatus((status, details) => {
      if (status === 'connected') {
        setSocketConnected(true);
        setError(null);
        return;
      }

      if (status === 'connecting') {
        return;
      }

      setSocketConnected(false);
      // Polling fallback keeps the page usable when the socket is unavailable,
      // so do not surface transient socket transport errors as blocking UI errors.
    });

    const onDriverUpdate = (payload: DriverLocationSocketPayload) => {
      const driverId = String(payload?.driverId || '');
      const lat = Number(payload?.location?.lat ?? payload?.lat);
      const lng = Number(payload?.location?.lng ?? payload?.lng);

      if (!driverId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        return;
      }

      const timestamp = normalizeRealtimeTimestamp(payload?.timestamp);
      locationQueueRef.current.set(driverId, { lat, lng, timestamp });
      animateMarkerTo(driverId, [lat, lng]);
    };

    socket.on('driver:update', onDriverUpdate);
    // Keep backward compatibility while older server instances are still running.
    socket.on('driver:location:update', onDriverUpdate);

    const flushInterval = setInterval(() => {
      if (locationQueueRef.current.size === 0) return;

      const queued = new Map(locationQueueRef.current);
      locationQueueRef.current.clear();

      // Keep heavy route recomputation stable by syncing React state every few seconds,
      // while marker animation still happens in real-time from socket events.
      if (Date.now() - lastStateSyncAtRef.current >= 5000) {
        lastStateSyncAtRef.current = Date.now();

        setDrivers((prev) =>
          prev.map((driver) => {
            const next = queued.get(driver.id);
            if (!next) return driver;
            return {
              ...driver,
              location: {
                lat: next.lat,
                lng: next.lng,
                createdAt: next.timestamp,
              },
            };
          })
        );
      }

      setLastUpdate(new Date());
    }, 1200);

    return () => {
      clearInterval(flushInterval);
      removeStatusListener();
      socket.off('driver:update', onDriverUpdate);
      socket.off('driver:location:update', onDriverUpdate);
    };
  }, [animateMarkerTo]);

  useEffect(() => {
    if (socketConnected || trackingAuthBlockedRef.current) {
      return;
    }

    const interval = setInterval(() => {
      if (trackingAuthBlockedRef.current) {
        clearInterval(interval);
        return;
      }
      void fetchTrackingData();
    }, 5000);

    return () => clearInterval(interval);
  }, [socketConnected, fetchTrackingData]);

  useEffect(() => {
    // Seed auto-tick disabled — uncomment to re-enable dev seeding
    // if (process.env.NODE_ENV === 'production') return;
    // const interval = setInterval(() => fetch('/api/dev/seed-locations').catch(() => {}), 5000);
    // return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selectedOrderId) return;

    const orderStillExists = drivers.some((driver) =>
      driver.orders.some((order) => order.id === selectedOrderId)
    );

    if (!orderStillExists) {
      setSelectedOrderId(null);
    }
  }, [drivers, selectedOrderId]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    let cancelled = false;

    import('leaflet').then((L) => {
      if (cancelled || mapRef.current || !mapContainerRef.current) return;

      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      const map = L.map(mapContainerRef.current, {
        center: [30.0444, 31.2357],
        zoom: 11,
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
      }).addTo(map);

      mapRef.current = map;
    });

    return () => {
      cancelled = true;
      Object.values(animationFrameByDriverRef.current).forEach((frame) => {
        if (frame) cancelAnimationFrame(frame);
      });
      Object.values(routeAnimationFrameByDriverRef.current).forEach((frame) => {
        if (frame) cancelAnimationFrame(frame);
      });
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;

    import('leaflet').then((L) => {
      const syncMap = async () => {
        const map = mapRef.current;
        const driverMarkers = driverMarkersRef.current;
        const orderMarkers = orderMarkersRef.current;
        const orderMarkerIndex = orderMarkerIndexRef.current;
        const polylines = polylinesRef.current;
        const routeCache = routeCacheRef.current;
        const activeDriverIds = new Set<string>();
        const activeOrderIds = new Set<string>();
        const nextSummaries: Record<string, DriverRouteSummary> = {};

        console.log('[tracking] syncMap start', {
          driversCount: Array.isArray(drivers) ? drivers.length : -1,
          selectedOrderId,
        });

        const safeDrivers = Array.isArray(drivers) ? drivers : [];

        for (const driver of safeDrivers.filter((candidate) => candidate?.location)) {
          if (!driver.location || !isValidLatLng(driver.location.lat, driver.location.lng)) {
            continue;
          }

          const driverLatLng: [number, number] = [driver.location.lat, driver.location.lng];
          const driverIcon = createDriverIcon(
            L,
            {
              name: driver.name,
              status: driver.status,
              vehicleType: driver.vehicleType,
            },
            { headingDeg: headingByDriverRef.current[driver.id] ?? 0 }
          );

          if (driverMarkers[driver.id]) {
            driverMarkers[driver.id].setLatLng(driverLatLng);
            driverMarkers[driver.id].setIcon(driverIcon);
          } else {
            driverMarkers[driver.id] = L.marker(driverLatLng, { icon: driverIcon }).addTo(map);
          }

          activeDriverIds.add(driver.id);

          const safeOrders = Array.isArray(driver.orders) ? driver.orders : [];
          const invalidOrders: InvalidOrderWarning[] = safeOrders
            .filter((order) => {
              const lat = order.lat ?? order.pickupLat ?? order.driverLat;
              const lng = order.lng ?? order.pickupLng ?? order.driverLng;
              return !isValidLatLng(lat, lng);
            })
            .map((order) => ({
              id: order.id,
              trackingId: order.trackingId,
              customerName: order.customerName,
              reasonKey: getOrderCoordinateReason(order),
            }));

          const ordersWithCoords = safeOrders
            .map((order) => ({
              ...order,
              _lat: order.lat ?? order.pickupLat ?? order.driverLat ?? null,
              _lng: order.lng ?? order.pickupLng ?? order.driverLng ?? null,
            }))
            .filter(
              (order): order is LocatedOrder =>
                isValidLatLng(order._lat, order._lng)
            );

          if (safeOrders.length > 0 && ordersWithCoords.length === 0) {
            console.warn('[tracking] orders present but no valid coordinates', {
              driverId: driver.id,
              ordersCount: safeOrders.length,
            });
          }

          const cacheKey = [
            `${driver.id}:${driverLatLng[0].toFixed(5)},${driverLatLng[1].toFixed(5)}`,
            ...ordersWithCoords.map(
              (order) => `${order.id}:${order._lat.toFixed(5)},${order._lng.toFixed(5)}`
            ),
          ].join('|');

          let orderedOrders = ordersWithCoords;
          let routePath: [number, number][] = [
            driverLatLng,
            ...ordersWithCoords.map((order) => [order._lat, order._lng] as [number, number]),
          ];
          let etaMinutes = 0;
          let distanceKm = routeDistanceKm(routePath);
          let optimizationGain = 0;
          let mode: 'trip' | 'route' | 'fallback' = 'fallback';

          const cached = routeCache[driver.id];
          if (cached && cached.key === cacheKey) {
            const ordersById = new Map(ordersWithCoords.map((order) => [order.id, order]));
            const rebuiltOrders = cached.stopOrderIds
              .map((orderId) => ordersById.get(orderId))
              .filter((order): order is LocatedOrder => Boolean(order));

            if (rebuiltOrders.length === ordersWithCoords.length) {
              orderedOrders = rebuiltOrders;
            }

            routePath = cached.route;
            etaMinutes = cached.etaMinutes;
            distanceKm = cached.distanceKm;
            optimizationGain = cached.optimizationGain;
            mode = cached.mode;
          } else if (ordersWithCoords.length > 0) {
            const originalDistance = calculateStopSequenceDistance(driverLatLng, ordersWithCoords);

            if (ordersWithCoords.length > 1) {
              const tripResult = await fetchOSRMTrip(driverLatLng, ordersWithCoords);
              if (tripResult) {
                orderedOrders = tripResult.orderedOrders;
                routePath = tripResult.route;
                etaMinutes = Math.max(1, Math.round(tripResult.durationSeconds / 60));
                distanceKm = routeDistanceKm(tripResult.route);
                mode = tripResult.source === 'osrm' ? 'trip' : 'fallback';
              } else {
                orderedOrders = fallbackOptimizeOrderSequence(driverLatLng, ordersWithCoords);
              }
            }

            if (mode !== 'trip') {
              const orderedPoints: [number, number][] = [
                driverLatLng,
                ...(Array.isArray(orderedOrders) ? orderedOrders.map((order) => [order._lat, order._lng] as [number, number]) : []),
              ];

              const routeResult = await fetchOSRMRoute(orderedPoints);
              if (routeResult) {
                routePath = routeResult.route;
                etaMinutes = Math.max(1, Math.round(routeResult.durationSeconds / 60));
                distanceKm = routeDistanceKm(routeResult.route);
                mode = routeResult.source === 'fallback' ? 'fallback' : 'route';
              } else {
                routePath = orderedPoints;
                distanceKm = routeDistanceKm(orderedPoints);
                etaMinutes = Math.max(1, Math.round((distanceKm / 40) * 60));
                mode = 'fallback';
              }
            }

            const optimizedDistance = calculateStopSequenceDistance(driverLatLng, orderedOrders);
            optimizationGain =
              originalDistance > 0
                ? Math.max(0, Math.round(((originalDistance - optimizedDistance) / originalDistance) * 100))
                : 0;

            routeCache[driver.id] = {
              key: cacheKey,
              route: routePath,
              etaMinutes,
              distanceKm,
              stopOrderIds: Array.isArray(orderedOrders) ? orderedOrders.map((order) => order.id) : [],
              optimizationGain,
              mode,
            };
          }

          const displayCoordinates = buildDisplayCoordinates(orderedOrders);
          const sequencedOrders: SequencedOrder[] = orderedOrders.map((order, index) => ({
            ...order,
            stopNumber: index + 1,
            displayLat: displayCoordinates[index]?.displayLat ?? order._lat,
            displayLng: displayCoordinates[index]?.displayLng ?? order._lng,
          }));

          sequencedOrders.forEach((order) => activeOrderIds.add(order.id));

          nextSummaries[driver.id] = {
            driverId: driver.id,
            etaMinutes,
            distanceKm,
            optimizationGain,
            orderedOrders: sequencedOrders,
            invalidOrders,
            mode,
          };

          const sequenceMarkup =
            sequencedOrders.length > 0
              ? sequencedOrders
                  .slice(0, 4)
                  .map((order) => `${order.stopNumber}. ${order.customerName}`)
                  .join('<br/>')
              : t('tracking.noActiveStops');

          let driverPopup = `
            <strong>${driver.name}</strong><br/>
            📞 ${driver.phone}<br/>
            ${t('tracking.popup.status')}: <b>${getLocalizedTrackingStatus(driver.status, t)}</b><br/>
            ${t('tracking.popup.orders')}: <b>${sequencedOrders.length}</b><br/>
            ${t('tracking.popup.distance')}: <b>${distanceKm.toFixed(1)} ${t('tracking.unit.km')}</b><br/>
            ${t('tracking.popup.eta')}: <b>${etaMinutes || '-'} ${t('tracking.unit.min')}</b><br/>
            ${t('tracking.popup.routeMode')}: <b>${getLocalizedRouteMode(mode, t)}</b><br/>
            <div style="margin-top:8px;line-height:1.4;">
              <strong>${t('tracking.popup.sequence')}</strong><br/>
              ${sequenceMarkup}
            </div>
          `;

          if (optimizationGain > 0) {
            driverPopup += `<br/><span style="font-size:11px;color:#16a34a;font-weight:700;">${t('tracking.popup.tripOptimized')}: ${optimizationGain}%</span>`;
          }

          driverMarkers[driver.id].bindPopup(driverPopup);

          if (routePath.length >= 2) {
            animateRoutePolyline(L, driver.id, map, routePath, Boolean(selectedOrderId));
          } else if (polylines[driver.id]) {
            polylines[driver.id].remove();
            delete polylines[driver.id];
          }

          if (orderMarkers[driver.id]) {
            orderMarkers[driver.id].forEach((marker) => marker.remove());
          }
          orderMarkers[driver.id] = [];

          for (const order of sequencedOrders) {
            const marker = L.marker([order.displayLat, order.displayLng], {
              icon: createOrderIcon(L, {
                stopNumber: order.stopNumber,
                status: order.status,
                isSelected: selectedOrderId === order.id,
                isDimmed: isCompletedStatus(order.status) && selectedOrderId !== order.id,
              }),
            })
              .bindPopup(`
                <strong>${t('tracking.popup.stop')} ${order.stopNumber}</strong><br/>
                ${order.customerName}<br/>
                📦 ${order.trackingId}<br/>
                ${t('tracking.popup.status')}: <b>${getLocalizedTrackingStatus(order.status, t)}</b><br/>
                ${t('tracking.popup.sequence')}: <b>${order.stopNumber} / ${sequencedOrders.length}</b><br/>
                ${order.displayLat !== order._lat || order.displayLng !== order._lng ? `${t('tracking.popup.groupedOffset')}<br/>` : ''}
                📍 ${order.deliveryAddress}
              `)
              .on('click', () => {
                setSelectedOrderId(order.id);
              })
              .addTo(map);

            orderMarkers[driver.id].push(marker);
            orderMarkerIndex[order.id] = marker;
          }
        }

        Object.keys(driverMarkers).forEach((driverId) => {
          if (!activeDriverIds.has(driverId)) {
            driverMarkers[driverId].remove();
            delete driverMarkers[driverId];
            if (polylines[driverId]) {
              polylines[driverId].remove();
              delete polylines[driverId];
            }
            const activeRouteFrame = routeAnimationFrameByDriverRef.current[driverId];
            if (activeRouteFrame) {
              cancelAnimationFrame(activeRouteFrame);
              routeAnimationFrameByDriverRef.current[driverId] = null;
            }
            if (orderMarkers[driverId]) {
              orderMarkers[driverId].forEach((marker) => marker.remove());
              delete orderMarkers[driverId];
            }
          }
        });

        Object.keys(orderMarkerIndex).forEach((orderId) => {
          if (!activeOrderIds.has(orderId)) {
            delete orderMarkerIndex[orderId];
          }
        });

        setRouteSummaries(nextSummaries);
      };

      void syncMap();
    });
  }, [drivers, selectedOrderId, t, animateRoutePolyline]);

  const focusOrder = (driverId: string, orderId: string, lat: number, lng: number) => {
    setSelectedOrderId(orderId);

    const map = mapRef.current;
    if (map) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 13), {
        animate: true,
        duration: 0.6,
      });
    }

    const marker = orderMarkerIndexRef.current[orderId];
    if (marker) {
      marker.openPopup();
    } else if (driverMarkersRef.current[driverId]) {
      driverMarkersRef.current[driverId].openPopup();
    }
  };

  const driverLegend = [
    { key: 'available' as const, label: t('tracking.legend.available') },
    { key: 'busy' as const, label: t('tracking.legend.busy') },
    { key: 'offline' as const, label: t('tracking.legend.offline') },
  ];

  const orderLegend = [
    { key: 'deliveryStops' as const, label: t('tracking.legend.deliveryStops') },
    { key: 'inTransit' as const, label: t('tracking.legend.inTransit') },
    { key: 'delivered' as const, label: t('tracking.legend.delivered') },
  ];

  return (
    <div className={`${markerStyles.scope} ds-page flex flex-col h-[calc(100vh-4rem)] gap-0`}>
      <div className="flex flex-wrap items-center justify-between px-5 py-3 border-b shrink-0 gap-3 transition-all duration-200" style={{background:'var(--card)',borderColor:'var(--border)'}}>
        <div className={isArabic ? 'text-right' : 'text-left'}>
          <h1 className="text-lg font-black text-white">{t('tracking.liveDriverTracking')}</h1>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            {loading
              ? t('tracking.connecting')
              : `${drivers.length} ${t('tracking.driversCountSuffix')} · ${socketConnected ? t('tracking.liveSocketUpdates') : t('tracking.pollingFallback')}`}
            {lastUpdate && (
              <span className={`text-[#9CA3AF] ${isArabic ? 'mr-2' : 'ml-2'}`}>· {t('tracking.last')}: {lastUpdate.toLocaleTimeString()}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">{t('tracking.drivers')}</span>
            {driverLegend.map(({ key, label }) => (
              <span key={key} className="flex items-center gap-1.5 text-xs font-semibold text-[#d0d8e3]">
                <span className={`w-3 h-3 rounded-full inline-block ${getDriverLegendDotClass(key)}`} />
                {label}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">{t('tracking.stops')}</span>
            {orderLegend.map(({ key, label }) => (
              <span key={key} className="flex items-center gap-1.5 text-xs font-semibold text-[#d0d8e3]">
                <span className={`w-3 h-3 rounded-full inline-block ${getStopLegendDotClass(key)}`} />
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="px-5 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm font-medium shrink-0">
          ⚠️ {error}
        </div>
      )}

      {(mapDataInvalid || !Array.isArray(drivers)) && (
        <div className="px-5 py-2 bg-indigo-50 dark:bg-indigo-950/30 border-b border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-sm font-medium shrink-0">
          {t('tracking.loadingMap')}
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px]" style={{background:'var(--bg)'}}>
        <div className="min-h-[380px] xl:min-h-0 border-b xl:border-b-0 xl:border-r relative p-3" style={{borderColor:'var(--border)'}}>
          <div className="ds-map-shell h-full relative rounded-2xl overflow-hidden shadow-[0_8px_28px_rgba(15,23,42,0.22)] transition-shadow duration-300 hover:shadow-[0_14px_34px_rgba(15,23,42,0.30)]">
            <div ref={mapContainerRef} className="h-full w-full" />
          </div>
          {(mapDataInvalid || !Array.isArray(drivers)) && (
            <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold" style={{background:'color-mix(in srgb, var(--bg) 85%, transparent)',color:'var(--text-muted)'}}>
              {t('tracking.loadingMap')}
            </div>
          )}
        </div>

        <aside className="flex flex-col min-h-0 backdrop-blur border-l" style={{background:'var(--card)',borderColor:'var(--border)'}}>
          <div className={`px-4 py-4 border-b ${isArabic ? 'text-right' : 'text-left'}`} style={{borderColor:'var(--border)'}}>
            <h2 className="text-sm font-black tracking-wide text-white uppercase">{t('tracking.dispatchQueue')}</h2>
            <p className="text-xs text-[#9CA3AF] mt-1">{t('tracking.dispatchQueueDescription')}</p>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {loading && (
              <div className="space-y-4 animate-pulse">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={`skeleton-${idx}`} className="rounded-2xl border border-[var(--border)] p-4">
                    <div className="h-4 w-32 rounded ds-shimmer" />
                    <div className="h-3 w-24 rounded ds-shimmer mt-2" />
                    <div className="grid grid-cols-3 gap-2 mt-4">
                      <div className="h-12 rounded-xl ds-shimmer" />
                      <div className="h-12 rounded-xl ds-shimmer" />
                      <div className="h-12 rounded-xl ds-shimmer" />
                    </div>
                    <div className="h-24 rounded-xl ds-shimmer mt-4" />
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(drivers) && drivers.length === 0 && !loading && (
              <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center">
                <div className="text-2xl mb-2">🚗</div>
                <p className="text-sm font-semibold text-white">{t('tracking.noActiveDrivers')}</p>
                <p className="text-xs mt-1" style={{color:'var(--text-muted)'}}>Drivers will appear here once they report a location. Updates arrive via live socket or polling every 5 s.</p>
              </div>
            )}

            {(Array.isArray(drivers) ? drivers : []).map((driver) => {
              const summary = routeSummaries[driver.id];
              const displayedOrders = summary?.orderedOrders ?? [];
              const invalidOrders = summary?.invalidOrders ?? [];
              const isActiveDriver = displayedOrders.some((order) => order.id === selectedOrderId);
              const isDriverSelected = selectedDriverId === driver.id;
              const isHighlighted = isActiveDriver || isDriverSelected;
              const expanded = isDriverExpanded(driver.id);

              return (
                <section key={driver.id} className={`rounded-2xl overflow-hidden shadow-sm ds-fade border transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_rgba(15,23,42,0.22)] ${isHighlighted ? 'border-[#3b82f6] shadow-[0_0_0_1px_rgba(59,130,246,0.24)]' : 'border-[#2A303A]'}`}>
                  <div className={`px-4 py-3 border-b transition-colors duration-200`} style={{background: isHighlighted ? 'color-mix(in srgb, #3b82f6 12%, var(--card))' : 'var(--bg)', borderColor: isHighlighted ? '#1e40af' : 'var(--border)'}}>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        className="text-left min-w-0"
                        onClick={() => setSelectedDriverId((prev) => (prev === driver.id ? null : driver.id))}
                        title={isDriverSelected ? 'Click to deselect driver' : 'Click to highlight this driver'}
                      >
                          <h3 className="text-sm font-bold text-white">{driver.name}</h3>
                          <p className="text-xs text-[#9CA3AF] mt-0.5">{driver.phone}</p>
                      </button>
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[11px] font-bold uppercase tracking-wide px-2 py-1 rounded-full transition-all duration-200 cursor-help"
                          style={{background:'color-mix(in srgb, var(--text) 10%, transparent)',color:'var(--text-muted)'}}
                          title={summary ? getRouteModeTooltip(summary.mode) : getRouteModeTooltip('fallback')}
                        >
                          {summary ? getLocalizedRouteMode(summary.mode, t) : t('tracking.routeMode.fallback')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDriverExpanded(driver.id, !expanded)}
                          className="w-8 h-8 rounded-lg border border-[#3a434f] text-[#cbd5e1] hover:text-white hover:border-[#3b82f6] hover:bg-[#1f2732] transition-all duration-200"
                          aria-label={expanded ? t('tracking.collapse') : t('tracking.expand')}
                          title={expanded ? t('tracking.collapse') : t('tracking.expand')}
                        >
                          <span className={`inline-block transition-transform duration-200 ${expanded ? 'rotate-180' : 'rotate-0'}`}>⌄</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl border py-2" style={{background:'var(--card)',borderColor:'var(--border)'}}>
                        <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-muted)'}}>{t('tracking.stops')}</div>
                        <div className="text-sm font-bold text-white">{displayedOrders.length}</div>
                      </div>
                      <div className="rounded-xl border py-2" style={{background:'var(--card)',borderColor:'var(--border)'}}>
                        <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-muted)'}}>{t('tracking.distance')}</div>
                        <div className="text-sm font-bold text-white">{summary ? `${summary.distanceKm.toFixed(1)} ${t('tracking.unit.km')}` : '-'}</div>
                      </div>
                      <div
                        className="rounded-xl border py-2 cursor-help"
                        style={{background:'var(--card)',borderColor:'var(--border)'}}
                        title="Estimated time to complete all stops — calculated from live road routing (OSRM). Updates when driver position or stops change."
                      >
                        <div className="text-[10px] uppercase tracking-wide" style={{color:'var(--text-muted)'}}>{t('tracking.eta')}</div>
                        <div className="text-sm font-bold text-white">{summary ? `${summary.etaMinutes} ${t('tracking.unit.min')}` : '-'}</div>
                      </div>
                    </div>

                    {summary && summary.optimizationGain > 0 && (
                      <div
                        className="mt-3 text-xs font-semibold text-emerald-600 cursor-help"
                        title={`Route optimised: stop sequence was reordered to save ~${summary.optimizationGain}% travel distance compared to the original order.`}
                      >
                        {t('tracking.multiStopImproved')} {summary.optimizationGain}%
                      </div>
                    )}

                    {invalidOrders.length > 0 && (
                      <div className="mt-3 inline-flex items-center rounded-full bg-indigo-100 text-indigo-800 px-2.5 py-1 text-[11px] font-bold">
                        {invalidOrders.length} {t('tracking.ordersNeedCoordinates')}
                      </div>
                    )}
                  </div>

                  <div className={`overflow-x-auto transition-all duration-300 ease-out ${expanded ? 'max-h-[560px] opacity-100' : 'max-h-0 opacity-0 pointer-events-none'}`}>
                    <table className="w-full text-sm">
                      <thead className="text-xs uppercase tracking-wide" style={{background:'var(--bg)',color:'var(--text-muted)'}}>
                        <tr>
                          <th className={`px-4 py-3 font-semibold ${isArabic ? 'text-right' : 'text-left'}`}>{t('tracking.stop')}</th>
                          <th className={`px-4 py-3 font-semibold ${isArabic ? 'text-right' : 'text-left'}`}>{t('tracking.order')}</th>
                          <th className={`px-4 py-3 font-semibold ${isArabic ? 'text-right' : 'text-left'}`}>{t('tracking.status')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayedOrders.length === 0 && (
                          <tr>
                            <td colSpan={3} className={`px-4 py-4 text-sm ${isArabic ? 'text-right' : 'text-left'}`} style={{color:'var(--text-muted)'}}>
                              {t('tracking.noActiveOrdersWithCoordinates')}
                            </td>
                          </tr>
                        )}

                        {displayedOrders.map((order) => {
                          const isSelected = selectedOrderId === order.id;
                          const isCompleted = isCompletedStatus(order.status);

                          return (
                            <tr
                              key={order.id}
                              onClick={() => focusOrder(driver.id, order.id, order.displayLat, order.displayLng)}
                              className={`cursor-pointer border-t transition-all duration-200 hover:bg-[color-mix(in_srgb,#2563eb_12%,var(--bg))]`}
                              style={{borderColor:'var(--border)',background: isSelected ? 'color-mix(in srgb, #2563eb 15%, var(--bg))' : 'transparent'}}
                            >
                              <td className={`px-4 py-3 align-top ${isArabic ? 'text-right' : 'text-left'}`}>
                                <div className={`w-8 h-8 rounded-full text-white font-black text-xs flex items-center justify-center shadow-sm ${
                                  isCompleted ? 'bg-slate-400' : isSelected ? 'bg-indigo-600 ring-2 ring-indigo-200' : 'bg-indigo-500'
                                }`}>
                                  {order.stopNumber}
                                </div>
                              </td>
                              <td className={`px-4 py-3 align-top ${isArabic ? 'text-right' : 'text-left'}`}>
                                <div className="font-semibold" style={{color:'var(--text)'}}>{order.customerName}</div>
                                <div className="text-xs mt-0.5" style={{color:'var(--text-muted)'}}>{order.trackingId}</div>
                                <div className="text-xs mt-1 line-clamp-2" style={{color:'var(--text-muted)'}}>{order.deliveryAddress}</div>
                              </td>
                              <td className={`px-4 py-3 align-top ${isArabic ? 'text-right' : 'text-left'}`}>
                                <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-bold ${getStatusTone(order.status)}`}>
                                  {getLocalizedTrackingStatus(order.status, t)}
                                </span>
                              </td>
                            </tr>
                          );
                        })}

                        {invalidOrders.map((order) => (
                          <tr key={`invalid-${order.id}`} className="border-t" style={{borderColor:'var(--border)',background:'color-mix(in srgb, #2563eb 10%, var(--bg))'}}>
                            <td className={`px-4 py-3 align-top ${isArabic ? 'text-right' : 'text-left'}`}>
                              <div className="w-8 h-8 rounded-full bg-indigo-500 text-white font-black text-[10px] flex items-center justify-center shadow-sm">
                                !
                              </div>
                            </td>
                            <td className={`px-4 py-3 align-top ${isArabic ? 'text-right' : 'text-left'}`}>
                              <div className="font-semibold" style={{color:'var(--text)'}}>{order.customerName}</div>
                              <div className="text-xs mt-0.5" style={{color:'var(--text-muted)'}}>{order.trackingId}</div>
                              <div className="text-xs text-indigo-700 mt-1 font-medium">
                                {order.reasonKey === 'missing' ? t('tracking.reason.missingCoordinates') : t('tracking.reason.invalidCoordinates')}
                              </div>
                            </td>
                            <td className={`px-4 py-3 align-top ${isArabic ? 'text-right' : 'text-left'}`}>
                              <span className="inline-flex rounded-full px-2 py-1 text-[11px] font-bold bg-indigo-100 text-indigo-800">
                                {t('tracking.needsCoords')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
