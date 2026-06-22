import { useEffect } from 'react';
import { useConfigStore } from '../store/configStore';
import { useConfigHubRedisPayload } from '../queries/configHub.query';
import { LabelColorEntry } from '../services/configHubService';

export const useConfig = () => {
  const { config, isLoading, isError, getConfigValue } = useConfigStore();
  const { data: redisPayload } = useConfigHubRedisPayload(true);

  useEffect(() => {}, [config, isLoading, isError]);

  return {
    config,
    isLoading,
    isError,
    getConfigValue,
    // Helper function to get human defect types as an array of names
    getHumanDefectTypes: (): string[] => {
      if (redisPayload?.labels) {
        return Object.values(redisPayload.labels);
      }
      return [];
    },
    // Helper function to get defect color by type
    getDefectBackgroundColor: (defectType: string): string => {
      return redisPayload?.labelColors?.[defectType]?.color || '#F443361A';
    },
    // Helper function to get defect text color by type
    getDefectTextColor: (defectType: string): string => {
      return redisPayload?.labelColors?.[defectType]?.textColor || '#F44336';
    },
    // Helper function to get entire defect type config
    getDefectTypeConfig: (defectType: string): LabelColorEntry | undefined => {
      return redisPayload?.labelColors?.[defectType];
    },
  };
};
