'use client';

import React, { memo, useMemo } from 'react';
import { GoogleMap, Marker, useLoadScript } from '@react-google-maps/api';

const mapContainerStyle = {
  width: '100%',
  height: '100%',
  borderRadius: '1.5rem',
};

const defaultCenter = {
  lat: 40.7128,
  lng: -74.0060,
};

function TrackingMap({ driverLocation }: { driverLocation: { lat: number, lng: number } | null }) {
  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
  });

  const center = useMemo(
    () => (driverLocation ? { lat: driverLocation.lat, lng: driverLocation.lng } : defaultCenter),
    [driverLocation]
  );

  const mapOptions = useMemo(
    () => ({
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      styles: [
        { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
      ],
    }),
    []
  );

  if (loadError) return <div className="p-4 text-red-500 bg-red-50 dark:bg-red-950/40 rounded-xl">Error loading maps. Check permissions or API key.</div>;
  if (!isLoaded) return <div style={{ background: "var(--surface-2)" }} className="p-12 w-full h-full flex items-center justify-center animate-pulse rounded-3xl">Loading Map UI...</div>;

  return (
    <div style={{ borderColor: "var(--border)", boxShadow: "var(--shadow-md)" }} className="w-full h-80 md:h-96 rounded-3xl overflow-hidden border relative">
      <GoogleMap
        mapContainerStyle={mapContainerStyle}
        zoom={driverLocation ? 14 : 10}
        center={center}
        options={mapOptions}
      >
        {driverLocation && (
          <Marker 
            position={driverLocation} 
            animation={google.maps.Animation.DROP}
            icon={{
              url: 'https://cdn-icons-png.flaticon.com/512/3063/3063822.png',
              scaledSize: new window.google.maps.Size(40, 40),
            }}
          />
        )}
      </GoogleMap>
      {!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && (
        <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-10">
           <h3 className="font-bold text-lg text-slate-800">Map Integration Active</h3>
           <p className="text-[var(--muted)] mt-2">Requires NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to render actual map tiles.</p>
        </div>
      )}
    </div>
  );
}

export default memo(TrackingMap);
