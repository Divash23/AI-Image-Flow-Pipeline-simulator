import { getApiClient } from '../api/apiClient';

// Threshold Configuration Types
export interface ThresholdDefectClass {
  defectClass: string;
  threshold: number;
  active: boolean;
  isOverridden: boolean;
}

export interface ThresholdConfigResponse {
  defectClasses: ThresholdDefectClass[];
}

export interface UpdateThresholdRequest {
  threshold: number;
  active: boolean;
}

// Azure Storage Types
export interface AzureStorageConfig {
  accountName: string | null;
  containerName: string | null;
  isEnabled: boolean;
}

export interface AzureStorageConfigSaveRequest {
  accountName: string;
  accountKey: string;
  containerName: string;
  isEnabled: boolean;
}

export interface AzureConnectionTestRequest {
  accountName: string;
  accountKey: string;
  containerName: string;
}

export interface AzureConnectionTestResponse {
  success: boolean;
  message: string;
}

export interface StorageModeResponse {
  mode: 'local' | 'azure';
}

// Upload Mode Types
export interface UploadModeResponse {
  mode: 'instant' | 'deferred';
}

export class SettingsService {
  // ============================================
  // Threshold Configuration Operations
  // ============================================

  /**
   * Get all defect class threshold configurations
   */
  static async getThresholdConfig(): Promise<ThresholdConfigResponse> {
    try {
      const api = await getApiClient();
      const response =
        await api.get<ThresholdConfigResponse>('/threshold-config');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch threshold config:', error);
      throw error;
    }
  }

  /**
   * Update threshold for a specific defect class
   */
  static async updateThreshold(
    defectClass: string,
    data: UpdateThresholdRequest
  ): Promise<ThresholdDefectClass> {
    try {
      const api = await getApiClient();
      const response = await api.put<ThresholdDefectClass>(
        `/threshold-config/${defectClass}`,
        data
      );
      return response.data;
    } catch (error) {
      console.error(`Failed to update threshold for ${defectClass}:`, error);
      throw error;
    }
  }

  /**
   * Remove admin override for a specific defect class
   */
  static async resetThreshold(defectClass: string): Promise<void> {
    try {
      const api = await getApiClient();
      await api.delete(`/threshold-config/${defectClass}`);
    } catch (error) {
      console.error(`Failed to reset threshold for ${defectClass}:`, error);
      throw error;
    }
  }

  // ============================================
  // Azure Storage Operations
  // ============================================

  static async getAzureConfig(): Promise<AzureStorageConfig> {
    try {
      const api = await getApiClient();
      const response = await api.get<AzureStorageConfig>(
        '/settings/storage/azure-config'
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch Azure config:', error);
      throw error;
    }
  }

  static async saveAzureConfig(
    data: AzureStorageConfigSaveRequest
  ): Promise<AzureStorageConfig> {
    try {
      const api = await getApiClient();
      const response = await api.put<AzureStorageConfig>(
        '/settings/storage/azure-config',
        data
      );
      return response.data;
    } catch (error) {
      console.error('Failed to save Azure config:', error);
      throw error;
    }
  }

  static async testAzureConnection(
    data: AzureConnectionTestRequest
  ): Promise<AzureConnectionTestResponse> {
    try {
      const api = await getApiClient();
      const response = await api.post<AzureConnectionTestResponse>(
        '/settings/storage/azure-config/test',
        data
      );
      return response.data;
    } catch (error) {
      console.error('Failed to test Azure connection:', error);
      throw error;
    }
  }

  static async getStorageMode(): Promise<StorageModeResponse> {
    try {
      const api = await getApiClient();
      const response = await api.get<StorageModeResponse>(
        '/settings/storage/mode'
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch storage mode:', error);
      throw error;
    }
  }

  static async setStorageMode(
    mode: 'local' | 'azure'
  ): Promise<StorageModeResponse> {
    try {
      const api = await getApiClient();
      const response = await api.put<StorageModeResponse>(
        '/settings/storage/mode',
        { mode }
      );
      return response.data;
    } catch (error) {
      console.error('Failed to set storage mode:', error);
      throw error;
    }
  }

  // ============================================
  // Upload Mode Operations
  // ============================================

  static async getUploadMode(): Promise<UploadModeResponse> {
    try {
      const api = await getApiClient();
      const response = await api.get<UploadModeResponse>(
        '/settings/upload-mode'
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch upload mode:', error);
      throw error;
    }
  }

  static async setUploadMode(
    mode: 'instant' | 'deferred'
  ): Promise<UploadModeResponse> {
    try {
      const api = await getApiClient();
      const response = await api.put<UploadModeResponse>(
        '/settings/upload-mode',
        { mode }
      );
      return response.data;
    } catch (error) {
      console.error('Failed to set upload mode:', error);
      throw error;
    }
  }
}
