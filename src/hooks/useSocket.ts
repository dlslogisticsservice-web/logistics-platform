'use client';

import { useEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { connectSocket, getSocketClient, onSocketStatus, type ConnectionStatus } from '@/lib/socket/client';

export const useSocket = () => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');

  useEffect(() => {
    const socketIo = connectSocket();
    const removeStatusListener = onSocketStatus((nextStatus) => {
      setStatus(nextStatus);
    });

    setSocket(socketIo);

    return () => {
      removeStatusListener();
    };
  }, []);

  return {
    socket: socket ?? getSocketClient(),
    status,
    connected: status === 'connected',
  };
};
