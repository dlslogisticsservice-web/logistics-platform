'use client';

import { useEffect, useRef, useState } from 'react';
import { normalizeShipmentStatus } from '@/lib/orders/status';

type DriverLocationPoint = {
  id: string;
  driverId: string;
  lat: number;
  lng: number;
  orderId: string | null;
  orderStatus: string | null;
  etaMinutes: number | null;
  createdAt: string;
};

function markerColorForOrderStatus(status: string | null) {
  if (!status) {
    return '#2563eb';
  }

  const normalizedStatus = normalizeShipmentStatus(status);

  if (normalizedStatus === 'DELIVERED') {
    return '#22c55e';
  }

  if (normalizedStatus === 'OUT_FOR_DELIVERY') {
    return '#f59e0b';
  }

  if (normalizedStatus === 'PICKUP_REQUESTED' || normalizedStatus === 'PICKED_UP') {
    return '#8b5cf6';
  }

  if (normalizedStatus === 'IN_WAREHOUSE') {
    return '#06b6d4';
  }

  if (normalizedStatus === 'FAILED') {
    return '#ef4444';
  }

  return '#2563eb';
}

export default function AdminLiveMapPage() {
  const [locations, setLocations] = useState<DriverLocationPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<Record<string, any>>({});
  const routeHistoryRef = useRef<Record<string, Array<[number, number]>>>({});
  const polylinesRef = useRef<Record<string, any>>({});

  useEffect(() => {
    let mounted = true;

    const fetchLocations = async () => {
      try {
        const response = await fetch('/api/admin/driver-locations');
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload?.message || `HTTP ${response.status}`);
        }

        if (!mounted) {
          return;
        }

        setLocations(Array.isArray(payload?.data) ? payload.data : []);
        setLastUpdate(new Date());
        setError(null);
      } catch (fetchError) {
        if (!mounted) {
          return;
        }

        setError(fetchError instanceof Error ? fetchError.message : 'Failed to fetch driver locations.');
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchLocations();
    const intervalId = setInterval(fetchLocations, 5000);

    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) {
      return;
    }

    let cancelled = false;

    import('leaflet').then((L) => {
      if (cancelled || !mapContainerRef.current || mapRef.current) {
        return;
      }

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

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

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

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }

    import('leaflet').then((L) => {
      const map = mapRef.current;
      const markers = markersRef.current;
      const routeHistory = routeHistoryRef.current;
      const polylines = polylinesRef.current;
      const activeDriverIds = new Set<string>();

      for (const point of locations) {
        activeDriverIds.add(point.driverId);
        const latLng: [number, number] = [point.lat, point.lng];
        const markerColor = markerColorForOrderStatus(point.orderStatus);

        const existingHistory = routeHistory[point.driverId] || [];
        const lastPoint = existingHistory[existingHistory.length - 1];
        const isSamePoint =
          !!lastPoint &&
          lastPoint[0] === latLng[0] &&
          lastPoint[1] === latLng[1];

        if (!isSamePoint) {
          existingHistory.push(latLng);
        }

        routeHistory[point.driverId] = existingHistory.slice(-20);

        const etaDisplay = point.etaMinutes === null ? 'N/A' : `${point.etaMinutes} min`;
        const arrivingSoon = point.etaMinutes !== null && point.etaMinutes < 5;

        const popupContent = `
          <div style="min-width: 180px;">
            <div style="font-weight: 700; margin-bottom: 4px;">Driver: ${point.driverId}</div>
            <div><strong>Order ID:</strong> ${point.orderId || 'N/A'}</div>
            <div><strong>ETA:</strong> <strong>${etaDisplay}</strong></div>
            ${arrivingSoon ? '<div style="margin-top:4px;color:#16a34a;font-weight:700;">Arriving soon</div>' : ''}
          </div>
        `;

        const markerHtml = `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translateY(-12px);">
            <div style="background:#0f172a;color:#f8fafc;border-radius:6px;padding:2px 6px;font-size:11px;font-weight:700;margin-bottom:4px;white-space:nowrap;">
              ${point.driverId}
            </div>
            <div style="width:12px;height:12px;border-radius:9999px;background:${markerColor};border:2px solid white;"></div>
          </div>
        `;

        const icon = L.divIcon({
          html: markerHtml,
          className: '',
          iconSize: [0, 0],
        });

        if (markers[point.driverId]) {
          markers[point.driverId].setLatLng(latLng);
          markers[point.driverId].setIcon(icon);
          markers[point.driverId].setPopupContent(popupContent);
        } else {
          const marker = L.marker(latLng, { icon }).addTo(map);
          marker.bindPopup(popupContent);
          markers[point.driverId] = marker;
        }

        if (polylines[point.driverId]) {
          polylines[point.driverId].setLatLngs(routeHistory[point.driverId]);
          polylines[point.driverId].setStyle({ color: markerColor });
        } else {
          polylines[point.driverId] = L.polyline(routeHistory[point.driverId], {
            color: markerColor,
            weight: 4,
            opacity: 0.75,
          }).addTo(map);
        }
      }

      for (const driverId of Object.keys(markers)) {
        if (!activeDriverIds.has(driverId)) {
          markers[driverId].remove();
          delete markers[driverId];

          if (polylines[driverId]) {
            polylines[driverId].remove();
            delete polylines[driverId];
          }

          delete routeHistory[driverId];
        }
      }
    });
  }, [locations]);

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 bg-[var(--card)] px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-lg font-bold text-[var(--text)]">Admin Live Map</h1>
          <p className="text-xs text-[var(--muted)]">
            {loading ? 'Loading locations...' : `${locations.length} active drivers • refresh every 5s`}
            {lastUpdate ? ` • Last update ${lastUpdate.toLocaleTimeString()}` : ''}
          </p>
        </div>
      </div>

      {error ? (
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <div ref={mapContainerRef} className="h-full w-full" style={{ zIndex: 0 }} />
    </div>
  );
}
