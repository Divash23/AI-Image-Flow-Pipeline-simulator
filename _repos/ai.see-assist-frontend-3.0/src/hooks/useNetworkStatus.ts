import {
  useQuery,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query';
import { NetworkStatus } from '../types/networkTypes';
import { checkNetworkStatus } from '../services/networkService';

// This key can be used to invalidate/refetch the network status
export const NETWORK_STATUS_KEY = ['networkStatus'];

/**
 * Hook to fetch and manage network status data
 * @param options - Optional useQuery options to override defaults
 * @returns UseQueryResult with network status data
 */
export const useNetworkStatus = (
  options?: Omit<
    UseQueryOptions<
      NetworkStatus,
      Error,
      NetworkStatus,
      typeof NETWORK_STATUS_KEY
    >,
    'queryKey' | 'queryFn'
  >
): UseQueryResult<NetworkStatus, Error> => {
  return useQuery<
    NetworkStatus,
    Error,
    NetworkStatus,
    typeof NETWORK_STATUS_KEY
  >({
    queryKey: NETWORK_STATUS_KEY,
    queryFn: checkNetworkStatus,
    // Default refetch interval of 20 seconds
    refetchInterval: 20000,
    // Allow customization via options parameter
    ...options,
  });
};
