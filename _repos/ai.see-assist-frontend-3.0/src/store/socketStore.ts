import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import { useConfigStore } from './configStore';
import { useAuthStore } from './authStore';

export type SocketSubscription<T = unknown> = {
  event: string;
  handler: (data: T) => void;
};

interface SocketState {
  socket: Socket | null;
  isConnected: boolean;
  isInitialized: boolean;
}

interface SocketActions {
  initialize: () => Promise<void>;
  disconnect: () => void;
  subscribe: <T = unknown>(
    subscriptions: SocketSubscription<T>[]
  ) => () => void;
  emit: <T = unknown>(event: string, data?: T) => void;
}

type SocketStore = SocketState & SocketActions;

export const useSocketStore = create<SocketStore>((set, get) => ({
  socket: null,
  isConnected: false,
  isInitialized: false,

  initialize: async () => {
    const { socket: existingSocket, isInitialized } = get();

    // Disconnect existing socket if reinitializing
    if (isInitialized && existingSocket) {
      return;
    }

    // Disconnect existing socket if reinitializing
    if (existingSocket) {
      existingSocket.disconnect();
      set({ socket: null, isConnected: false });
    }

    try {
      const { url, path } = await useConfigStore
        .getState()
        .getSocketConnectionConfig();

      const newSocket = io(url, {
        path,
        auth: cb => {
          // Fetch fresh token from store on each connection/reconnection
          const currentToken = useAuthStore.getState().token;
          cb({ token: currentToken || undefined });
        },
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      });

      newSocket.on('connect', () => {
        console.log('[Socket] Connected');
        set({ isConnected: true });
      });

      newSocket.on('connect_error', error => {
        console.error('[Socket] Connection error:', error.message);
        set({ isConnected: false });
        // If unauthorized, disconnect to avoid spam
        if (error.message.includes('UNAUTHORIZED')) {
          newSocket.disconnect();
        }
      });

      newSocket.on('disconnect', reason => {
        console.log('[Socket] Disconnected:', reason);
        set({ isConnected: false });
      });

      set({ socket: newSocket, isInitialized: true });
      console.log('[Socket] Initialized with auth');
    } catch (error) {
      console.error('[Socket] Failed to initialize:', error);
    }
  },

  disconnect: () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false, isInitialized: false });
    }
  },

  subscribe: <T = unknown>(subscriptions: SocketSubscription<T>[]) => {
    const { socket } = get();
    if (!socket) {
      console.error('[Socket] Not initialized, cannot subscribe');
      return () => {};
    }

    subscriptions.forEach(({ event, handler }) => {
      socket.on(event, handler as (...args: unknown[]) => void);
    });

    return () => {
      subscriptions.forEach(({ event, handler }) => {
        socket.off(event, handler as (...args: unknown[]) => void);
      });
    };
  },

  emit: <T = unknown>(event: string, data?: T) => {
    const { socket } = get();
    if (!socket) {
      console.error('[Socket] Not initialized, cannot emit');
      return;
    }
    socket.emit(event, data);
  },
}));
