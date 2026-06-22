import { getApiClient } from '../api/apiClient';

export interface AuthSettings {
  sessionTimeoutMinutes: number;
}

export const authSettingsService = {
  async getSettings(): Promise<AuthSettings> {
    const api = await getApiClient();
    const response = await api.get<AuthSettings>('/auth/settings');
    return response.data;
  },

  async updateSettings(settings: Partial<AuthSettings>): Promise<AuthSettings> {
    const api = await getApiClient();
    const response = await api.patch<AuthSettings>('/auth/settings', settings);
    return response.data;
  },
};
