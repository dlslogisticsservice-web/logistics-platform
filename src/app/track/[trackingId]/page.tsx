'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { connectSocket } from '@/lib/socket/client';
import "leaflet/dist/leaflet.css";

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

export default function CustomerTrackingPage({ params }: { params: { trackingId: string } }) {
  const [data, setData] = useState<TrackingData | null>(null);
  const [driverPos, setDriverPos] = useState<[number, number] | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);

  const fetchData = async () => {
    const res = await fetch(`/api/track/${params.trackingId}`);
    const json = await res.json();
    setData(json);
    if (json.driver?.latitude) {
      setDriverPos([json.driver.latitude, json.driver.longitude]);
    }
    if (json.eta) {
      const diff = new Date(json.eta).getTime() - Date.now();
      setTimeLeft(Math.max(0, Math.floor(diff / 60000)));
    }
  };

  useEffect(() => {
    fetchData();
    const poll = setInterval(fetchData, 15000);

    // Connect to Socket.io for live movement
    const socket = connectSocket();

    const onDriverUpdate = (payload: any) => {
      const driverId = String(payload?.driverId || '');
      const lat = Number(payload?.location?.lat ?? payload?.lat);
      const lng = Number(payload?.location?.lng ?? payload?.lng);

      if (data?.driver?.id === driverId && Number.isFinite(lat) && Number.isFinite(lng)) {
        setDriverPos([lat, lng]);
        // Re-fetch data periodically to update ETA
        fetchData();
      }
    };

    socket.on('driver:update', onDriverUpdate);
    socket.on('driver:location:update', onDriverUpdate);

    return () => {
      clearInterval(poll);
      socket.off('driver:update', onDriverUpdate);
      socket.off('driver:location:update', onDriverUpdate);
    };
  }, [params.trackingId, data?.driver?.id]);

  if (!data) return <div className="p-10 text-center animate-pulse">Initializing Secure Tracking...</div>;

  return (
    <div className="ds-page-bg flex flex-col font-sans">
      {/* Header Info */}
      <div className="sticky top-0 z-10 p-6 shadow-sm" style={{ background: "var(--card)", borderBottom: "1px solid var(--border)" }}>
        <div className="max-w-md mx-auto">
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Out for Delivery</p>
              <h1 className="text-xl font-extrabold text-[var(--text)]">{data.order.trackingId}</h1>
            </div>
            <div className="bg-green-50 px-3 py-1 rounded-full border border-green-100 flex items-center gap-2">
              <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-[10px] font-bold text-green-700 uppercase tracking-tighter">Live</span>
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
            center={driverPos || [30.0444, 31.2357]} 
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
            {data.order.lat && (
              <Marker position={[data.order.lat, data.order.lng]}>
                <Popup>Delivery Point</Popup>
              </Marker>
            )}
          </MapContainer>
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
                <p className="text-sm font-medium text-slate-700">Driver is completing nearby deliveries</p>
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
