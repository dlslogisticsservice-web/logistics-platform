import { createServer } from "http";
import { Server } from "socket.io";

const PORT = Number(process.env.SOCKET_PORT || 3000);
const THROTTLE_MS = 1200;
const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];
const allowedOrigins = (process.env.SOCKET_CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const normalizedAllowedOrigins = allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_ALLOWED_ORIGINS;

type DriverLocationPayload = {
  driverId: string;
  lat?: number;
  lng?: number;
  location?: {
    lat?: number;
    lng?: number;
  };
  zoneId?: string;
  routeId?: string;
  timestamp?: string | number;
  trackingId?: string;
  meta?: {
    protocolVersion?: string;
    source?: string;
  };
};

type CanonicalDriverLocationPayload = {
  driverId: string;
  lat: number;
  lng: number;
  location: {
    lat: number;
    lng: number;
  };
  timestamp: string;
  zoneId?: string;
  routeId?: string;
  trackingId?: string;
  meta: {
    protocolVersion: "rt.v1";
    source: string;
    transport: "socket.io";
  };
};

const httpServer = createServer((_, res) => {
  res.writeHead(200);
  res.end("Socket server online");
});

const io = new Server(httpServer, {
  cors: {
    origin: normalizedAllowedOrigins,
    methods: ["GET", "POST"],
  },
});

const lastEmitAtByDriver = new Map<string, number>();
const lastLocationByDriver = new Map<string, { lat: number; lng: number }>();

function shouldBroadcastUpdate(payload: DriverLocationPayload): boolean {
  const lat = Number(payload.location?.lat ?? payload.lat);
  const lng = Number(payload.location?.lng ?? payload.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return false;
  }

  const now = Date.now();
  const lastEmitAt = lastEmitAtByDriver.get(payload.driverId) || 0;
  const lastLocation = lastLocationByDriver.get(payload.driverId);

  const changed =
    !lastLocation ||
    Math.abs(lastLocation.lat - lat) > 0.00001 ||
    Math.abs(lastLocation.lng - lng) > 0.00001;

  if (!changed) {
    return false;
  }

  if (now - lastEmitAt < THROTTLE_MS) {
    return false;
  }

  lastEmitAtByDriver.set(payload.driverId, now);
  lastLocationByDriver.set(payload.driverId, { lat, lng });
  return true;
}

function normalizeTimestamp(value: string | number | undefined): string {
  const asDate = new Date(value ?? Date.now());
  if (!Number.isNaN(asDate.getTime())) {
    return asDate.toISOString();
  }

  return new Date().toISOString();
}

function normalizeIncomingPayload(payload: DriverLocationPayload): CanonicalDriverLocationPayload | null {
  const driverId = String(payload?.driverId || '').trim();
  const lat = Number(payload?.location?.lat ?? payload?.lat);
  const lng = Number(payload?.location?.lng ?? payload?.lng);

  if (!driverId || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return {
    driverId,
    lat,
    lng,
    location: { lat, lng },
    timestamp: normalizeTimestamp(payload.timestamp),
    zoneId: payload.zoneId,
    routeId: payload.routeId,
    trackingId: payload.trackingId,
    meta: {
      protocolVersion: "rt.v1",
      source: payload.meta?.source || "socket-server",
      transport: "socket.io",
    },
  };
}

function broadcastDriverLocation(payload: DriverLocationPayload) {
  const normalizedPayload = normalizeIncomingPayload(payload);
  if (!normalizedPayload) {
    return;
  }

  // New canonical event for tracking clients.
  io.emit("driver:update", normalizedPayload);
  // Backward compatibility with existing listeners.
  io.emit("driver:location:update", normalizedPayload);

  io.to(`driver:${normalizedPayload.driverId}`).emit("driver:update", normalizedPayload);

  io.to(`driver:${normalizedPayload.driverId}`).emit("driver:location:update", normalizedPayload);

  // Legacy channels kept for compatibility while clients migrate.
  io.emit(`location-update-${normalizedPayload.driverId}`, normalizedPayload);
  io.emit("driver-location-update", normalizedPayload);
  io.emit("admin-global-location-update", normalizedPayload);

  if (normalizedPayload.zoneId) {
    io.to(`zone:${normalizedPayload.zoneId}`).emit("zone:driver:update", normalizedPayload);
  }

  if (normalizedPayload.routeId) {
    io.to(`route:${normalizedPayload.routeId}`).emit("route:location:update", normalizedPayload);
  }
}

io.on("connection", (socket) => {
  console.log(`[SocketServer] Connected ${socket.id}`);

  socket.on("join:driver", (driverId: string) => {
    if (!driverId) return;
    socket.join(`driver:${driverId}`);
  });

  socket.on("join:route", (routeId: string) => {
    if (!routeId) return;
    socket.join(`route:${routeId}`);
  });

  socket.on("join:zone", (zoneId: string) => {
    if (!zoneId) return;
    socket.join(`zone:${zoneId}`);
  });

  socket.on("driver:location", (incoming: DriverLocationPayload) => {
    if (!incoming?.driverId) {
      return;
    }

    const normalized = normalizeIncomingPayload(incoming);
    if (!normalized) {
      return;
    }

    if (!shouldBroadcastUpdate(normalized)) {
      return;
    }

    broadcastDriverLocation(normalized);
  });

  // Legacy inbound event kept for backward compatibility.
  socket.on("driver-location-update", (incoming: DriverLocationPayload) => {
    if (!incoming?.driverId) {
      return;
    }

    const normalized = normalizeIncomingPayload(incoming);
    if (!normalized) {
      return;
    }

    if (!shouldBroadcastUpdate(normalized)) {
      return;
    }

    broadcastDriverLocation(normalized);
  });

  socket.on("disconnect", (reason) => {
    console.log(`[SocketServer] Disconnected ${socket.id} (${reason})`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[SocketServer] Listening on http://localhost:${PORT}`);
  console.log(`[SocketServer] Allowed origins: ${normalizedAllowedOrigins.join(", ")}`);
});
