'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet marker icons in Next.js
const iconRetinaUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png';
const iconUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png';
const shadowUrl = 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png';

type DriverLocation = { lat: number; lng: number } | null | undefined;
type MapStop = { id?: string; lat?: number; lng?: number };

export default function DriverMap({ driverLocation, stops }: { driverLocation: DriverLocation; stops: MapStop[] }) {
  
  useEffect(() => {
    (async function init() {
      // @ts-ignore
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl,
        iconUrl,
        shadowUrl,
      });
    })();
  }, []);

  if (!driverLocation || typeof driverLocation.lat !== 'number' || typeof driverLocation.lng !== 'number') {
    return <div className="flex min-h-[280px] items-center justify-center text-sm text-[var(--muted)]">No driver location</div>;
  }

  const positions = [
    [driverLocation.lat, driverLocation.lng],
    ...stops.map((s) => [s.lat || 30.0444, s.lng || 31.2357])
  ] as [number, number][];

  return (
    <MapContainer center={positions[0]} zoom={13} style={{ height: '100%', width: '100%', minHeight: '400px' }}>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Driver */}
      <Marker position={positions[0]} />

      {/* Stops */}
      {stops.map((s, i) => (
        <Marker key={s.id || i} position={[s.lat || 30.0444, s.lng || 31.2357]} />
      ))}

      {/* Route Line */}
      <Polyline positions={positions} color="blue" weight={4} opacity={0.6} />
    </MapContainer>
  );
}
