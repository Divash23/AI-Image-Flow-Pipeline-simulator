export interface UploaderRedisPayload {
    tenantUrl: string;
    bearerToken: string;
    projectId: number | undefined;
    modelUuid: string | undefined;
    modelEpoch: number | undefined;
    azureConnectionString: string | null;
    compressionQuality: number | null;
    publishedAt: number;
}
