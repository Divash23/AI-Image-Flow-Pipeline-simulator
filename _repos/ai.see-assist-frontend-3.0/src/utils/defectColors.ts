import { useConfigStore } from '../store/configStore';
import { QueryClient } from '@tanstack/react-query';
import { configHubKeys } from '../queries/configHub.query';
import { RedisPayload } from '../services/configHubService';

// Shared query client reference — set by the app on startup
let _queryClient: QueryClient | null = null;

export const setDefectColorsQueryClient = (qc: QueryClient) => {
  _queryClient = qc;
};

const getRedisPayload = (): RedisPayload | undefined => {
  if (_queryClient) {
    return _queryClient.getQueryData<RedisPayload>(
      configHubKeys.redisPayload()
    );
  }
  return undefined;
};

export const getDefectBackgroundColor = (defectType: string): string => {
  const payload = getRedisPayload();
  return payload?.labelColors?.[defectType]?.color || '#F443361A';
};

export const getDefectTextColor = (defectType: string): string => {
  const payload = getRedisPayload();
  return payload?.labelColors?.[defectType]?.textColor || '#F44336';
};

export const getLabelLineWidth = (): number => {
  const configStore = useConfigStore.getState();
  const lineWidth = configStore.getConfigValue('VITE_LABEL_LINE_WIDTH');
  return lineWidth ? parseInt(lineWidth as string, 10) : 2;
};
