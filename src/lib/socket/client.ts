import { logger } from "@/lib/logger";
import { io, type Socket } from "socket.io-client";

type ConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

type StatusListener = (status: ConnectionStatus, details?: string) => void;

const DEFAULT_SOCKET_URL = "ws://localhost:3000";
const SOCKET_RETRY_DELAY_MS = 3000;

function normalizeSocketUrl(rawUrl: string | undefined): string {
  const candidate = String(rawUrl || DEFAULT_SOCKET_URL).trim();

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "ws:") {
      parsed.protocol = "http:";
    } else if (parsed.protocol === "wss:") {
      parsed.protocol = "https:";
    } else if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(`Unsupported socket protocol: ${parsed.protocol}`);
    }

    return parsed.toString().replace(/\/$/, "");
  } catch {
    return "http://localhost:3000";
  }
}

const SOCKET_URL = normalizeSocketUrl(process.env.NEXT_PUBLIC_SOCKET_URL);

let singletonSocket: Socket | null = null;
const statusListeners = new Set<StatusListener>();
let hasLoggedConnectErrorInCycle = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectEnabled = true;

function notifyStatus(status: ConnectionStatus, details?: string) {
  statusListeners.forEach((listener) => {
    try {
      listener(status, details);
    } catch {
      // Ignore listener errors to avoid breaking socket lifecycle.
    }
  });
}

function clearReconnectTimer() {
  if (!reconnectTimer) return;
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
}

function scheduleReconnect(socket: Socket) {
  if (!reconnectEnabled || reconnectTimer || socket.connected) {
    return;
  }

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;

    try {
      if (!socket.connected && !socket.active) {
        notifyStatus("connecting");
        socket.connect();
      }
    } catch (error) {
      if (!hasLoggedConnectErrorInCycle) {
        hasLoggedConnectErrorInCycle = true;
        logger.warn("Socket reconnect scheduling failed", {
          socketUrl: SOCKET_URL,
          error: error instanceof Error ? error.message : String(error),
        });
        notifyStatus("error", error instanceof Error ? error.message : String(error));
      }

      scheduleReconnect(socket);
    }
  }, SOCKET_RETRY_DELAY_MS);
}

function configureSocket(socket: Socket) {
  socket.on("connect", () => {
    clearReconnectTimer();
    reconnectEnabled = true;
    hasLoggedConnectErrorInCycle = false;
    logger.info("Socket connected", { socketUrl: SOCKET_URL, socketId: socket.id });
    notifyStatus("connected");
  });

  socket.on("disconnect", (reason) => {
    logger.warn("Socket disconnected", { socketUrl: SOCKET_URL, reason });
    notifyStatus("disconnected", reason);
    if (reconnectEnabled && reason !== "io client disconnect") {
      scheduleReconnect(socket);
    }
  });

  socket.on("connect_error", (error: Error) => {
    if (!hasLoggedConnectErrorInCycle) {
      hasLoggedConnectErrorInCycle = true;
      logger.warn("Socket connection error", {
        socketUrl: SOCKET_URL,
        error: error.message,
      });
      notifyStatus("error", error.message);
    } else {
      notifyStatus("disconnected", error.message);
    }

    scheduleReconnect(socket);
  });
}

export function getSocketClient(): Socket {
  if (singletonSocket) {
    return singletonSocket;
  }

  singletonSocket = io(SOCKET_URL, {
    autoConnect: false,
    transports: ["websocket"],
    timeout: SOCKET_RETRY_DELAY_MS,
    reconnection: false,
  });

  configureSocket(singletonSocket);
  return singletonSocket;
}

export function connectSocket(): Socket {
  try {
    const socket = getSocketClient();
    reconnectEnabled = true;

    if (!socket.connected && !socket.active) {
      notifyStatus("connecting");
      socket.connect();
    }

    return socket;
  } catch (error) {
    if (!hasLoggedConnectErrorInCycle) {
      hasLoggedConnectErrorInCycle = true;
      logger.warn("Socket connect failed", {
        socketUrl: SOCKET_URL,
        error: error instanceof Error ? error.message : String(error),
      });
      notifyStatus("error", error instanceof Error ? error.message : String(error));
    } else {
      notifyStatus("disconnected");
    }

    const socket = getSocketClient();
    scheduleReconnect(socket);
    return socket;
  }
}

export function disconnectSocket(): void {
  if (!singletonSocket) return;
  clearReconnectTimer();
  reconnectEnabled = false;
  singletonSocket.disconnect();
}

export function onSocketStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

export type { ConnectionStatus };
