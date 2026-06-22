export interface ConfigHubData {
    tenantUrl?: string;
    tenantUsername?: string;
    tenantPassword?: string;
    projectId?: number;
    selectedModelUuid?: string;
    selectedModelEpoch?: number;
    bearerToken?: string;
    bearerTokenFetchedAt?: number;
    azureConnectionString?: string;
    compressionQuality?: number | null;
    labels?: Record<string, string>;
    hiddenLabels?: string[];
    labelColors?: Record<string, { color: string; textColor: string }>;
    lastFetchedAt?: number;
    lastFetchStatus?: 'success' | 'failed' | 'never';
    lastFetchError?: string;
}
