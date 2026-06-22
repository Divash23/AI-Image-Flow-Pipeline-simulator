import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ConfigHubService,
  RedisPayload,
  SetSourceRequest,
} from '../services/configHubService';

export const configHubKeys = {
  all: ['configHub'] as const,
  status: () => [...configHubKeys.all, 'status'] as const,
  source: () => [...configHubKeys.all, 'source'] as const,
  projects: () => [...configHubKeys.all, 'projects'] as const,
  models: () => [...configHubKeys.all, 'models'] as const,
  redisPayload: () => [...configHubKeys.all, 'redisPayload'] as const,
  hiddenLabels: () => [...configHubKeys.all, 'hiddenLabels'] as const,
};

export const useConfigHubStatus = () => {
  return useQuery({
    queryKey: configHubKeys.status(),
    queryFn: () => ConfigHubService.getStatus(),
    refetchOnWindowFocus: false,
    refetchInterval: 30000,
    retry: false,
  });
};

export const useConfigHubSource = () => {
  return useQuery({
    queryKey: configHubKeys.source(),
    queryFn: () => ConfigHubService.getSource(),
    refetchOnWindowFocus: false,
  });
};

export const useSetSource = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SetSourceRequest) => ConfigHubService.setSource(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: configHubKeys.source() });
      queryClient.invalidateQueries({ queryKey: configHubKeys.status() });
      queryClient.invalidateQueries({ queryKey: configHubKeys.projects() });
      queryClient.invalidateQueries({ queryKey: configHubKeys.models() });
      queryClient.invalidateQueries({ queryKey: configHubKeys.hiddenLabels() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

export const useTriggerRefetch = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => ConfigHubService.triggerRefetch(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: configHubKeys.status() });
      queryClient.invalidateQueries({ queryKey: configHubKeys.hiddenLabels() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

export const useConfigHubProjects = (enabled = false) => {
  return useQuery({
    queryKey: configHubKeys.projects(),
    queryFn: () => ConfigHubService.getProjects(),
    enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useConfigHubModels = (enabled = false) => {
  return useQuery({
    queryKey: configHubKeys.models(),
    queryFn: () => ConfigHubService.getModels(),
    enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useConfigHubRedisPayload = (enabled = false) => {
  return useQuery<RedisPayload>({
    queryKey: configHubKeys.redisPayload(),
    queryFn: () => ConfigHubService.getRedisPayload(),
    enabled,
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useSetLabels = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (labels: Record<string, string>) =>
      ConfigHubService.setLabels(labels),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: configHubKeys.redisPayload() });
      queryClient.invalidateQueries({ queryKey: configHubKeys.status() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

export const useHiddenLabels = () => {
  return useQuery<string[]>({
    queryKey: configHubKeys.hiddenLabels(),
    queryFn: () => ConfigHubService.getHiddenLabels(),
    refetchOnWindowFocus: false,
    retry: false,
  });
};

export const useSetHiddenLabels = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (hiddenLabels: string[]) =>
      ConfigHubService.setHiddenLabels(hiddenLabels),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: configHubKeys.hiddenLabels(),
      });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};
