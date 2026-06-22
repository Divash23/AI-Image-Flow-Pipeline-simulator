import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useFeatureFlagsStore } from '../store/featureFlagsStore';
import { useSocketStore } from '../store/socketStore';
import {
  initComponentResultsSocketSubscriptions,
  cleanupComponentResultsSocketSubscriptions,
} from '../store/componentResultsStore';

interface StoreSocketProviderProps {
  children: React.ReactNode;
}

/**
 * Single owner of the socket lifecycle.
 * Initializes and disconnects the socket based on auth state.
 * All other components use useSocket() as a pure state accessor.
 */
export function StoreSocketProvider({ children }: StoreSocketProviderProps) {
  const { token } = useAuthStore();
  const { flags } = useFeatureFlagsStore();
  const { isConnected, initialize, disconnect } = useSocketStore();

  const isAuthEnabled = flags?.assist?.authentication ?? false;

  // Manage socket connection based on auth state
  useEffect(() => {
    if (token || !isAuthEnabled) {
      initialize();
    } else {
      disconnect();
    }
  }, [token, isAuthEnabled, initialize, disconnect]);

  // Manage store subscriptions based on connection state
  useEffect(() => {
    if (isConnected) {
      initComponentResultsSocketSubscriptions();
    }
    return () => {
      cleanupComponentResultsSocketSubscriptions();
    };
  }, [isConnected]);

  // eslint-disable-next-line react/jsx-no-useless-fragment
  return <>{children}</>;
}
