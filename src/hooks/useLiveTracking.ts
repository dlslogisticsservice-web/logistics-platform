import { useCallback, useEffect, useRef, useState } from 'react';
import { connectSocket, getSocketClient, onSocketStatus, type ConnectionStatus } from '@/lib/socket/client';
import { safeFetchJson } from '@/lib/http/safeFetch';
import { logger } from '@/lib/logger';

export interface DriverLiveState {
  driverId: string;
  location: { lat: number; lng: number };
  timestamp: string;
}

type TrackingApiDriver = {
  id: string;
  location: { lat: number; lng: number; createdAt?: string } | null;
};

type TrackingApiResponse = {
  drivers: TrackingApiDriver[];
};

type RealtimeDriverLocationPayload = {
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

type LiveTrackingOptions = {
  enablePollingFallback?: boolean;
  pollingIntervalMs?: number;
};

function normalizeRealtimeTimestamp(value: string | number | undefined): string {
  const parsed = new Date(value ?? Date.now());
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return new Date().toISOString();
}

export function useLiveTracking(zoneId?: string, routeId?: string, options?: LiveTrackingOptions) {
  const [liveDrivers, setLiveDrivers] = useState<Record<string, DriverLiveState>>({});
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const lastTimestampByDriverRef = useRef<Record<string, number>>({});

  const enablePollingFallback = options?.enablePollingFallback ?? true;
  const pollingIntervalMs = options?.pollingIntervalMs ?? 12_000;

  const mergeDriverUpdates = useCallback((updates: Record<string, DriverLiveState>) => {
    if (!updates || Object.keys(updates).length === 0) {
      return;
    }

    const accepted: Record<string, DriverLiveState> = {};

    for (const [driverId, update] of Object.entries(updates)) {
      if (!driverId || !update) continue;

      const parsedTimestamp = Number(new Date(update.timestamp).getTime());
      const nextTs = Number.isFinite(parsedTimestamp) ? parsedTimestamp : Date.now();
      const prevTs = lastTimestampByDriverRef.current[driverId] ?? 0;

      // Reject stale or duplicate coordinates to keep fallback/socket merges monotonic.
      if (nextTs <= prevTs) {
        continue;
      }

      lastTimestampByDriverRef.current[driverId] = nextTs;
      accepted[driverId] = {
        ...update,
        timestamp: new Date(nextTs).toISOString(),
      };
    }

    if (Object.keys(accepted).length === 0) {
      return;
    }

    setLiveDrivers((prev) => ({
      ...prev,
      ...accepted,
    }));
  }, []);

  useEffect(() => {
    if (!enablePollingFallback) return;
    if (status !== 'disconnected' && status !== 'error') return;

    let active = true;
    let authBlocked = false;
    let intervalId: number | null = null;

    const stopPolling = () => {
      authBlocked = true;
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const fetchTrackingFallback = async () => {
      if (authBlocked) {
        return;
      }

      const result = await safeFetchJson<TrackingApiResponse>(
        '/api/tracking',
        { cache: 'no-store', credentials: 'same-origin' },
        { drivers: [] },
        'useLiveTracking.pollFallback'
      );

      if (!active) return;
      if (!result.ok) {
        logger.warn('Polling fallback failed for live tracking', {
          reason: result.error,
        });
        if (result.status === 401 || result.status === 403) {
          stopPolling();
          return;
        }
      }

      const next: Record<string, DriverLiveState> = {};
      for (const driver of result.data.drivers || []) {
        const lat = Number(driver?.location?.lat);
        const lng = Number(driver?.location?.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !driver?.id) continue;

        next[driver.id] = {
          driverId: driver.id,
          location: { lat, lng },
          timestamp: driver.location?.createdAt || new Date().toISOString(),
        };
      }

      mergeDriverUpdates(next);
    };

    void fetchTrackingFallback();
    intervalId = window.setInterval(() => {
      if (!authBlocked) {
        void fetchTrackingFallback();
      }
    }, pollingIntervalMs);

    return () => {
      active = false;
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [enablePollingFallback, mergeDriverUpdates, pollingIntervalMs, status]);

  useEffect(() => {
    const activeSocket = connectSocket();
    setStatus(activeSocket.connected ? 'connected' : 'connecting');
    const removeStatusListener = onSocketStatus((nextStatus) => {
      setStatus(nextStatus);
    });

    const joinRooms = () => {
      if (zoneId) activeSocket.emit('join:zone', zoneId);
      if (routeId) activeSocket.emit('join:route', routeId);
    };

    activeSocket.on('connect', joinRooms);
    if (activeSocket.connected) {
      joinRooms();
    }

    const updateQueue: Record<string, DriverLiveState> = {};
    let debounceTimer: number | null = null;

    const flushUpdates = () => {
      mergeDriverUpdates(updateQueue);
      // Clear queue
      for (const key in updateQueue) delete updateQueue[key];
      debounceTimer = null;
    };

    const onDriverLocationUpdate = (payload: RealtimeDriverLocationPayload) => {
      const driverId = String(payload?.driverId || '').trim();
      const lat = Number(payload?.location?.lat ?? payload?.lat);
      const lng = Number(payload?.location?.lng ?? payload?.lng);

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !driverId) {
        logger.warn('Skipping malformed socket payload', { payload: payload || null });
        return;
      }

      updateQueue[driverId] = {
        driverId,
        location: { lat, lng },
        timestamp: normalizeRealtimeTimestamp(payload?.timestamp),
      };

      if (!debounceTimer) {
        debounceTimer = window.setTimeout(flushUpdates, 500); // Batch updates every 500ms
      }
    };

    activeSocket.on('driver:update', onDriverLocationUpdate);
    activeSocket.on('driver:location:update', onDriverLocationUpdate);

    return () => {
      removeStatusListener();
      activeSocket.off('connect', joinRooms);
      activeSocket.off('driver:update', onDriverLocationUpdate);
      activeSocket.off('driver:location:update', onDriverLocationUpdate);
      if (debounceTimer) window.clearTimeout(debounceTimer);
    };
  }, [mergeDriverUpdates, routeId, zoneId]);

  return {
    socket: getSocketClient(),
    liveDrivers,
    status,
    connected: status === 'connected',
  };
}
