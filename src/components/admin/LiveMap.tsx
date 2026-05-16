'use client';

import React, { useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLiveTracking } from '@/hooks/useLiveTracking';

// Fix for default Leaflet icon missing in React environments
const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

export function LiveMap() {
  const { liveDrivers, status } = useLiveTracking();
  const driversArray = useMemo(() => Object.values(liveDrivers), [liveDrivers]);
  const [selectedDriverId, setSelectedDriverId] = React.useState<string | null>(null);

  const defaultCenter: [number, number] = [30.0444, 31.2357]; // Cairo Center

  const ActiveIcon = useMemo(() => L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [30, 46],
    iconAnchor: [15, 46],
    className: 'hue-rotate-90 filter', // Make it distinct
  }), []);

  return (
    <div className="w-full relative">
      <div className="flex items-center justify-between mb-3 px-1">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-tight" style={{ color: 'var(--text)' }}>Live Fleet Monitor</h3>
          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Real-time OpenStreetMap Tracking (No API Key)</p>
        </div>
        <div className="flex items-center gap-2">
          {status === 'connecting' ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded border" style={{ color: 'var(--muted)', background: 'rgba(255,255,255,0.03)', borderColor: 'var(--border)' }}>
              CONNECTING...
            </span>
          ) : (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded border" style={{ color: 'var(--accent)', background: 'rgba(255,106,61,0.10)', borderColor: 'rgba(255,106,61,0.18)' }}>
              {driversArray.length} DRIVERS ONLINE
            </span>
          )}
          <span className={`flex h-2 w-2 rounded-full ${status === 'connected' ? 'bg-green-500 animate-pulse' : 'bg-blue-500'}`}></span>
        </div>
      </div>

      {selectedDriverId && (
        <div className="absolute top-16 left-1/2 transform -translate-x-1/2 z-[1000] border shadow-lg rounded-2xl px-4 py-2 flex items-center gap-3 animate-fade-in" style={{ background: 'linear-gradient(180deg, rgba(22,22,27,0.98), rgba(17,17,20,0.96))', borderColor: 'rgba(255,106,61,0.18)', boxShadow: '0 16px 40px rgba(0,0,0,0.32)' }}>
          <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>Auto-assigned to Driver {selectedDriverId.slice(0, 8)}</span>
          <button onClick={() => setSelectedDriverId(null)} className="ml-2" style={{ color: 'var(--muted)' }}>&times;</button>
        </div>
      )}

      <div className="h-[500px] w-full rounded-2xl overflow-hidden border shadow-sm z-0 relative" style={{ borderColor: 'var(--border)', boxShadow: 'var(--shadow-sm)', background: 'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01))' }}>
        {status === 'connecting' && driversArray.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center z-[400] backdrop-blur-sm" style={{ background: 'rgba(11,11,15,0.72)' }}>
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-4 rounded-full animate-spin" style={{ borderColor: 'rgba(255,106,61,0.20)', borderTopColor: 'var(--primary)' }} />
              <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>Connecting to tracking service...</p>
            </div>
          </div>
        )}

        {status === 'connected' && driversArray.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center z-[400]" style={{ background: 'rgba(11,11,15,0.76)' }}>
            <div className="flex flex-col items-center gap-2">
              <span className="text-4xl">🗺️</span>
              <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>No drivers currently online.</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>Waiting for driver updates...</p>
            </div>
          </div>
        )}

        <MapContainer 
          center={defaultCenter} 
          zoom={12} 
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          {driversArray.map((driver) => (
            <Marker 
              key={driver.driverId} 
              position={[driver.location.lat, driver.location.lng]}
              icon={driver.driverId === selectedDriverId ? ActiveIcon : DefaultIcon}
              eventHandlers={{
                click: () => setSelectedDriverId(driver.driverId),
              }}
            >
              <Popup>
                <div className="text-xs p-1">
                  <p className="font-bold mb-1 flex justify-between items-center" style={{ color: 'var(--text)' }}>
                    <span>Driver: {driver.driverId.slice(0, 8)}</span>
                    {driver.driverId === selectedDriverId && <span className="text-[9px] px-1 py-0.5 rounded" style={{ background: 'rgba(101,212,110,0.14)', color: 'var(--success)', border: '1px solid rgba(101,212,110,0.18)' }}>Selected</span>}
                  </p>
                  <div className="flex flex-col gap-1" style={{ color: 'var(--muted)' }}>
                    <span>Lat: {driver.location.lat.toFixed(5)}</span>
                    <span>Lng: {driver.location.lng.toFixed(5)}</span>
                    <span className="mt-1 pt-1 border-t text-[9px] italic" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                      Updated: {new Date(driver.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDriverId(driver.driverId);
                    }}
                    className="mt-2 w-full text-[10px] font-medium py-1 rounded border transition-colors"
                    style={{ background: 'rgba(255,106,61,0.10)', color: 'var(--accent)', borderColor: 'rgba(255,106,61,0.18)' }}
                  >
                    Simulate Auto-Assign
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
