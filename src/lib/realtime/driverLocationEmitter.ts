import { io, type Socket } from "socket.io-client";

type EmitDriverLocationInput = {
  driverId: string;
  lat: number;
  lng: number;
  zoneId?: string;
  routeId?: string;
};

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3000";

let emitterSocket: Socket | null = null;

function getEmitterSocket(): Socket {
  if (emitterSocket) {
    return emitterSocket;
  }

  emitterSocket = io(SOCKET_URL, {
    transports: ["websocket"],
    autoConnect: false,
    reconnection: true,
    timeout: 1500,
  });

  return emitterSocket;
}

export function emitDriverLocationUpdate(input: EmitDriverLocationInput): void {
  try {
    if (!input?.driverId || !Number.isFinite(input.lat) || !Number.isFinite(input.lng)) {
      return;
    }

    const socket = getEmitterSocket();
    if (!socket.connected) {
      socket.connect();
    }

    socket.emit("driver:location", {
      driverId: input.driverId,
      lat: input.lat,
      lng: input.lng,
      zoneId: input.zoneId,
      routeId: input.routeId,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Never let realtime emitter break API writes.
  }
}
