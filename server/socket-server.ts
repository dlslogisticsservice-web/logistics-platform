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
  lat: number;
  lng: number;
  zoneId?: string;
  routeId?: string;
  timestamp?: string;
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
  const now = Date.now();
  const lastEmitAt = lastEmitAtByDriver.get(payload.driverId) || 0;
  const lastLocation = lastLocationByDriver.get(payload.driverId);

  const changed =
    !lastLocation ||
    Math.abs(lastLocation.lat - payload.lat) > 0.00001 ||
    Math.abs(lastLocation.lng - payload.lng) > 0.00001;

  if (!changed) {
    return false;
  }

  if (now - lastEmitAt < THROTTLE_MS) {
    return false;
  }

  lastEmitAtByDriver.set(payload.driverId, now);
  lastLocationByDriver.set(payload.driverId, { lat: payload.lat, lng: payload.lng });
  return true;
}

function broadcastDriverLocation(payload: DriverLocationPayload) {
  const normalized: DriverLocationPayload = {
    ...payload,
    timestamp: payload.timestamp || new Date().toISOString(),
  };

  const normalizedPayload = {
    driverId: normalized.driverId,
    location: {
      lat: normalized.lat,
      lng: normalized.lng,
    },
    timestamp: normalized.timestamp,
    zoneId: normalized.zoneId,
    routeId: normalized.routeId,
  };

  // New canonical event for tracking clients.
  io.emit("driver:update", normalizedPayload);
  // Backward compatibility with existing listeners.
  io.emit("driver:location:update", normalizedPayload);

  io.to(`driver:${normalized.driverId}`).emit("driver:update", {
    driverId: normalized.driverId,
    location: {
      lat: normalized.lat,
      lng: normalized.lng,
    },
    timestamp: normalized.timestamp,
  });

  io.to(`driver:${normalized.driverId}`).emit("driver:location:update", {
    driverId: normalized.driverId,
    location: {
      lat: normalized.lat,
      lng: normalized.lng,
    },
    timestamp: normalized.timestamp,
  });

  if (normalized.zoneId) {
    io.to(`zone:${normalized.zoneId}`).emit("zone:driver:update", {
      driverId: normalized.driverId,
      location: {
        lat: normalized.lat,
        lng: normalized.lng,
      },
      timestamp: normalized.timestamp,
    });
  }

  if (normalized.routeId) {
    io.to(`route:${normalized.routeId}`).emit("route:location:update", {
      driverId: normalized.driverId,
      location: {
        lat: normalized.lat,
        lng: normalized.lng,
      },
      timestamp: normalized.timestamp,
    });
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
    if (!incoming?.driverId || !Number.isFinite(incoming?.lat) || !Number.isFinite(incoming?.lng)) {
      return;
    }

    if (!shouldBroadcastUpdate(incoming)) {
      return;
    }

    broadcastDriverLocation(incoming);
  });

  socket.on("disconnect", (reason) => {
    console.log(`[SocketServer] Disconnected ${socket.id} (${reason})`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[SocketServer] Listening on http://localhost:${PORT}`);
  console.log(`[SocketServer] Allowed origins: ${normalizedAllowedOrigins.join(", ")}`);
});
