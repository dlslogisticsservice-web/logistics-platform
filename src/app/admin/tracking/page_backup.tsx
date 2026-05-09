'use client';

import { useEffect, useRef, useState } from 'react';

// ── Types ────────────────────────────────────────────────────────────────────

interface TrackingOrder {
  id: string;
  trackingId: string;
  status: string;
  customerName: string;
  deliveryAddress: string;
  lat: number | null;
  lng: number | null;
  driverLat?: number | null;
  driverLng?: number | null;
}

interface TrackingDriver {
  id: string;
  name: string;
  phone: string;
  status: string;
  location: {
    lat: number;
    lng: number;
    createdAt?: string;
  } | null;
  orders: TrackingOrder[];
}

type RouteCacheEntry = {
  key: string;
  route: [number, number][];
  etaMinutes: number;
  distanceKm: number;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function getDriverColor(status: string): string {
  switch (status) {
    case 'AVAILABLE':   return '#22c55e';
    case 'BUSY':
    case 'IN_TRANSIT':
    case 'ON_DELIVERY': return '#3b82f6';
    case 'OFFLINE':     return '#9ca3af';
    default:            return '#9ca3af';
  }
}

function getOrderColor(status: string): string {
  switch (status) {
    case 'DELIVERED':             return '#9ca3af';
    case 'IN_TRANSIT':
    case 'PICKED_UP':
    case 'OUT_FOR_DELIVERY':      return '#a855f7';
    default:                      return '#22c55e';
  }
}

function buildDriverIcon(name: string, color: string): string {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);width:max-content">
      <div style="background:#fff;border:1.5px solid #e2e8f0;color:#1e293b;border-radius:6px;padding:4px 10px;font-size:12px;font-weight:700;font-family:system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,0.15);white-space:nowrap;margin-bottom:5px">${name}</div>
      <div style="width:18px;height:18px;background:${color};border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 2px ${color}55, 0 2px 6px rgba(0,0,0,0.25)"></div>
      <div style="width:2px;height:8px;background:${color};margin-top:-1px"></div>
    </div>
  `;
}

function haversineKm(from: [number, number], to: [number, number]): number {
  const [lat1, lng1] = from;
  const [lat2, lng2] = to;
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function routeDistanceKm(route: [number, number][]): number {
  if (route.length < 2) return 0;
  let sum = 0;
  for (let i = 1; i < route.length; i++) sum += haversineKm(route[i - 1], route[i]);
  return sum;
}

// OSRM routing helper
async function fetchOSRMRoute(points: [number, number][]): Promise<{ route: [number, number][]; durationSeconds: number } | null> {
  if (points.length < 2) return null;
  try {
    const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data.routes || !data.routes[0]) return null;
    const route = data.routes[0];
    const geometry = route.geometry?.coordinates;
    if (!Array.isArray(geometry)) return null;
    const leafletRoute = geometry.map(([lng, lat]) => [lat, lng] as [number, number]);
    return { route: leafletRoute, durationSeconds: route.duration || 0 };
  } catch (err) {
    console.warn('OSRM error:', err);
    return null;
  }
}

// Route optimization using greedy nearest-neighbor
function optimizeOrderSequence(
  driverPos: [number, number],
  orders: (TrackingOrder & { _lat: number; _lng: number })[]
): (TrackingOrder & { _lat: number; _lng: number })[] {
  if (orders.length <= 1) return orders;
  const optimized: typeof orders = [];
  const remaining = new Set(orders.map((_, i) => i));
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

function calculateRouteDistance(driverPos: [number, number], orders: { _lat: number; _lng: number }[]): number {
  let totalDist = 0;
  let currentPos = driverPos;
  for (const order of orders) {
    totalDist += haversineKm(currentPos, [order._lat, order._lng]);
    currentPos = [order._lat, order._lng];
  }
  return totalDist;
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function TrackingPage() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const driverMarkersRef = useRef<Record<string, any>>({});
  const orderMarkersRef = useRef<Record<string, any[]>>({});
  const polylinesRef = useRef<Record<string, any>>({});
  const routeCacheRef = useRef<Record<string, RouteCacheEntry>>({});

  const [drivers, setDrivers] = useState<TrackingDriver[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Fetch tracking data every 5s
  useEffect(() => {
    const fetchTrackingData = async () => {
      try {
        const res = await fetch('/api/tracking', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setDrivers(data.drivers ?? []);
        setLastUpdate(new Date());
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };
    fetchTrackingData();
    const interval = setInterval(fetchTrackingData, 5000);
    return () => clearInterval(interval);
  }, []);

  // Dev simulation
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const seedTick = async () => {
      try {
        await fetch('/api/dev/seed-locations');
      } catch {
        // ignore
      }
    };
    const interval = setInterval(seedTick, 5000);
    return () => clearInterval(interval);
  }, []);

  // Initialize Leaflet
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
      const map = L.map(mapContainerRef.current!, { center: [30.0444, 31.2357], zoom: 11 });
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        { attribution: '&copy; OpenStreetMap &copy; CARTO' }
      ).addTo(map);
      mapRef.current = map;
    });
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Sync markers and routes
  useEffect(() => {
    if (!mapRef.current) return;
    import('leaflet').then((L) => {
      const syncMap = async () => {
        const map = mapRef.current;
        const driverMarkers = driverMarkersRef.current;
        const orderMarkers = orderMarkersRef.current;
        const polylines = polylinesRef.current;
        const routeCache = routeCacheRef.current;
        const activeIds = new Set<string>();

        for (const driver of drivers.filter((d) => d.location)) {
          if (!driver.location) continue;
          const driverLatLng: [number, number] = [driver.location.lat, driver.location.lng];
          const color = getDriverColor(driver.status);
          const html = buildDriverIcon(driver.name, color);
          const icon = L.divIcon({ html, className: '', iconSize: [0, 0], iconAnchor: [0, 0] });

          if (driverMarkers[driver.id]) {
            driverMarkers[driver.id].setLatLng(driverLatLng);
            driverMarkers[driver.id].setIcon(icon);
          } else {
            driverMarkers[driver.id] = L.marker(driverLatLng, { icon }).addTo(map);
          }
          activeIds.add(driver.id);

          // Build and optimize route
          const normalizedOrders = driver.orders.map((order) => ({
            ...order,
            _lat: order.lat ?? order.driverLat ?? null,
            _lng: order.lng ?? order.driverLng ?? null,
          }));

          const ordersWithCoords = normalizedOrders.filter(
            (o): o is TrackingOrder & { _lat: number; _lng: number } => !!o._lat && !!o._lng
          );

          // Optimize sequence
          const optimizedOrders = ordersWithCoords.length > 1 
            ? optimizeOrderSequence(driverLatLng, ordersWithCoords)
            : ordersWithCoords;

          const distBeforeOpt = calculateRouteDistance(driverLatLng, ordersWithCoords);
          const distAfterOpt = calculateRouteDistance(driverLatLng, optimizedOrders);
          const optimizationGain = distBeforeOpt > 0 
            ? Math.round(((distBeforeOpt - distAfterOpt) / distBeforeOpt) * 100)
            : 0;

          const routePoints: [number, number][] = [
            driverLatLng,
            ...optimizedOrders.map((o) => [o._lat, o._lng] as [number, number]),
          ];

          const pointsKey = routePoints.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join('|');
          let routePath: [number, number][] = routePoints;
          let etaMinutes = 0;

          const cached = routeCache[driver.id];
          if (cached && cached.key === pointsKey) {
            routePath = cached.route;
            etaMinutes = cached.etaMinutes;
          } else if (routePoints.length >= 2) {
            const osrmResult = await fetchOSRMRoute(routePoints);
            if (osrmResult) {
              routePath = osrmResult.route;
              etaMinutes = Math.max(1, Math.round(osrmResult.durationSeconds / 60));
            } else {
              const distanceKm = routeDistanceKm(routePoints);
              etaMinutes = Math.max(1, Math.round((distanceKm / 40) * 60));
            }
            routeCache[driver.id] = { key: pointsKey, route: routePath, etaMinutes, distanceKm: distAfterOpt };
          }

          let popupHtml = `
            <strong>${driver.name}</strong><br/>
            📞 ${driver.phone}<br/>
            Status: <b>${driver.status}</b><br/>
            Orders: <b>${driver.orders.length}</b><br/>
            Distance: <b>${distAfterOpt.toFixed(1)} km</b><br/>
            ETA: <b>${etaMinutes || '-'}</b> min
          `;
          
          if (optimizationGain > 0) {
            popupHtml += `<br/><span style="font-size:11px;color:#22c55e;font-weight:bold">✓ Optimized: ${optimizationGain}% shorter</span>`;
          }

          driverMarkers[driver.id].bindPopup(popupHtml);

          // Polyline
          if (polylines[driver.id]) {
            polylines[driver.id].remove();
            delete polylines[driver.id];
          }
          if (routePoints.length >= 2) {
            polylines[driver.id] = L.polyline(routePath, { color: '#2563eb', weight: 4, dashArray: '8 4' }).addTo(map);
          }

          // Order markers
          if (orderMarkers[driver.id]) {
            orderMarkers[driver.id].forEach((m) => m.remove());
          }
          orderMarkers[driver.id] = [];

          for (const order of optimizedOrders) {
            const lat = order._lat;
            const lng = order._lng;
            if (!lat || !lng) continue;
            const fillColor = getOrderColor(order.status);
            const circle = L.circleMarker([lat, lng], {
              radius: 8,
              color: '#ffffff',
              weight: 2,
              fillColor,
              fillOpacity: 0.92,
            })
              .bindPopup(`
                <strong>${order.customerName}</strong><br/>
                📦 ${order.trackingId}<br/>
                Status: <b>${order.status}</b><br/>
                📍 ${order.deliveryAddress}
              `)
              .addTo(map);
            orderMarkers[driver.id].push(circle);
          }
        }

        // Clean up stale markers
        Object.keys(driverMarkers).forEach((id) => {
          if (!activeIds.has(id)) {
            driverMarkers[id].remove();
            delete driverMarkers[id];
            if (polylines[id]) { polylines[id].remove(); delete polylines[id]; }
            if (orderMarkers[id]) {
              orderMarkers[id].forEach((m) => m.remove());
              delete orderMarkers[id];
            }
          }
        });
      };
      void syncMap();
    });
  }, [drivers]);

  const driverLegend = [
    { label: 'Available', color: '#22c55e' },
    { label: 'Busy', color: '#3b82f6' },
    { label: 'Offline', color: '#9ca3af' },
  ];

  const orderLegend = [
    { label: 'Pending', color: '#22c55e' },
    { label: 'In Transit', color: '#a855f7' },
    { label: 'Delivered', color: '#9ca3af' },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] gap-0">
      <div className="flex flex-wrap items-center justify-between px-5 py-3 bg-[var(--card)] border-b border-[var(--border)] shrink-0 gap-3">
        <div>
          <h1 className="text-lg font-black text-[var(--text)]">Live Driver Tracking</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {loading ? 'Connecting…' : `${drivers.length} driver(s) · updates every 5s`}
            {lastUpdate && <span className="ml-2 text-slate-400">· Last: {lastUpdate.toLocaleTimeString()}</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Drivers</span>
            {driverLegend.map(({ label, color }) => (
              <span key={label} className="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
                <span style={{ background: color }} className="w-3 h-3 rounded-full inline-block" />
                {label}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Orders</span>
            {orderLegend.map(({ label, color }) => (
              <span key={label} className="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
                <span style={{ background: color }} className="w-3 h-3 rounded-full inline-block" />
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

      <div ref={mapContainerRef} className="flex-1 w-full" style={{ zIndex: 0 }} />
    </div>
  );
}
