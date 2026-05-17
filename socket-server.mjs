import { createServer } from 'http';
import { Server } from 'socket.io';

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: "*", // Adjust for production
    methods: ["GET", "POST"]
  }
});

// A temporary in-memory store for driver live locations
const driverLocations = new Map();

function normalizeTimestamp(value) {
  const parsed = new Date(value ?? Date.now());
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  return new Date().toISOString();
}

function normalizePayload(data) {
  const driverId = String(data?.driverId ?? '').trim();
  const lat = Number(data?.location?.lat ?? data?.lat);
  const lng = Number(data?.location?.lng ?? data?.lng);

  if (!driverId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return {
    driverId,
    lat,
    lng,
    location: { lat, lng },
    timestamp: normalizeTimestamp(data?.timestamp),
    zoneId: data?.zoneId,
    routeId: data?.routeId,
    trackingId: data?.trackingId,
    meta: {
      protocolVersion: 'rt.v1',
      source: data?.meta?.source || 'socket-server-legacy',
      transport: 'socket.io',
    },
  };
}

function broadcastLocation(payload) {
  driverLocations.set(payload.driverId, payload);

  // Canonical events
  io.emit('driver:update', payload);
  io.emit('driver:location:update', payload);

  // Legacy events kept for compatibility.
  io.emit(`location-update-${payload.driverId}`, payload);
  io.emit('driver-location-update', payload);
  io.emit('admin-global-location-update', payload);
}

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Driver emits their location
  socket.on('driver-location-update', (data) => {
    const payload = normalizePayload(data);
    if (!payload) return;
    broadcastLocation(payload);
  });

  // Canonical inbound event support.
  socket.on('driver:location', (data) => {
    const payload = normalizePayload(data);
    if (!payload) return;
    broadcastLocation(payload);
  });

  // Client requests initial known status
  socket.on('request-driver-status', (driverId) => {
     const loc = driverLocations.get(driverId);
     if (loc) {
        socket.emit('driver:update', loc);
        socket.emit('driver:location:update', loc);
        socket.emit(`location-update-${driverId}`, loc);
     }
  });

  // Global Admin pulls all active driver pings
  socket.on('request-all-locations', () => {
     socket.emit('all-active-locations', Array.from(driverLocations.values()));
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

const PORT = 3000;
httpServer.listen(PORT, () => {
  console.log(`🚀 Dedicated Socket.IO Server running on port ${PORT}`);
});
