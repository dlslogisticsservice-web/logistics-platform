import { connectSocket, getSocketClient } from '@/lib/socket/client';

export const socket = getSocketClient();

export function emitRealtimeEvent(event: string, data: any) {
  const activeSocket = connectSocket();
  activeSocket.emit(event, data);
}
