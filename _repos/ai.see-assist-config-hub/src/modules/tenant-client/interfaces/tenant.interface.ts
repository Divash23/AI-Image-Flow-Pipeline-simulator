export interface TenantModel {
    uuid: string;
    name: string;
    epochs: number | null;
    trainedEpochs: number | null;
    selectedEpoch: number | null;
}

export interface TenantProject {
    id: number;
    name: string;
}

export interface TenantAzureCredentials {
    accountName: string | null;
    accessKey: string | null;
    containerName: string | null;
    blobEndpoint: string | null;
}

export interface TenantSettings {
    azure: TenantAzureCredentials;
    compressionQuality: number | null;
}
