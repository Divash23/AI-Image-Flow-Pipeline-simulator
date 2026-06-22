import { getApiClient } from '../api/apiClient';

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireDigit: boolean;
  requireSpecialChar: boolean;
}

export const authPolicyService = {
  async getPasswordPolicy(): Promise<PasswordPolicy> {
    const api = await getApiClient();
    const response = await api.get<PasswordPolicy>('/auth/password-policy');
    return response.data;
  },

  async updatePasswordPolicy(
    policy: Partial<PasswordPolicy>
  ): Promise<PasswordPolicy> {
    const api = await getApiClient();
    const response = await api.patch<PasswordPolicy>(
      '/auth/password-policy',
      policy
    );
    return response.data;
  },
};
