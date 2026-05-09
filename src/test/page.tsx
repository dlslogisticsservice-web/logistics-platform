'use client';

import { useEffect, useRef, useState } from 'react';

const TEST_DRIVER_ID = 'test-driver-1';
const CAIRO_CENTER = {
  lat: 30.0444,
  lng: 31.2357,
};

function randomAroundCairo() {
  const latOffset = (Math.random() - 0.5) * 0.04;
  const lngOffset = (Math.random() - 0.5) * 0.04;

  return {
    lat: Number((CAIRO_CENTER.lat + latOffset).toFixed(6)),
    lng: Number((CAIRO_CENTER.lng + lngOffset).toFixed(6)),
  };
}

export default function TestPage() {
  const [running, setRunning] = useState(false);
  const [lastPayload, setLastPayload] = useState<{
    driverId: string;
    lat: number;
    lng: number;
  } | null>(null);
  const [status, setStatus] = useState('Idle');
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, []);

  const sendLocation = async () => {
    const coords = randomAroundCairo();
    const payload = {
      driverId: TEST_DRIVER_ID,
      lat: coords.lat,
      lng: coords.lng,
    };

    setLastPayload(payload);

    try {
      const response = await fetch('/api/driver/location', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setStatus(`Send failed (${response.status}): ${body?.message || 'Unknown error'}`);
        return;
      }

      setStatus('Location sent successfully');
    } catch (error) {
      setStatus(`Network error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const startSending = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
    }

    setRunning(true);
    setStatus('Started sending every 5 seconds');
    void sendLocation();
    intervalRef.current = window.setInterval(() => {
      void sendLocation();
    }, 5000);
  };

  const stopSending = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    setRunning(false);
    setStatus('Stopped');
  };

  return (
    <div className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-xl font-bold">Driver Location Sender Test</h1>
      <p className="text-sm text-slate-600">Posts random Cairo coordinates for test-driver-1 every 5 seconds.</p>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={startSending}
          className="rounded bg-emerald-600 px-4 py-2 text-white"
          disabled={running}
        >
          Start
        </button>
        <button
          type="button"
          onClick={stopSending}
          className="rounded bg-slate-700 px-4 py-2 text-white"
          disabled={!running}
        >
          Stop
        </button>
      </div>

      <div className="rounded border border-slate-200 p-3 text-sm">
        <p><strong>Status:</strong> {status}</p>
        {lastPayload ? (
          <p>
            <strong>Last payload:</strong> {JSON.stringify(lastPayload)}
          </p>
        ) : null}
      </div>
    </div>
  );
}