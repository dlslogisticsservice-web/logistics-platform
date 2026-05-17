'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Search, Package, Truck, Map as MapIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import StatusCard from '@/components/tracking/StatusCard';
import { connectSocket } from '@/lib/socket/client';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';

const TrackingMap = dynamic(() => import('@/components/tracking/Map'), {
  ssr: false,
  loading: () => <div className="p-12 w-full h-full flex items-center justify-center bg-slate-100 animate-pulse rounded-3xl">Loading map...</div>,
});

const Timeline = dynamic(() => import('@/components/tracking/Timeline'), {
  loading: () => <div className="h-40 rounded-2xl bg-slate-100 animate-pulse" />,
});

type TrackingApiResponse = {
  status: string;
  order: {
    status: string;
    trackingId: string;
    deliveryAddress: string;
    customerName: string;
  };
  timeline: unknown[];
  driver?: {
    id?: string;
    latitude: number;
    longitude: number;
  };
  driverLocation?: { lat: number; lng: number } | null;
};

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

export default function PublicTrackingPage() {
  const [trackingInput, setTrackingInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderData, setOrderData] = useState<TrackingApiResponse | null>(null);
  const [liveLocation, setLiveLocation] = useState<{lat: number, lng: number} | null>(null);
  const socketCleanupRef = useRef<(() => void) | null>(null);

  const watchLiveLocation = useCallback((driverId: string) => {
    socketCleanupRef.current?.();

    const socket = connectSocket();
    const onLocationUpdate = (loc: RealtimeDriverPayload | { lat?: number; lng?: number }) => {
      const payloadDriverId = String((loc as RealtimeDriverPayload)?.driverId ?? '').trim();
      if (payloadDriverId && payloadDriverId !== driverId) {
        return;
      }

      const lat = Number((loc as RealtimeDriverPayload)?.location?.lat ?? (loc as RealtimeDriverPayload)?.lat ?? (loc as { lat?: number }).lat);
      const lng = Number((loc as RealtimeDriverPayload)?.location?.lng ?? (loc as RealtimeDriverPayload)?.lng ?? (loc as { lng?: number }).lng);
      const timestamp = normalizeRealtimeTimestamp((loc as RealtimeDriverPayload)?.timestamp);

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
       return;
      }

      void timestamp;
      setLiveLocation({ lat, lng });
    };

    socket.on('driver:update', onLocationUpdate);
    socket.on('driver:location:update', onLocationUpdate);
    socket.on(`location-update-${driverId}`, onLocationUpdate);
     socket.emit('request-driver-status', driverId);

    socketCleanupRef.current = () => {
      socket.off('driver:update', onLocationUpdate);
      socket.off('driver:location:update', onLocationUpdate);
      socket.off(`location-update-${driverId}`, onLocationUpdate);
    };
  }, []);

  const performSearch = useCallback(async (trackingId: string) => {
    if (!trackingId) return;

    setLoading(true);
    setError(null);
    setOrderData(null);

    try {
      const res = await fetch(`/api/track/${encodeURIComponent(trackingId)}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to find your tracking ID.');
      }

      setOrderData(data);
      if (data.driver?.id) {
         setLiveLocation({ lat: data.driver.latitude, lng: data.driver.longitude });
         watchLiveLocation(data.driver.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to find your tracking ID.');
    } finally {
      setLoading(false);
    }
  }, [watchLiveLocation]);

  const { debounced: debouncedSearch } = useDebouncedCallback((trackingId: string) => {
    void performSearch(trackingId);
  }, 280);

  useEffect(() => {
    return () => {
      socketCleanupRef.current?.();
    };
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextTrackingId = trackingInput.trim();
    if (!nextTrackingId) return;
    debouncedSearch(nextTrackingId);
  };

  return (
    <div className="ds-page-bg font-sans transition-colors duration-300 flex flex-col">
      {/* Header section */}
      <div className="w-full bg-indigo-600 dark:bg-indigo-900 py-12 md:py-24 px-4 text-center relative overflow-hidden">
        <div className="max-w-2xl mx-auto relative z-10">
          <div className="inline-flex items-center gap-2 text-indigo-200 mb-4 bg-indigo-800/30 px-3 py-1 rounded-full backdrop-blur-sm border border-indigo-500/30">
            <MapIcon size={16} />
            <span className="text-sm font-medium tracking-widest uppercase">Global Delivery Tracking</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4 tracking-tight">Track Your Package</h1>
          <p className="text-indigo-100 text-lg md:text-xl">Enter your tracking ID below to see live updates</p>
        </div>
        
        {/* Decorative background blocks */}
        <div className="absolute left-0 bottom-0 opacity-10 pointer-events-none -translate-x-1/4 translate-y-1/4">
          <Package size={300} />
        </div>
        <div className="absolute right-0 top-0 opacity-10 pointer-events-none translate-x-1/4 -translate-y-1/4">
          <Truck size={300} />
        </div>
      </div>

      <div className="flex-1 w-full max-w-4xl mx-auto px-4 -mt-8 relative z-20">
        {/* Search Bar */}
        <div className="bg-[var(--card)] p-3 md:p-4 rounded-2xl shadow-xl shadow-black/20 border border-[var(--border)]">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative w-full flex-1">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className="text-slate-400" size={20} />
              </div>
              <input
                type="text"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value.toUpperCase())}
                placeholder="e.g. LMD-123456-789"
                className="w-full pl-12 pr-4 py-4 md:py-5 text-lg rounded-xl border-none outline-none focus:ring-2 focus:ring-indigo-500 uppercase font-mono tracking-wider transition-all"
                style={{ background: "var(--input-bg-alt)", color: "var(--text)" }}
                required
              />
            </div>
            <Button
              type="submit"
              size="lg"
              disabled={loading || !trackingInput.trim()}
              className="w-full whitespace-nowrap sm:w-auto"
            >
              {loading ? 'Searching...' : 'Track Order'}
            </Button>
          </form>
        </div>

        {/* Error State */}
        {error && (
          <div className="mt-8 p-6 rounded-2xl border text-center animate-in slide-in-from-bottom-4" style={{ background: "rgba(220,38,38,0.1)", borderColor: "rgba(220,38,38,0.2)", color: "var(--danger)" }}>
            <p className="font-semibold text-lg">{error}</p>
            <p className="opacity-80 mt-1">Please double-check the number and try again.</p>
          </div>
        )}

        {/* Results Display */}
        {orderData && !loading && !error && (
          <div className="mt-8 mb-16 space-y-8 animate-in mt-12 fade-in slide-in-from-bottom-8 duration-500">
            {/* Modular Components */}
            <StatusCard 
              status={orderData.order.status} 
              trackingId={orderData.order.trackingId} 
              address={orderData.order.deliveryAddress} 
              customerName={orderData.order.customerName}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
               <div className="bg-[var(--card)] rounded-3xl p-6 md:p-8 shadow-xl border border-[var(--border)] h-full flex flex-col justify-start">
                 <Timeline timelineData={orderData.timeline} currentStatus={orderData.status} />
               </div>

               <div className="flex flex-col h-full gap-8">
                 {/* Live Map Component */}
                 <div className="bg-[var(--card)] rounded-3xl p-2 md:p-4 shadow-xl border border-[var(--border)] w-full flex-1 min-h-[350px]">
                    <TrackingMap driverLocation={liveLocation || orderData.driverLocation} />
                 </div>
               </div>
            </div>
            
          </div>
        )}
      </div>
    </div>
  );
}
