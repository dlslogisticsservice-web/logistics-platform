import { useEffect, useState } from 'react';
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

type LiveTrackingOptions = {
  enablePollingFallback?: boolean;
  pollingIntervalMs?: number;
};

export function useLiveTracking(zoneId?: string, routeId?: string, options?: LiveTrackingOptions) {
  const [liveDrivers, setLiveDrivers] = useState<Record<string, DriverLiveState>>({});
  const [status, setStatus] = useState<ConnectionStatus>('connecting');

  const enablePollingFallback = options?.enablePollingFallback ?? true;
  const pollingIntervalMs = options?.pollingIntervalMs ?? 12_000;

  useEffect(() => {
    if (!enablePollingFallback || status === 'connected') return;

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

      setLiveDrivers((prev) => ({
        ...prev,
        ...next,
      }));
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
  }, [enablePollingFallback, pollingIntervalMs, status]);

  useEffect(() => {
    const activeSocket = connectSocket();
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
      setLiveDrivers((prev) => ({
        ...prev,
        ...updateQueue,
      }));
      // Clear queue
      for (const key in updateQueue) delete updateQueue[key];
      debounceTimer = null;
    };

    const onDriverLocationUpdate = (data: DriverLiveState) => {
      const lat = Number(data?.location?.lat);
      const lng = Number(data?.location?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !data?.driverId) {
        logger.warn('Skipping malformed socket payload', { payload: data || null });
        return;
      }

      updateQueue[data.driverId] = {
        driverId: data.driverId,
        location: { lat, lng },
        timestamp: data.timestamp || new Date().toISOString(),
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
  }, [zoneId, routeId]);

  return {
    socket: getSocketClient(),
    liveDrivers,
    status,
    connected: status === 'connected',
  };
}
