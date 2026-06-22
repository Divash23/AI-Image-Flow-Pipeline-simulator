import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  authPolicyService,
  PasswordPolicy,
} from '../services/authPolicyService';

export const authPolicyKeys = {
  all: ['authPolicy'] as const,
  password: () => [...authPolicyKeys.all, 'password'] as const,
};

export const usePasswordPolicy = () => {
  return useQuery({
    queryKey: authPolicyKeys.password(),
    queryFn: () => authPolicyService.getPasswordPolicy(),
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
};

export const useUpdatePasswordPolicy = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (policy: Partial<PasswordPolicy>) =>
      authPolicyService.updatePasswordPolicy(policy),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authPolicyKeys.password() });
    },
  });
};
