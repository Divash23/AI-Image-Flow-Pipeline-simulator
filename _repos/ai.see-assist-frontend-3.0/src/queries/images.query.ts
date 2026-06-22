import { io } from 'socket.io-client';
import { useQuery } from '@tanstack/react-query';
import { HEALTHCHECK } from '../constants/constants';
import { useConfigStore } from '../store/configStore';

// Create socket dynamically to ensure backend URL is available
const getSocket = async () => {
  const { url, path } = await useConfigStore
    .getState()
    .getSocketConnectionConfig();
  return io(url, { path });
};

// Query keys
export const imagesKeys = {
  all: ['images'] as const,
  healthcheck: () => [...imagesKeys.all, 'healthcheck'] as const,
};

// Hooks
export const useHealthcheck = () => {
  return useQuery({
    queryKey: imagesKeys.healthcheck(),
    queryFn: async () => {
      const socket = await getSocket();
      return new Promise<boolean>(resolve => {
        socket.emit(HEALTHCHECK, {}, (response: { success: boolean }) => {
          resolve(response.success);
          socket.disconnect();
        });
      });
    },
    staleTime: 1000 * 60, // 1 minute
    refetchOnWindowFocus: false,
  });
};
