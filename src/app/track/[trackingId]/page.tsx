'use client';

import { use, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { connectSocket } from '@/lib/socket/client';
import "leaflet/dist/leaflet.css";

type ViewState = 'loading' | 'ready' | 'not-found' | 'error';

// Dynamic import for Leaflet to avoid SSR issues
const MapContainer = dynamic(() => import('react-leaflet').then(mod => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(mod => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(mod => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(mod => mod.Popup), { ssr: false });

interface TrackingData {
  order: any;
  driver: any;
  eta: string;
  queuePosition: number | null;
  totalPendingStops: number | null;
}

type LatLng = [number, number];

type RealtimeDriverPayload = {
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

function normalizeRealtimeTimestamp(value: string | number | undefined): string {
  const parsed = new Date(value ?? Date.now());
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return new Date().toISOString();
}

function toNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toLatLng(latValue: unknown, lngValue: unknown): LatLng | null {
  const lat = toNumber(latValue);
  const lng = toNumber(lngValue);
  if (lat === null || lng === null) {
    return null;
  }

  return [lat, lng];
}

function formatStatusLabel(status: unknown): string {
  const normalized = String(status || '').trim().toUpperCase();
  switch (normalized) {
    case 'CREATED':
      return 'Created';
    case 'PICKUP_REQUESTED':
      return 'Pickup Requested';
    case 'HANDED_TO_DRIVER':
      return 'Handed To Driver';
    case 'PICKUP_CONFIRMED':
      return 'Pickup Confirmed';
    case 'PICKED_UP':
      return 'Picked Up';
    case 'IN_TRANSIT':
      return 'In Transit';
    case 'OUT_FOR_DELIVERY':
      return 'Out for Delivery';
    case 'DELIVERED':
      return 'Delivered';
    case 'FAILED':
    case 'FAILED_DELIVERY':
      return 'Delivery Failed';
    case 'DELIVERY_REJECTED':
      return 'Delivery Rejected';
    case 'RETURNED':
    case 'RETURNED_TO_WAREHOUSE':
      return 'Returned';
    default:
      return 'In Progress';
  }
}

function currentStepMessage(status: unknown): string {
  const normalized = String(status || '').trim().toUpperCase();
  switch (normalized) {
    case 'DELIVERED':
      return 'Shipment delivered successfully';
    case 'OUT_FOR_DELIVERY':
      return 'Driver is heading to your destination';
    case 'IN_TRANSIT':
      return 'Shipment is on the way';
    case 'PICKUP_CONFIRMED':
    case 'HANDED_TO_DRIVER':
    case 'PICKED_UP':
      return 'Driver has your shipment';
    case 'PICKUP_REQUESTED':
      return 'Pickup has been requested';
    case 'FAILED':
    case 'FAILED_DELIVERY':
      return 'Delivery attempt failed';
    case 'DELIVERY_REJECTED':
      return 'Delivery was rejected';
    case 'RETURNED':
    case 'RETURNED_TO_WAREHOUSE':
      return 'Shipment returned to warehouse';
    default:
      return 'Tracking in progress';
  }
}

export default function CustomerTrackingPage({ params }: { params: Promise<{ trackingId: string }> | { trackingId: string } | undefined }) {
  const resolvedParams = params && typeof (params as Promise<{ trackingId: string }>).then === 'function'
    ? use(params as Promise<{ trackingId: string }>)
    : (params as { trackingId: string } | undefined);
  const trackingId = String(resolvedParams?.trackingId || '').trim();
  const [data, setData] = useState<TrackingData | null>(null);
  const [driverPos, setDriverPos] = useState<LatLng | null>(null);
  const [destinationPos, setDestinationPos] = useState<LatLng | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [viewState, setViewState] = useState<ViewState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isClearlyInvalidTrackingId = (value: string) => {
    // Keep a lightweight guard for obviously invalid IDs (e.g. TEST-123)
    // to avoid pointless polling/fetch loops and noisy 404 fetches.
    return value.split('-').filter(Boolean).length < 3;
  };

  const fetchData = async ({ withLoader = false }: { withLoader?: boolean } = {}) => {
    if (!trackingId) {
      setViewState('not-found');
      setErrorMessage(null);
      return;
    }

    if (isClearlyInvalidTrackingId(trackingId)) {
      setViewState('not-found');
      setErrorMessage(null);
      return;
    }

    if (withLoader) {
      setViewState('loading');
      setErrorMessage(null);
    }

    try {
      const res = await fetch(`/api/track/${trackingId}`);
      const json = await res.json().catch(() => null);

      if (res.status === 404 || !json?.order) {
        setData(null);
        setViewState('not-found');
        setErrorMessage(null);
        return;
      }

      if (!res.ok) {
        setData(null);
        setViewState('error');
        setErrorMessage('Unable to load tracking details right now.');
        return;
      }

      setData(json);
      setViewState('ready');
      setErrorMessage(null);

      const nextDriverPos = toLatLng(json.driver?.latitude, json.driver?.longitude);
      setDriverPos(nextDriverPos);

      const nextDestinationPos =
        toLatLng(json.order?.lat, json.order?.lng) ||
        toLatLng(json.order?.driverLat, json.order?.driverLng);
      setDestinationPos(nextDestinationPos);

      if (json.eta) {
        const diff = new Date(json.eta).getTime() - Date.now();
        setTimeLeft(Math.max(0, Math.floor(diff / 60000)));
      }
    } catch {
      setData(null);
      setViewState('error');
      setErrorMessage('Network issue while loading tracking details.');
      return;
    }
  };

  useEffect(() => {
    if (!trackingId) {
      setViewState('not-found');
      setErrorMessage(null);
      return;
    }

    let active = true;
    void fetchData({ withLoader: true });

    const timeoutId = window.setTimeout(() => {
      if (!active) return;
      setViewState((prev) => {
        if (prev === 'loading') {
          setErrorMessage('Tracking request timed out. Please retry.');
          return 'error';
        }
        return prev;
      });
    }, 8000);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [trackingId]);

  useEffect(() => {
    if (!trackingId || viewState !== 'ready') return;
    const poll = setInterval(() => {
      void fetchData();
    }, 15000);

    // Connect to Socket.io for live movement
    const socket = connectSocket();

    const onDriverUpdate = (payload: RealtimeDriverPayload) => {
      const driverId = String(payload?.driverId || '');
      const lat = Number(payload?.location?.lat ?? payload?.lat);
      const lng = Number(payload?.location?.lng ?? payload?.lng);
      const timestamp = normalizeRealtimeTimestamp(payload?.timestamp);

      if (data?.driver?.id === driverId && Number.isFinite(lat) && Number.isFinite(lng)) {
        setDriverPos([lat, lng]);
        void timestamp;
        // Re-fetch data periodically to update ETA
        void fetchData();
      }
    };

    socket.on('driver:update', onDriverUpdate);
    socket.on('driver:location:update', onDriverUpdate);

    return () => {
      clearInterval(poll);
      socket.off('driver:update', onDriverUpdate);
      socket.off('driver:location:update', onDriverUpdate);
    };
  }, [trackingId, data?.driver?.id, viewState]);

  if (viewState === 'loading') {
    return <div className="p-10 text-center animate-pulse">Initializing Secure Tracking...</div>;
  }

  if (viewState === 'not-found') {
    return (
      <div className="ds-page-bg min-h-screen p-6 md:p-10">
        <div className="max-w-md mx-auto rounded-3xl border p-8 text-center" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <h1 className="text-2xl font-extrabold mb-2" style={{ color: 'var(--text)' }}>Tracking Not Found</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>
            We could not find tracking ID {trackingId || 'N/A'}.
          </p>
          <button
            type="button"
            onClick={() => {
              void fetchData({ withLoader: true });
            }}
            className="px-4 py-2 rounded-xl font-semibold"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className="ds-page-bg min-h-screen p-6 md:p-10">
        <div className="max-w-md mx-auto rounded-3xl border p-8 text-center" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <h1 className="text-2xl font-extrabold mb-2" style={{ color: 'var(--text)' }}>Unable to Load Tracking</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>
            {errorMessage || 'Please try again.'}
          </p>
          <button
            type="button"
            onClick={() => {
              void fetchData({ withLoader: true });
            }}
            className="px-4 py-2 rounded-xl font-semibold"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data?.order) {
    return <div className="p-10 text-center animate-pulse">Initializing Secure Tracking...</div>;
  }

  const mapCenter: LatLng = driverPos || destinationPos || [30.0444, 31.2357];
  const mapKey = `${mapCenter[0]}:${mapCenter[1]}`;
  const normalizedStatus = String(data.order?.status || '').trim().toUpperCase();
  const isTerminalStatus = new Set(['DELIVERED', 'FAILED', 'FAILED_DELIVERY', 'DELIVERY_REJECTED', 'RETURNED', 'RETURNED_TO_WAREHOUSE']).has(normalizedStatus);

  return (
    <div className="ds-page-bg flex flex-col font-sans">
      {/* Header Info */}
      <div className="sticky top-0 z-10 p-6 shadow-sm" style={{ background: "var(--card)", borderBottom: "1px solid var(--border)" }}>
        <div className="max-w-md mx-auto">
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">{formatStatusLabel(data.order?.status)}</p>
              <h1 className="text-xl font-extrabold text-[var(--text)]">{data.order.trackingId}</h1>
            </div>
            <div className="bg-green-50 px-3 py-1 rounded-full border border-green-100 flex items-center gap-2">
              <div className={`h-2 w-2 rounded-full ${isTerminalStatus ? 'bg-slate-400' : 'bg-green-500 animate-pulse'}`}></div>
              <span className="text-[10px] font-bold text-green-700 uppercase tracking-tighter">{isTerminalStatus ? 'Final' : 'Live'}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl text-center" style={{ background: "var(--input-bg-alt)", border: "1px solid var(--border)" }}>
              <p className="text-[10px] font-bold uppercase mb-1" style={{ color: "var(--muted)" }}>Estimated ETA</p>
              <p className="text-2xl font-black" style={{ color: "var(--text)" }}>{timeLeft} <span className="text-xs font-medium">mins</span></p>
            </div>
            <div className="p-4 rounded-2xl text-center" style={{ background: "var(--input-bg-alt)", border: "1px solid var(--border)" }}>
              <p className="text-[10px] font-bold uppercase mb-1" style={{ color: "var(--muted)" }}>Queue Position</p>
              <p className="text-2xl font-black" style={{ color: "var(--text)" }}>{data.queuePosition || 1}<span className="text-xs font-medium" style={{ color: "var(--muted)" }}>/{data.totalPendingStops || 1}</span></p>
            </div>
          </div>
        </div>
      </div>

      {/* Live Map */}
      <div className="flex-1 relative min-h-[300px]">
        {typeof window !== 'undefined' && (
          <MapContainer 
            key={mapKey}
            center={mapCenter}
            zoom={13} 
            style={{ height: '100%', width: '100%' }}
            zoomControl={false}
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            
            {/* Driver Marker */}
            {driverPos && (
              <Marker position={driverPos}>
                <Popup>Your Driver is here</Popup>
              </Marker>
            )}

            {/* Destination Marker */}
            {destinationPos && (
              <Marker position={destinationPos}>
                <Popup>Delivery Point</Popup>
              </Marker>
            )}
          </MapContainer>
        )}

        {!driverPos && !destinationPos && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ background: 'rgba(15, 23, 42, 0.08)' }}>
            <div className="rounded-xl px-3 py-2 text-xs font-medium" style={{ background: 'var(--card)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
              Waiting for map coordinates...
            </div>
          </div>
        )}
      </div>

      {/* Bottom Card */}
      <div className="rounded-t-[32px] -mt-10 relative z-20 p-6" style={{ background: "var(--card)", boxShadow: "0 -10px 30px rgba(0,0,0,0.15)" }}>
        <div className="max-w-md mx-auto">
          <div className="w-12 h-1.5 rounded-full mx-auto mb-6" style={{ background: "var(--border)" }}></div>
          
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center text-xl">
              🚚
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--text)]">{data.driver?.name || 'Assigned Driver'}</p>
              <p className="text-[10px] font-medium text-slate-500 uppercase">{data.driver?.vehicleType || 'Delivery Vehicle'}</p>
            </div>
            <a 
              href={`tel:${data.driver?.phone}`}
              className="ml-auto w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "var(--text)", color: "var(--bg)" }}
            >
              📞
            </a>
          </div>

          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex flex-col items-center">
                <div className="h-3 w-3 bg-blue-600 rounded-full"></div>
                <div className="w-0.5 flex-1 bg-slate-100 my-1"></div>
                <div className="h-3 w-3 bg-slate-200 rounded-full"></div>
              </div>
              <div className="pb-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Current Step</p>
                <p className="text-sm font-medium text-slate-700">{currentStepMessage(data.order?.status)}</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="h-3 w-3 bg-slate-200 rounded-full"></div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase">Destination</p>
                <p className="text-sm font-medium text-slate-700">{data.order.deliveryAddress}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
