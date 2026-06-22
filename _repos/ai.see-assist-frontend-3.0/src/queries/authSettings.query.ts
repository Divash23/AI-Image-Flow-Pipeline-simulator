import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  authSettingsService,
  AuthSettings,
} from '../services/authSettingsService';

export const authSettingsKeys = {
  all: ['authSettings'] as const,
  settings: () => [...authSettingsKeys.all, 'settings'] as const,
};

export const useAuthSettings = () => {
  return useQuery({
    queryKey: authSettingsKeys.settings(),
    queryFn: () => authSettingsService.getSettings(),
    staleTime: 60 * 1000, // Cache for 1 minute
  });
};

export const useUpdateAuthSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: Partial<AuthSettings>) =>
      authSettingsService.updateSettings(settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authSettingsKeys.settings() });
    },
  });
};
