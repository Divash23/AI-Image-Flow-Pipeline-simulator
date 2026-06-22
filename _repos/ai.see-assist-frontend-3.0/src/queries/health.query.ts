import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import { useConfigStore } from '../store/configStore';
import { HEALTHCHECK } from '../constants/constants';

// Query key factory
export const healthKeys = {
  all: ['health'] as const,
  check: () => [HEALTHCHECK] as const,
  engine: () => ['health', 'engine'] as const,
};

// API function
export const getHealthCheck = async () => {
  const backendUrl = await useConfigStore.getState().getBackendUrl();
  const response = await axios.get<{ status: string }>(`${backendUrl}/health`);
  return response.data;
};

export const getEngineStatus = async () => {
  const backendUrl = await useConfigStore.getState().getBackendUrl();
  const response = await axios.get<{ status: string; process_id?: string }>(
    `${backendUrl}/health/engine`
  );
  return response.data;
};

// Hook
export const useHealthCheck = () => {
  return useQuery({
    queryKey: healthKeys.check(),
    queryFn: getHealthCheck,
    refetchOnWindowFocus: false,
  });
};

export const useEngineStatus = () => {
  return useQuery({
    queryKey: healthKeys.engine(),
    queryFn: getEngineStatus,
    refetchOnWindowFocus: false,
    refetchInterval: 30000,
  });
};
