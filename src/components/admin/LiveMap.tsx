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
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-tight">Live Fleet Monitor</h3>
          <p className="text-[10px] text-[var(--muted)]">Real-time OpenStreetMap Tracking (No API Key)</p>
        </div>
        <div className="flex items-center gap-2">
          {status === 'connecting' ? (
            <span className="text-[10px] font-bold text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
              CONNECTING...
            </span>
          ) : (
            <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
              {driversArray.length} DRIVERS ONLINE
            </span>
          )}
          <span className={`flex h-2 w-2 rounded-full ${status === 'connected' ? 'bg-green-500 animate-pulse' : 'bg-amber-500'}`}></span>
        </div>
      </div>

      {selectedDriverId && (
        <div className="absolute top-16 left-1/2 transform -translate-x-1/2 z-[1000] bg-white border border-green-200 shadow-lg rounded-lg px-4 py-2 flex items-center gap-3 animate-fade-in">
          <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-sm font-medium text-slate-700">Auto-assigned to Driver {selectedDriverId.slice(0, 8)}</span>
          <button onClick={() => setSelectedDriverId(null)} className="ml-2 text-slate-400 hover:text-slate-600">&times;</button>
        </div>
      )}

      <div className="h-[500px] w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm z-0 relative">
        {status === 'connecting' && driversArray.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-50/80 z-[400] backdrop-blur-sm">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm font-medium text-slate-600">Connecting to tracking service...</p>
            </div>
          </div>
        )}

        {status === 'connected' && driversArray.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-50 z-[400]">
            <div className="flex flex-col items-center gap-2">
              <span className="text-4xl">🗺️</span>
              <p className="text-sm font-medium text-slate-600">No drivers currently online.</p>
              <p className="text-xs text-slate-400">Waiting for driver updates...</p>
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
                  <p className="font-bold text-slate-800 mb-1 flex justify-between items-center">
                    <span>Driver: {driver.driverId.slice(0, 8)}</span>
                    {driver.driverId === selectedDriverId && <span className="text-[9px] bg-green-100 text-green-700 px-1 py-0.5 rounded">Selected</span>}
                  </p>
                  <div className="flex flex-col gap-1 text-[var(--muted)]">
                    <span>Lat: {driver.location.lat.toFixed(5)}</span>
                    <span>Lng: {driver.location.lng.toFixed(5)}</span>
                    <span className="mt-1 pt-1 border-t border-slate-100 text-[9px] italic text-slate-400">
                      Updated: {new Date(driver.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDriverId(driver.driverId);
                    }}
                    className="mt-2 w-full text-[10px] bg-blue-50 text-blue-600 font-medium py-1 rounded border border-blue-100 hover:bg-blue-100 transition-colors"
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
