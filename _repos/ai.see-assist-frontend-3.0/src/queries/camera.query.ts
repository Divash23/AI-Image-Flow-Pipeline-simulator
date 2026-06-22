import { useQuery } from '@tanstack/react-query';
import {
  getCameraIds,
  getCameraSettingsById,
  CameraSettings,
} from '../services/cameraService';

// Query key factory
export const cameraKeys = {
  all: ['camera'] as const,
  ids: () => [...cameraKeys.all, 'ids'] as const,
  settings: () => [...cameraKeys.all, 'settings'] as const,
  setting: (id: string) => [...cameraKeys.settings(), id] as const,
  allSettings: (ids: string[]) => [...cameraKeys.settings(), { ids }] as const,
};

// Hooks
export const useCameraIds = () => {
  return useQuery({
    queryKey: cameraKeys.ids(),
    queryFn: getCameraIds,
    refetchOnWindowFocus: false,
  });
};

export const useCameraSettings = (cameraId: string) => {
  return useQuery({
    queryKey: cameraKeys.setting(cameraId),
    queryFn: () => getCameraSettingsById(cameraId),
    enabled: !!cameraId,
    refetchOnWindowFocus: false,
  });
};

export const useAllCameraSettings = (cameraIds: string[], enabled = true) => {
  return useQuery<Array<{ cameraId: string; settings: CameraSettings }>>({
    queryKey: cameraKeys.allSettings(cameraIds),
    queryFn: async () => {
      const settings: Array<{ cameraId: string; settings: CameraSettings }> =
        [];
      for (const id of cameraIds) {
        try {
          const settingsData = await getCameraSettingsById(id);
          settings.push({ cameraId: id, settings: settingsData });
        } catch (error) {
          console.error(`Failed to fetch settings for camera ${id}:`, error);
        }
      }
      return settings;
    },
    enabled: enabled && cameraIds.length > 0,
    refetchOnWindowFocus: false,
  });
};
