import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  SettingsService,
  UpdateThresholdRequest,
  AzureStorageConfigSaveRequest,
  AzureConnectionTestRequest,
} from '../services/settingsService';

// Query key factory
export const settingsKeys = {
  all: ['settings'] as const,
  thresholdConfig: () => [...settingsKeys.all, 'thresholdConfig'] as const,
  azureConfig: () => [...settingsKeys.all, 'azureConfig'] as const,
  storageMode: () => [...settingsKeys.all, 'storageMode'] as const,
  uploadMode: () => [...settingsKeys.all, 'uploadMode'] as const,
};

// ============================================
// Threshold Configuration Hooks
// ============================================

/**
 * Hook to fetch all defect class threshold configurations
 */
export const useThresholdConfig = () => {
  return useQuery({
    queryKey: settingsKeys.thresholdConfig(),
    queryFn: () => SettingsService.getThresholdConfig(),
    refetchOnWindowFocus: false,
  });
};

/**
 * Hook to update threshold for a specific defect class
 */
export const useUpdateThreshold = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      defectClass,
      data,
    }: {
      defectClass: string;
      data: UpdateThresholdRequest;
    }) => SettingsService.updateThreshold(defectClass, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: settingsKeys.thresholdConfig(),
      });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

// ============================================
// Azure Storage Hooks
// ============================================

export const useAzureConfig = () => {
  return useQuery({
    queryKey: settingsKeys.azureConfig(),
    queryFn: () => SettingsService.getAzureConfig(),
    refetchOnWindowFocus: false,
  });
};

export const useSaveAzureConfig = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: AzureStorageConfigSaveRequest) =>
      SettingsService.saveAzureConfig(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.azureConfig() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

export const useTestAzureConnection = (callbacks?: {
  onSuccess?: (result: { success: boolean; message: string }) => void;
  onError?: (error: unknown) => void;
}) => {
  return useMutation({
    mutationFn: (data: AzureConnectionTestRequest) =>
      SettingsService.testAzureConnection(data),
    onSuccess: callbacks?.onSuccess,
    onError: callbacks?.onError,
  });
};

export const useStorageMode = () => {
  return useQuery({
    queryKey: settingsKeys.storageMode(),
    queryFn: () => SettingsService.getStorageMode(),
    refetchOnWindowFocus: false,
  });
};

export const useSetStorageMode = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mode: 'local' | 'azure') =>
      SettingsService.setStorageMode(mode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.storageMode() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

/**
 * Hook to remove the admin override for a specific defect class
 */
export const useResetThreshold = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (defectClass: string) =>
      SettingsService.resetThreshold(defectClass),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: settingsKeys.thresholdConfig(),
      });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

// ============================================
// Upload Mode Hooks
// ============================================

export const useUploadMode = () => {
  return useQuery({
    queryKey: settingsKeys.uploadMode(),
    queryFn: () => SettingsService.getUploadMode(),
    refetchOnWindowFocus: false,
  });
};

export const useSetUploadMode = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mode: 'instant' | 'deferred') =>
      SettingsService.setUploadMode(mode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.uploadMode() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};
