import {
    Injectable,
    Logger,
    NotFoundException,
    OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BlobServiceClient } from '@azure/storage-blob';
import * as crypto from 'crypto';
import { Readable } from 'stream';
import { AzureStorageConfigEntity } from './azure-storage-config.entity';
import {
    AzureStorageConfigDto,
    UpdateAzureStorageConfigDto,
    TestAzureConnectionDto,
    StorageModeDto,
    UpdateStorageModeDto,
} from './dto/azure-storage.dto';
import { RedisService } from '../redis/redis.service';
import { WebsocketService } from '../websocket/websocket.service';
import { ImageEntity } from '../image/image.entity';

// Redis key constants shared with component.service.ts
export const REDIS_KEY_IMAGE_SAVED_PENDING = 'azure:image:saved:pending';

// Redis channel constants (must match image-saver's redis.service.ts)
const STORAGE_MODE_KEY = 'azure:storage:mode';
const AZURE_ACCOUNT_NAME_KEY = 'azure:storage:account_name';
const AZURE_ACCOUNT_KEY_KEY = 'azure:storage:account_key';
const AZURE_CONTAINER_KEY = 'azure:storage:container_name';
const AZURE_CONFIG_UPDATED_CHANNEL = 'azure:config:updated';
const IMAGE_SAVED_CHANNEL = 'image:saved';
const IMAGE_SAVED_PENDING_TTL_SECONDS = 300;

const MASKED_KEY = '***';

// AES-256-CBC encryption helpers
function getEncryptionKey(): Buffer {
    const secret =
        process.env.AZURE_KEY_ENCRYPTION_SECRET ||
        'aisee-azure-key-encryption-secret-32b';
    return crypto.scryptSync(secret, 'aisee-salt', 32);
}

function encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', getEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(text), cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(encryptedText: string): string {
    const [ivHex, encHex] = encryptedText.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const encrypted = Buffer.from(encHex, 'hex');
    const decipher = crypto.createDecipheriv(
        'aes-256-cbc',
        getEncryptionKey(),
        iv,
    );
    return Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
    ]).toString();
}

@Injectable()
export class AzureStorageService implements OnModuleInit {
    private readonly logger = new Logger(AzureStorageService.name);

    constructor(
        @InjectRepository(AzureStorageConfigEntity)
        private readonly configRepository: Repository<AzureStorageConfigEntity>,
        @InjectRepository(ImageEntity)
        private readonly imageRepository: Repository<ImageEntity>,
        private readonly redisService: RedisService,
        private readonly websocketService: WebsocketService,
    ) {}

    async onModuleInit(): Promise<void> {
        // Ensure a config row exists
        const count = await this.configRepository.count();
        if (count === 0) {
            await this.configRepository.save(
                this.configRepository.create({ isEnabled: false }),
            );
            this.logger.log('Created initial Azure storage config row');
        }

        // Populate Redis from DB so image-saver can read on startup
        await this.syncRedisFromDb();

        // Subscribe to image:saved events from image-saver
        await this.subscribeToImageSaved();
    }

    private async subscribeToImageSaved(): Promise<void> {
        await this.redisService.subscribe(
            IMAGE_SAVED_CHANNEL,
            async (_channel, message) => {
                try {
                    const payload = JSON.parse(message) as {
                        componentId: string;
                        captureId: string;
                        filepath?: string;
                        azureBlobPath?: string;
                        storageLocation: 'local' | 'azure';
                    };

                    const {
                        componentId,
                        captureId,
                        filepath,
                        azureBlobPath,
                        storageLocation,
                    } = payload;

                    // Try to find the image entity (component may already be inserted)
                    const image = await this.imageRepository.findOne({
                        where: { componentId, captureId },
                    });

                    if (image) {
                        // Component row already exists — update directly
                        await this.imageRepository.update(image.id, {
                            filepath: filepath ?? undefined,
                            azureBlobPath: azureBlobPath ?? undefined,
                            storageLocation,
                            status: 'ready',
                        });
                        this.websocketService.emitImageReady(
                            image.id,
                            componentId,
                            captureId,
                        );
                        this.logger.debug(
                            `image:saved — updated imageId=${image.id} to ready (${storageLocation})`,
                        );
                    } else {
                        // Component not yet inserted — store pending key for component.service.ts
                        const pendingKey = `${REDIS_KEY_IMAGE_SAVED_PENDING}:${componentId}:${captureId}`;
                        await this.redisService.set(
                            pendingKey,
                            JSON.stringify({
                                filepath,
                                azureBlobPath,
                                storageLocation,
                            }),
                            IMAGE_SAVED_PENDING_TTL_SECONDS,
                        );
                        this.logger.debug(
                            `image:saved — component not found yet, stored pending key for ${componentId}/${captureId}`,
                        );
                    }
                } catch (err) {
                    this.logger.error('Error handling image:saved event', err);
                }
            },
        );
        this.logger.log('Subscribed to image:saved Redis channel');
    }

    private async syncRedisFromDb(): Promise<void> {
        try {
            const config = await this.configRepository.findOne({
                where: {},
                order: { id: 'ASC' },
            });
            if (!config) return;

            const mode = config.isEnabled ? 'azure' : 'local';
            await this.redisService.set(STORAGE_MODE_KEY, mode);

            if (config.accountName) {
                await this.redisService.set(
                    AZURE_ACCOUNT_NAME_KEY,
                    config.accountName,
                );
            }
            if (config.accountKey) {
                const plainKey = decrypt(config.accountKey);
                await this.redisService.set(AZURE_ACCOUNT_KEY_KEY, plainKey);
            }
            if (config.containerName) {
                await this.redisService.set(
                    AZURE_CONTAINER_KEY,
                    config.containerName,
                );
            }

            this.logger.log(`Synced Azure config to Redis (mode=${mode})`);
        } catch (err) {
            this.logger.error('Failed to sync Azure config to Redis', err);
        }
    }

    async getConfig(): Promise<AzureStorageConfigDto> {
        const config = await this.configRepository.findOne({
            where: {},
            order: { id: 'ASC' },
        });
        if (!config) {
            return { isEnabled: false };
        }
        return {
            accountName: config.accountName,
            accountKey: config.accountKey ? MASKED_KEY : undefined,
            containerName: config.containerName,
            isEnabled: config.isEnabled,
        };
    }

    async updateConfig(
        dto: UpdateAzureStorageConfigDto,
    ): Promise<AzureStorageConfigDto> {
        let config = await this.configRepository.findOne({
            where: {},
            order: { id: 'ASC' },
        });
        if (!config) {
            config = this.configRepository.create({ isEnabled: false });
        }

        if (dto.accountName !== undefined) {
            config.accountName = dto.accountName;
        }
        if (dto.accountKey !== undefined && dto.accountKey !== MASKED_KEY) {
            config.accountKey = encrypt(dto.accountKey);
        }
        if (dto.containerName !== undefined) {
            config.containerName = dto.containerName;
        }
        if (dto.isEnabled !== undefined) {
            config.isEnabled = dto.isEnabled;
        }

        await this.configRepository.save(config);

        // Sync updated values to Redis
        await this.syncRedisFromDb();

        // Notify image-saver to reload config
        await this.redisService.publish(
            AZURE_CONFIG_UPDATED_CHANNEL,
            'updated',
        );

        this.logger.log('Azure storage config updated');

        return this.getConfig();
    }

    async testConnection(
        dto: TestAzureConnectionDto,
    ): Promise<{ success: boolean; message: string }> {
        try {
            let accountKey = dto.accountKey;

            // If masked key passed, load from DB
            if (!accountKey || accountKey === MASKED_KEY) {
                const config = await this.configRepository.findOne({
                    where: {},
                    order: { id: 'ASC' },
                });
                if (!config?.accountKey) {
                    return {
                        success: false,
                        message:
                            'No account key stored. Please save credentials first.',
                    };
                }
                accountKey = decrypt(config.accountKey);
            }

            const connectionString = `DefaultEndpointsProtocol=https;AccountName=${dto.accountName};AccountKey=${accountKey};EndpointSuffix=core.windows.net`;
            const blobServiceClient =
                BlobServiceClient.fromConnectionString(connectionString);
            const containerClient = blobServiceClient.getContainerClient(
                dto.containerName,
            );

            const exists = await containerClient.exists();
            if (!exists) {
                return {
                    success: false,
                    message: `Container "${dto.containerName}" does not exist`,
                };
            }

            return { success: true, message: 'Connection successful' };
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Unknown error';
            this.logger.error('Azure connection test failed', err);
            return { success: false, message };
        }
    }

    async getStorageMode(): Promise<StorageModeDto> {
        const config = await this.configRepository.findOne({
            where: {},
            order: { id: 'ASC' },
        });
        const mode: 'local' | 'azure' = config?.isEnabled ? 'azure' : 'local';
        return { mode };
    }

    async updateStorageMode(
        dto: UpdateStorageModeDto,
    ): Promise<StorageModeDto> {
        const config = await this.configRepository.findOne({
            where: {},
            order: { id: 'ASC' },
        });
        if (!config) {
            throw new NotFoundException('Azure storage config not found');
        }

        config.isEnabled = dto.mode === 'azure';
        await this.configRepository.save(config);

        // Update Redis so image-saver picks up the change immediately
        await this.redisService.set(STORAGE_MODE_KEY, dto.mode);
        await this.redisService.publish(AZURE_CONFIG_UPDATED_CHANNEL, dto.mode);

        this.logger.log(`Storage mode updated to: ${dto.mode}`);

        return { mode: dto.mode };
    }

    async downloadBlob(
        blobPath: string,
    ): Promise<{ stream: Readable; contentType: string }> {
        const config = await this.configRepository.findOne({
            where: {},
            order: { id: 'ASC' },
        });
        if (
            !config?.accountName ||
            !config?.accountKey ||
            !config?.containerName
        ) {
            throw new NotFoundException(
                'Azure storage credentials not configured',
            );
        }

        const accountKey = decrypt(config.accountKey);
        const connectionString = `DefaultEndpointsProtocol=https;AccountName=${config.accountName};AccountKey=${accountKey};EndpointSuffix=core.windows.net`;
        const blobServiceClient =
            BlobServiceClient.fromConnectionString(connectionString);
        const containerClient = blobServiceClient.getContainerClient(
            config.containerName,
        );

        // blobPath may be stored as "containerName/blobName" — strip the prefix
        const containerPrefix = config.containerName + '/';
        const blobName = blobPath.startsWith(containerPrefix)
            ? blobPath.slice(containerPrefix.length)
            : blobPath;

        const blobClient = containerClient.getBlobClient(blobName);
        const properties = await blobClient.getProperties();
        const contentType =
            properties.contentType || 'application/octet-stream';

        const downloadResponse = await blobClient.download();
        if (!downloadResponse.readableStreamBody) {
            throw new NotFoundException(`Blob not readable: ${blobName}`);
        }

        return {
            stream: downloadResponse.readableStreamBody as Readable,
            contentType,
        };
    }
}
