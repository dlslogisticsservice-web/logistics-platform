"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import markerStyles from './tracking-markers.module.css';
import { createDriverIcon, createOrderIcon, headingBetween } from './markerIcons';
import { connectSocket } from '@/lib/socket/client';

interface Driver {
  id: string;
  name: string;
  phone: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
  vehicleType?: string | null;
}

interface ApiTrackingDriver {
  id: string;
  name: string;
  lat: number | string | null;
  lng: number | string | null;
  status: string;
}

interface DriverLocationUpdatePayload {
  driverId?: string;
  lat?: number | string;
  lng?: number | string;
  timestamp?: string | number;
  meta?: {
    protocolVersion?: string;
    source?: string;
    transport?: string;
  };
  location?: {
    lat?: number | string;
    lng?: number | string;
  };
}

function normalizeRealtimeTimestamp(value: string | number | undefined): string {
  const parsed = new Date(value ?? Date.now());
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return new Date().toISOString();
}

interface OrderMarker {
  id: string;
  lat?: number | null;
  lng?: number | null;
  stopNumber?: number;
  status?: string;
  latitude: number | null;
  longitude: number | null;
}

interface StopMarker {
  id: string;
  lat?: number | null;
  lng?: number | null;
  stopNumber?: number;
  status?: string;
  latitude: number | null;
  longitude: number | null;
}

type RouteCoordinate = [number, number] | { lat: number; lng: number };

interface RoutePath {
  id: string;
  coordinates: [number, number][];
}

interface ClusterPoint {
  id: string;
  lat: number;
  lng: number;
}

interface ClusterDriver {
  id: string;
  name: string;
  phone: string;
  status: string;
  vehicleType?: string | null;
  lat: number;
  lng: number;
}

interface ClusterZone {
  id: string;
  centroid: {
    lat: number;
    lng: number;
  };
  points: ClusterPoint[];
  driver: ClusterDriver | null;
}

interface DispatchTripOrder {
  id: string;
  stopNumber: number;
  etaMinutes: number;
  lat: number;
  lng: number;
}

interface DispatchTrip {
  driverId: string;
  totalETA: number;
  status: 'active';
  label: string;
  route: Array<{ lat: number; lng: number }>;
  orders: DispatchTripOrder[];
}

type TypedMarker = L.Marker & {
  options: L.MarkerOptions & {
    markerType?: 'driver' | 'order' | 'stop';
  };
};

export default function TrackingMap({
  drivers,
  orders = [],
  routes = [],
  stops = [],
}: {
  drivers: Driver[];
  orders?: OrderMarker[];
  routes?: RoutePath[];
  stops?: StopMarker[];
}) {
  const mapRef = useRef<L.Map | null>(null);
  const clusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersRef = useRef<{ [id: string]: TypedMarker }>({});
  const orderMarkersRef = useRef<{ [id: string]: TypedMarker }>({});
  const stopMarkersRef = useRef<{ [id: string]: TypedMarker }>({});
  const headingRef = useRef<Record<string, number>>({});
  const animationFrameByDriverRef = useRef<Record<string, number | null>>({});
  const clustersLayerRef = useRef<L.LayerGroup | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const tripsLayerRef = useRef<L.LayerGroup | null>(null);
  const mountedRef = useRef(false);
  const mapDriversAbortRef = useRef<AbortController | null>(null);
  const clustersAbortRef = useRef<AbortController | null>(null);
  const tripsAbortRef = useRef<AbortController | null>(null);
  const mapDriversRequestIdRef = useRef(0);
  const clustersRequestIdRef = useRef(0);
  const tripsRequestIdRef = useRef(0);
  const trackingAuthBlockedRef = useRef(false);
  const [clusters, setClusters] = useState<ClusterZone[]>([]);
  const [dispatchTrips, setDispatchTrips] = useState<DispatchTrip[]>([]);
  const [apiDrivers, setApiDrivers] = useState<ApiTrackingDriver[]>([]);
  const [liveDriverPositions, setLiveDriverPositions] = useState<
    Record<string, { lat: number; lng: number }>
  >({});

  const toRoutePositions = useCallback((coordinates: RouteCoordinate[]) => {
    return coordinates.reduce<Array<[number, number]>>((accumulator, coordinate) => {
      const lat = Number(Array.isArray(coordinate) ? coordinate[0] : coordinate.lat);
      const lng = Number(Array.isArray(coordinate) ? coordinate[1] : coordinate.lng);

      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        accumulator.push([lat, lng]);
      }

      return accumulator;
    }, []);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      mapDriversAbortRef.current?.abort();
      clustersAbortRef.current?.abort();
      tripsAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    console.log("MAP DATA:", { drivers, orders, routes });
  }, [drivers, orders, routes]);

  useEffect(() => {
    const loadMapDrivers = async () => {
      if (trackingAuthBlockedRef.current) {
        return;
      }

      mapDriversAbortRef.current?.abort();
      const controller = new AbortController();
      mapDriversAbortRef.current = controller;
      const requestId = ++mapDriversRequestIdRef.current;

      try {
        const response = await fetch('/api/tracking', {
          cache: 'no-store',
          signal: controller.signal,
          credentials: 'same-origin',
        });
        if (response.status === 401 || response.status === 403) {
          trackingAuthBlockedRef.current = true;
          return;
        }
        if (!response.ok) return;
        const data = await response.json();
        console.log("MAP DRIVERS:", data);

        const normalized = Array.isArray(data)
          ? data
          : Array.isArray(data?.drivers)
            ? data.drivers
            : [];

        if (mountedRef.current && requestId === mapDriversRequestIdRef.current) {
          setApiDrivers(normalized);
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') {
          return;
        }
        console.error('Failed to fetch tracking drivers:', error);
      }
    };

    void loadMapDrivers();
    const interval = window.setInterval(() => {
      if (trackingAuthBlockedRef.current) {
        window.clearInterval(interval);
        return;
      }
      void loadMapDrivers();
    }, 5000);

    return () => {
      mapDriversAbortRef.current?.abort();
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const socket = connectSocket();

    const onDriverLocationUpdate = (payload: DriverLocationUpdatePayload) => {
      const driverId = String(payload?.driverId ?? '').trim();
      const lat = Number(payload?.location?.lat ?? payload?.lat);
      const lng = Number(payload?.location?.lng ?? payload?.lng);
      const timestamp = normalizeRealtimeTimestamp(payload?.timestamp);

      if (!driverId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        return;
      }

      setLiveDriverPositions((prev) => ({
        ...prev,
        [driverId]: { lat, lng },
      }));

      // Keep inline log parity across canonical and legacy transport payloads.
      void timestamp;
    };

    socket.on('driver:update', onDriverLocationUpdate);
    socket.on('driver:location:update', onDriverLocationUpdate);
    socket.on('driver-location-update', onDriverLocationUpdate);

    return () => {
      socket.off('driver:update', onDriverLocationUpdate);
      socket.off('driver:location:update', onDriverLocationUpdate);
      socket.off('driver-location-update', onDriverLocationUpdate);
    };
  }, []);

  const loadClusters = useCallback(async () => {
    clustersAbortRef.current?.abort();
    const controller = new AbortController();
    clustersAbortRef.current = controller;
    const requestId = ++clustersRequestIdRef.current;

    try {
      const response = await fetch('/api/clustering/run', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        return;
      }

      const payload = await response.json();
      const clusterData = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];

      if (!mountedRef.current || requestId !== clustersRequestIdRef.current) {
        return;
      }

      setClusters(clusterData);
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
      console.error('Failed to load map clusters:', error);
      if (mountedRef.current && requestId === clustersRequestIdRef.current) {
        setClusters([]);
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadClusters();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadClusters]);

  const loadDispatchTrips = useCallback(async () => {
    tripsAbortRef.current?.abort();
    const controller = new AbortController();
    tripsAbortRef.current = controller;
    const requestId = ++tripsRequestIdRef.current;

    try {
      const response = await fetch('/api/dispatch/batch', {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-store',
      });

      if (!response.ok) {
        return;
      }

      const payload = await response.json();
      const trips = Array.isArray(payload?.trips) ? payload.trips : [];
      if (!mountedRef.current || requestId !== tripsRequestIdRef.current) {
        return;
      }
      setDispatchTrips(trips);
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
      console.error('Failed to load dispatch trip preview:', error);
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void loadDispatchTrips();
    }, 0);

    const interval = window.setInterval(() => {
      void loadDispatchTrips();
    }, 30_000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      tripsAbortRef.current?.abort();
    };
  }, [loadDispatchTrips]);

  const animateMarkerTo = (driverId: string, marker: L.Marker, target: [number, number]) => {
    const start = marker.getLatLng();
    const startLat = Number(start?.lat || target[0]);
    const startLng = Number(start?.lng || target[1]);
    const targetLat = target[0];
    const targetLng = target[1];
    const durationMs = 300;
    const startTime = performance.now();

    const previousFrame = animationFrameByDriverRef.current[driverId];
    if (previousFrame) {
      cancelAnimationFrame(previousFrame);
    }

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      marker.setLatLng([
        startLat + (targetLat - startLat) * eased,
        startLng + (targetLng - startLng) * eased,
      ]);

      if (t < 1) {
        animationFrameByDriverRef.current[driverId] = requestAnimationFrame(tick);
      } else {
        animationFrameByDriverRef.current[driverId] = null;
      }
    };

    animationFrameByDriverRef.current[driverId] = requestAnimationFrame(tick);
  };

  useEffect(() => {
    // Initialize map if not yet created (only runs once on mount)
    if (!mapRef.current) {
      // Default center: Cairo
      mapRef.current = L.map('map').setView([30.0444, 31.2357], 11);
      
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
      }).addTo(mapRef.current);

      const iconCreateFunction: L.MarkerClusterGroupOptions['iconCreateFunction'] = (cluster) => {
        const children = cluster.getAllChildMarkers() as TypedMarker[];
        let driversCount = 0;
        let ordersCount = 0;
        let stopsCount = 0;

        children.forEach((marker) => {
          const kind = marker.options?.markerType;
          if (kind === 'driver') {
            driversCount += 1;
          } else if (kind === 'stop') {
            stopsCount += 1;
          } else {
            ordersCount += 1;
          }
        });

        const dominantType =
          driversCount >= ordersCount && driversCount >= stopsCount
            ? 'driver'
            : stopsCount >= ordersCount
              ? 'stop'
              : 'order';

        const count = cluster.getChildCount();

        return L.divIcon({
          html: `<div class="cluster-bubble"><span>${count}</span></div>`,
          className: `smart-cluster cluster-${dominantType}`,
          iconSize: L.point(44, 44),
        });
      };

      clusterGroupRef.current = L.markerClusterGroup({
        chunkedLoading: true,
        chunkProgress: undefined,
        animate: true,
        animateAddingMarkers: true,
        showCoverageOnHover: false,
        removeOutsideVisibleBounds: true,
        spiderfyOnMaxZoom: true,
        maxClusterRadius: 50,
        iconCreateFunction,
      });

      clusterGroupRef.current.addTo(mapRef.current);

      clustersLayerRef.current = L.layerGroup().addTo(mapRef.current);
      routesLayerRef.current = L.layerGroup().addTo(mapRef.current);
      tripsLayerRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const clusterGroup = clusterGroupRef.current;
    if (!clusterGroup) return;
    
    const resolvedDrivers: Driver[] =
      apiDrivers.length > 0
        ? apiDrivers.map((driver) => {
            const lat = Number(driver.lat);
            const lng = Number(driver.lng);
            return {
              id: String(driver.id),
              name: String(driver.name ?? 'Unknown Driver'),
              phone: '-',
              latitude: Number.isFinite(lat) ? lat : null,
              longitude: Number.isFinite(lng) ? lng : null,
              status: String(driver.status ?? 'OFFLINE'),
              vehicleType: null,
            };
          })
        : drivers;

    const driversWithLivePositions = resolvedDrivers.map((driver) => {
      const livePosition = liveDriverPositions[driver.id];
      if (!livePosition) {
        return driver;
      }

      return {
        ...driver,
        latitude: livePosition.lat,
        longitude: livePosition.lng,
      };
    });

    // Update driver markers dynamically when drivers array changes
    const activeDriverIds = new Set<string>();
    driversWithLivePositions.forEach(driver => {
      // Skip if driver lacks GPS coordinates
      if (!driver.latitude || !driver.longitude) return;
      activeDriverIds.add(driver.id);

      const latlng: [number, number] = [driver.latitude, driver.longitude];

      if (markersRef.current[driver.id]) {
        const prev = markersRef.current[driver.id].getLatLng();
        headingRef.current[driver.id] = headingBetween([prev.lat, prev.lng], latlng);
      }

      const customIcon = createDriverIcon(
        L,
        {
          name: driver.name,
          status: driver.status,
          vehicleType: driver.vehicleType,
        },
        { headingDeg: headingRef.current[driver.id] ?? 0 }
      );

      if (markersRef.current[driver.id]) {
        // Smoothly interpolate marker movement to avoid jumps.
        animateMarkerTo(driver.id, markersRef.current[driver.id], latlng);
        markersRef.current[driver.id].setIcon(customIcon);
      } else {
        // Drop new marker into map
        const marker = L.marker(latlng, { icon: customIcon }) as TypedMarker;
        marker.options.markerType = 'driver';
        clusterGroup.addLayer(marker);
        markersRef.current[driver.id] = marker;
      }
    });

    Object.keys(markersRef.current).forEach((driverId) => {
      if (!activeDriverIds.has(driverId)) {
        clusterGroup.removeLayer(markersRef.current[driverId]);
        delete markersRef.current[driverId];
        delete headingRef.current[driverId];
      }
    });

    const activeOrderIds = new Set<string>();
    orders.forEach((order, index) => {
      if (!order.latitude || !order.longitude) return;
      activeOrderIds.add(order.id);

      const icon = createOrderIcon(L, {
        stopNumber: order.stopNumber ?? index + 1,
        status: order.status ?? 'CREATED',
      });

      const latlng: [number, number] = [order.latitude, order.longitude];
      if (orderMarkersRef.current[order.id]) {
        orderMarkersRef.current[order.id].setLatLng(latlng);
        orderMarkersRef.current[order.id].setIcon(icon);
      } else {
        const marker = L.marker(latlng, { icon }) as TypedMarker;
        marker.options.markerType = 'order';
        clusterGroup.addLayer(marker);
        orderMarkersRef.current[order.id] = marker;
      }
    });

    Object.keys(orderMarkersRef.current).forEach((orderId) => {
      if (!activeOrderIds.has(orderId)) {
        clusterGroup.removeLayer(orderMarkersRef.current[orderId]);
        delete orderMarkersRef.current[orderId];
      }
    });

    const activeStopIds = new Set<string>();
    stops.forEach((stop, index) => {
      if (!stop.latitude || !stop.longitude) return;
      activeStopIds.add(stop.id);

      const icon = createOrderIcon(L, {
        stopNumber: stop.stopNumber ?? index + 1,
        status: stop.status ?? 'PENDING',
      });

      const latlng: [number, number] = [stop.latitude, stop.longitude];
      if (stopMarkersRef.current[stop.id]) {
        stopMarkersRef.current[stop.id].setLatLng(latlng);
        stopMarkersRef.current[stop.id].setIcon(icon);
      } else {
        const marker = L.marker(latlng, { icon }) as TypedMarker;
        marker.options.markerType = 'stop';
        clusterGroup.addLayer(marker);
        stopMarkersRef.current[stop.id] = marker;
      }
    });

    Object.keys(stopMarkersRef.current).forEach((stopId) => {
      if (!activeStopIds.has(stopId)) {
        clusterGroup.removeLayer(stopMarkersRef.current[stopId]);
        delete stopMarkersRef.current[stopId];
      }
    });

    clusterGroup.refreshClusters();

    const animationFrames = animationFrameByDriverRef.current;
    return () => {
      Object.values(animationFrames).forEach((frame) => {
        if (frame) cancelAnimationFrame(frame);
      });
    };
  }, [apiDrivers, drivers, liveDriverPositions, orders, stops]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!routesLayerRef.current) {
      routesLayerRef.current = L.layerGroup().addTo(map);
    }

    const layer = routesLayerRef.current;
    layer.clearLayers();

    routes.forEach((route) => {
      const positions = toRoutePositions(route.coordinates);
      if (positions.length < 2) {
        return;
      }

      L.polyline(positions, {
        color: '#2563eb',
        weight: 4,
        opacity: 0.8,
      }).addTo(layer);
    });

  }, [routes, toRoutePositions]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!tripsLayerRef.current) {
      tripsLayerRef.current = L.layerGroup().addTo(map);
    }

    const layer = tripsLayerRef.current;
    layer.clearLayers();

    const palette = ['#2563eb', '#0ea5e9', '#22c55e', '#e11d48', '#a855f7', '#0f766e', '#1d4ed8', '#334155'];

    dispatchTrips.forEach((trip, index) => {
      if (!Array.isArray(trip.route) || trip.route.length < 2) {
        return;
      }

      const color = palette[index % palette.length];
      const driverLabel =
        drivers.find((driver) => driver.id === trip.driverId)?.name ||
        trip.driverId;
      const line = L.polyline(
        trip.route.map((point) => [point.lat, point.lng] as [number, number]),
        {
          color,
          weight: 4,
          opacity: 0.85,
          dashArray: '8, 8',
        }
      );

      const firstPoint = trip.route[0];
      const tripLabel = L.divIcon({
        className: 'trip-label',
        iconSize: [0, 0],
        html: `<div style="transform:translate(-50%, -120%);padding:4px 10px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 6px 16px rgba(15,23,42,0.22);">${trip.label} • ETA ${trip.totalETA}m</div>`,
      });

      const labelMarker = L.marker([firstPoint.lat, firstPoint.lng], {
        icon: tripLabel,
        interactive: false,
        keyboard: false,
      });

      line.bindTooltip(`Driver ${driverLabel} | Stops ${trip.orders?.length || 0}`, {
        direction: 'top',
        sticky: true,
      });

      line.addTo(layer);
      labelMarker.addTo(layer);
    });

  }, [dispatchTrips, drivers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!clustersLayerRef.current) {
      clustersLayerRef.current = L.layerGroup().addTo(map);
    }

    const layer = clustersLayerRef.current;
    layer.clearLayers();

    const palette = ['#2563eb', '#16a34a', '#ef4444', '#1d4ed8', '#0891b2', '#7c3aed', '#be123c', '#0f766e', '#3b82f6', '#1d4ed8', '#15803d', '#9f1239'];

    clusters.forEach((cluster, index) => {
      const centroid = cluster?.centroid;
      if (!centroid || typeof centroid.lat !== 'number' || typeof centroid.lng !== 'number') {
        return;
      }

      const pointCount = Array.isArray(cluster.points) ? cluster.points.length : 0;
      const radius = 300 + pointCount * 80;
      const color = palette[index % palette.length];
      const driverName = cluster.driver?.name ?? 'Unassigned';

      const circle = L.circle([centroid.lat, centroid.lng], {
        radius,
        color,
        weight: 2.5,
        fillColor: color,
        fillOpacity: 0.18,
      });

      const tooltipHtml = `
        <div style="font-size:12px;line-height:1.35;">
          <div><strong>Zone ${index + 1}</strong></div>
          <div>Orders: <strong>${pointCount}</strong></div>
          <div>Driver: <strong>${driverName}</strong></div>
        </div>
      `;

      circle.bindTooltip(tooltipHtml, {
        direction: 'top',
        sticky: true,
      });

      circle.addTo(layer);

      const driverInitial = driverName && driverName !== 'Unassigned'
        ? driverName.trim().charAt(0).toUpperCase()
        : '?';

      const centroidLabel = L.divIcon({
        className: 'cluster-centroid-label',
        iconSize: [0, 0],
        html: `
          <div style="display:flex;align-items:center;gap:6px;transform:translate(-50%, -50%);pointer-events:none;">
            <div style="width:20px;height:20px;border-radius:9999px;background:${color};border:2px solid #fff;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(15,23,42,0.35);">${driverInitial}</div>
            <div style="padding:2px 8px;border-radius:9999px;background:#fff;border:1px solid #e2e8f0;color:#0f172a;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(15,23,42,0.18);white-space:nowrap;">${driverName}</div>
          </div>
        `,
      });

      const centroidMarker = L.marker([centroid.lat, centroid.lng], {
        icon: centroidLabel,
        keyboard: false,
        interactive: false,
      });

      centroidMarker.bindTooltip(tooltipHtml, {
        direction: 'top',
        sticky: true,
      });

      centroidMarker.addTo(layer);
    });

  }, [clusters]);

  console.log("ORDERS:", orders);
  console.log("ROUTES:", routes);

  return (
    <>
      <div id="map" className={markerStyles.scope} style={{ width: '100%', height: '100%', zIndex: 10 }} />
      <div style={{ display: 'none' }}>
        <MapContainer center={[30.0444, 31.2357]} zoom={11} style={{ width: 0, height: 0 }}>
          <TileLayer
            attribution="&copy; OpenStreetMap contributors &copy; CARTO"
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
          {(() => {
            console.log("MAP DRIVERS:", apiDrivers);
            return null;
          })()}
          {apiDrivers.map((d) => {
            const lat = Number(d.lat);
            const lng = Number(d.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
              console.log("INVALID DRIVER:", d);
              return null;
            }
            return <Marker key={d.id} position={[Number(d.lat), Number(d.lng)]} />;
          })}
          {orders.map((o) => {
            const lat = Number(o.lat);
            const lng = Number(o.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
              return null;
            }

            return <Marker key={o.id} position={[lat, lng]} />;
          })}
          {routes.map((r) => {
            const hasRenderableCoordinates =
              Array.isArray(r.coordinates) &&
              r.coordinates.length > 0 &&
              r.coordinates.every(
                (coord) =>
                  Array.isArray(coord) &&
                  coord.length === 2 &&
                  Number.isFinite(Number(coord[0])) &&
                  Number.isFinite(Number(coord[1]))
              );

            if (!hasRenderableCoordinates) {
              return null;
            }

            return <Polyline key={r.id} positions={r.coordinates} />;
          })}
          {stops?.map((s) => {
            const lat = Number(s.lat ?? s.latitude);
            const lng = Number(s.lng ?? s.longitude);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
              return null;
            }

            return <Marker key={s.id} position={[lat, lng]} />;
          })}
        </MapContainer>
      </div>
    </>
  );
}
