import axios from 'axios';
import { useConfigStore } from '../store/configStore';

interface DataRetentionConfig {
  id: number;
  retentionDays: number;
  maxStorageSizeGb: number;
  autoCleanup: boolean;
  createdAt: string;
  updatedAt: string;
}

interface DataRetentionResponse {
  availableSpaceGb: number;
  volumeTotalGb: number;
  volumeUsedGb: number;
  config: DataRetentionConfig;
  currentSizeGb: number;
  currentInspectionsCount: number;
  maxInspectionsCount: number;
}

interface UpdateDataRetentionConfigRequest {
  retentionDays?: number;
  maxStorageSizeGb?: number;
  autoCleanup?: boolean;
}

export class DataRetentionService {
  static async getConfig(): Promise<DataRetentionResponse> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<DataRetentionResponse>(
        `${backendUrl}/data-retention/config`
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch data retention config:', error);
      throw error;
    }
  }

  static async updateConfig(
    config: UpdateDataRetentionConfigRequest
  ): Promise<DataRetentionResponse> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.patch<DataRetentionResponse>(
        `${backendUrl}/data-retention/config`,
        config
      );
      return response.data;
    } catch (error) {
      console.error('Failed to update data retention config:', error);
      throw error;
    }
  }
}
