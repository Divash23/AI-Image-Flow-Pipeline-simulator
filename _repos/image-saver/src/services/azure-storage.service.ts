import { BlobServiceClient } from '@azure/storage-blob';

import { MetaDataDto, PngBuffer } from '../dto';
import { Logger } from '../logger';

export class AzureStorageService {
    private accountName = '';
    private accountKey = '';
    private containerName = '';
    private blobServiceClient: BlobServiceClient | null = null;

    configure(config: { accountName: string; accountKey: string; containerName: string }): void {
        this.accountName = config.accountName;
        this.accountKey = config.accountKey;
        this.containerName = config.containerName;

        if (this.accountName && this.accountKey) {
            try {
                const connectionString = `DefaultEndpointsProtocol=https;AccountName=${this.accountName};AccountKey=${this.accountKey};EndpointSuffix=core.windows.net`;
                this.blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
                Logger.getInstance().info('Azure BlobServiceClient initialized');
            } catch (err) {
                Logger.getInstance().error('Failed to initialize BlobServiceClient', err);
                this.blobServiceClient = null;
            }
        }
    }

    isReady(): boolean {
        return this.blobServiceClient !== null && this.containerName !== '';
    }

    async upload(image: PngBuffer, metadata: MetaDataDto): Promise<string> {
        if (!this.blobServiceClient || !this.containerName) {
            throw new Error('AzureStorageService not ready — missing credentials or container');
        }

        const blobName = `${metadata.componentId}/${metadata.captureId}.${metadata.image_type}`;
        const containerClient = this.blobServiceClient.getContainerClient(this.containerName);
        const blockBlobClient = containerClient.getBlockBlobClient(blobName);

        await blockBlobClient.upload(image, image.length, {
            blobHTTPHeaders: { blobContentType: `image/${metadata.image_type}` },
        });

        const azureBlobPath = `${this.containerName}/${blobName}`;
        Logger.getInstance().info(`Image uploaded to Azure: ${azureBlobPath}`);
        return azureBlobPath;
    }
}
