import { useSocketStore, SocketSubscription } from '../store/socketStore';

// Re-export the type for consumers
export type { SocketSubscription };

/**
 * Hook for accessing the shared socket instance.
 * Socket lifecycle (initialize/disconnect) is managed exclusively by StoreSocketProvider.
 * This hook is a pure state accessor — it does NOT trigger initialization.
 */
export const useSocket = () => {
  const { socket, isConnected, subscribe, emit } = useSocketStore();

  return {
    socket,
    isConnected,
    subscribe,
    emit,
  };
};
