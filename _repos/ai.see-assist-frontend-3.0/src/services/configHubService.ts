import { getApiClient } from '../api/apiClient';

export interface ConfigHubStatus {
  tenantUrl?: string;
  projectId?: number;
  selectedModelUuid?: string;
  selectedModelEpoch?: number;
  lastFetchedAt?: number;
  lastFetchStatus?: 'success' | 'failed' | 'never';
  lastFetchError?: string;
  redisUploaderKeyPresent: boolean;
  redisLabelsKeyPresent: boolean;
}

export interface ConfigHubSource {
  tenantUrl?: string;
  tenantUsername?: string;
  projectId?: number;
  selectedModelUuid?: string;
  selectedModelEpoch?: number;
  lastFetchedAt?: number;
  lastFetchStatus?: 'success' | 'failed' | 'never';
  lastFetchError?: string;
}

export interface SetSourceRequest {
  tenantUrl: string;
  username: string;
  password: string;
  projectId?: number;
  modelUuid?: string;
  modelEpoch?: number;
}

export interface TenantProject {
  id: number;
  name: string;
}

export interface TenantModel {
  uuid: string;
  name: string;
  selectedEpoch: number | null;
  trainedEpochs: number[];
}

export class ConfigHubService {
  static async getStatus(): Promise<ConfigHubStatus> {
    const api = await getApiClient();
    const response = await api.get<ConfigHubStatus>('/api/config-hub/status');
    return response.data;
  }

  static async getSource(): Promise<ConfigHubSource> {
    const api = await getApiClient();
    const response = await api.get<ConfigHubSource>('/api/config-hub/source');
    return response.data;
  }

  static async setSource(data: SetSourceRequest): Promise<ConfigHubSource> {
    const api = await getApiClient();
    const response = await api.put<ConfigHubSource>(
      '/api/config-hub/source',
      data
    );
    return response.data;
  }

  static async triggerRefetch(): Promise<void> {
    const api = await getApiClient();
    await api.post('/api/config-hub/refetch');
  }

  static async getProjects(): Promise<TenantProject[]> {
    const api = await getApiClient();
    const response = await api.get<TenantProject[]>('/api/config-hub/projects');
    return response.data;
  }

  static async getModels(): Promise<TenantModel[]> {
    const api = await getApiClient();
    const response = await api.get<TenantModel[]>('/api/config-hub/models');
    return response.data;
  }

  static async getRedisPayload(): Promise<RedisPayload> {
    const api = await getApiClient();
    const response = await api.get<RedisPayload>(
      '/api/config-hub/redis-payload'
    );
    return response.data;
  }

  static async setLabels(labels: Record<string, string>): Promise<void> {
    const api = await getApiClient();
    await api.put('/api/config-hub/labels', labels);
  }

  static async getHiddenLabels(): Promise<string[]> {
    const api = await getApiClient();
    const response = await api.get<string[]>('/api/config-hub/hidden-labels');
    return response.data;
  }

  static async setHiddenLabels(hiddenLabels: string[]): Promise<void> {
    const api = await getApiClient();
    await api.put('/api/config-hub/hidden-labels', hiddenLabels);
  }
}

export interface LabelColorEntry {
  color: string;
  textColor: string;
}

export type LabelColorMap = Record<string, LabelColorEntry>;

export interface RedisUploaderConfig {
  tenantUrl: string;
  bearerToken: string;
  projectId?: number;
  modelUuid?: string;
  modelEpoch?: number;
  azureConnectionString: string | null;
  compressionQuality: number | null;
  publishedAt: number;
}

export interface RedisPayload {
  uploader: RedisUploaderConfig | null;
  labels: Record<string, string> | null;
  labelColors: LabelColorMap | null;
}
