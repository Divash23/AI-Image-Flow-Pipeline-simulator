import * as fs from 'fs';
import { dirname } from 'path';
import { Subject } from 'rxjs';

import {
    ILabelEvent,
    ILabelType,
    ImageSaverEventDto,
    LabelsInterface,
    MetaDataDto,
    PngBuffer,
    UploaderEventDto,
    UploaderNotificationDto,
} from '../dto';
import { Logger } from '../logger';
import { AzureStorageService } from './azure-storage.service';
import { LocalStorageService } from './local-storage.service';
import { AZURE_CONFIG_UPDATED_CHANNEL, IMAGE_SAVED_CHANNEL, RedisService } from './redis.service';
import { ZeroMQResultRouterSource } from './zero-mq-result-router-source';

export class ImageSaver {
    private static instance: ImageSaver | undefined;

    private imsPathStoreUpl: string;
    private imsLabelsMapping: Record<string, string>;

    private storageMode: 'local' | 'azure' = 'local';
    private uploadMode: 'instant' | 'deferred' = 'instant';
    private localStorageService: LocalStorageService;
    private azureStorageService: AzureStorageService;

    readonly UPLEvents$ = new Subject<UploaderNotificationDto>();
    readonly UPLLabelEvents$ = new Subject<ILabelEvent>();

    private constructor(
        imsPathStoreUpl: string,
        imsLabelsMapping: Record<string, string> = {},
        localStorageService: LocalStorageService,
    ) {
        this.imsPathStoreUpl = imsPathStoreUpl;
        this.imsLabelsMapping = imsLabelsMapping;
        this.localStorageService = localStorageService;
        this.azureStorageService = new AzureStorageService();

        this.setupStorageMode();

        ZeroMQResultRouterSource.getInstance().events$.subscribe((payload: ImageSaverEventDto) =>
            this.processEvent(payload),
        );
    }

    private async setupStorageMode(): Promise<void> {
        try {
            const redisService = RedisService.getInstance();

            this.storageMode = await redisService.getStorageMode();
            const azureConfig = await redisService.getAzureConfig();
            this.azureStorageService.configure(azureConfig);
            this.localStorageService.initialize();

            Logger.getInstance().info(`Storage mode initialized: ${this.storageMode}`);

            const savedUploadMode = await redisService.get('mst:settings:upload-mode');
            if (savedUploadMode) {
                this.uploadMode = savedUploadMode as 'instant' | 'deferred';
            }
            await redisService.subscribe('mst:config:upload-mode', (message: string) => {
                this.uploadMode = message as 'instant' | 'deferred';
                Logger.getInstance().info(`[ImageSaver] Upload mode updated to: ${message}`);
            });

            await redisService.subscribe(AZURE_CONFIG_UPDATED_CHANNEL, async () => {
                try {
                    this.storageMode = await redisService.getStorageMode();
                    const newConfig = await redisService.getAzureConfig();
                    this.azureStorageService.configure(newConfig);
                    Logger.getInstance().info(
                        `Storage config hot-reloaded — mode: ${this.storageMode}`,
                    );
                } catch (err) {
                    Logger.getInstance().error('Failed to hot-reload Azure config', err);
                }
            });
        } catch (error) {
            Logger.getInstance().error('Error setting up storage mode', error);
            this.storageMode = 'local';
            this.localStorageService.initialize();
        }
    }

    static init(
        imsPathStoreUpl: string,
        imsPathStoreLocal: string,
        imsStoreOriginalFilename: boolean,
        imsLabelsMapping: Record<string, string> = {},
        localStorageService?: LocalStorageService,
    ): void {
        if (!this.instance) {
            const storageService =
                localStorageService ||
                new LocalStorageService(imsPathStoreLocal, imsStoreOriginalFilename);
            if (!localStorageService) {
                storageService.initialize();
            }

            this.instance = new ImageSaver(imsPathStoreUpl, imsLabelsMapping, storageService);
            Logger.getInstance().info('ImageSaver successfully initialized.');
        } else {
            Logger.getInstance().warn(
                'ImageSaver is already initialized. Ignored attempt to re-initialize.',
            );
        }
    }

    private async processEvent(payload: ImageSaverEventDto): Promise<void> {
        if (Object.keys(this.imsLabelsMapping).length === 0) {
            Logger.getInstance().error(
                '[ImageSaver]: Label mapping not configured — set up tenant credentials via config hub before processing results. Dropping event.',
            );
            return;
        }

        const pngBuffer = payload.image;
        const metaData = payload.metaData;
        let image_type = 'png';
        if (metaData.image_type && metaData.image_type !== '') {
            image_type = metaData.image_type === 'jpeg' ? 'jpg' : metaData.image_type;
        }
        metaData.image_type = image_type;

        if (this.storageMode === 'azure') {
            await this.handleAzureStorage(pngBuffer, metaData);
        } else {
            await this.handleLocalStorage(pngBuffer, metaData);
        }

        if (this.imsPathStoreUpl && this.uploadMode !== 'deferred') {
            const uploaderMeta: UploaderEventDto = {
                meta: {
                    captureId: metaData.captureId,
                    componentId: metaData.componentId,
                    confidence: metaData.confidence,
                    createdAt: metaData.timestamp,
                    maxConfidence: metaData.confidenceThreshold,
                    image_type,
                },
                timestamp: metaData.timestamp,
                type: 'image',
            };

            const mappedLabels = this.mapLabels(metaData.inspectionJson.labels);
            if (mappedLabels.length) {
                this.UPLLabelEvents$.next({
                    componentId: metaData.componentId,
                    captureId: metaData.captureId,
                    isPin: false,
                    labels: mappedLabels,
                });
            }

            this.storeForUploader(pngBuffer, uploaderMeta);
            Logger.getInstance().info(
                `Image with metaData ${JSON.stringify(uploaderMeta)} saved for uploader.`,
            );

            this.UPLEvents$.next({
                captureId: metaData.captureId,
                componentId: metaData.componentId,
                createdAt: metaData.timestamp,
            });
        } else if (this.imsPathStoreUpl && this.uploadMode === 'deferred') {
            Logger.getInstance().info(
                `[ImageSaver] Upload skipped for captureId=${metaData.captureId} — upload mode is deferred.`,
            );
        }
    }

    private async handleLocalStorage(pngBuffer: PngBuffer, metaData: MetaDataDto): Promise<void> {
        const { filename } = await this.localStorageService.store(pngBuffer, metaData);
        metaData.filename = filename;

        const filepath = this.localStorageService.getFilePath(filename);
        await this.publishImageSaved({
            componentId: metaData.componentId,
            captureId: metaData.captureId,
            filepath,
            storageLocation: 'local',
        });
    }

    private async handleAzureStorage(pngBuffer: PngBuffer, metaData: MetaDataDto): Promise<void> {
        if (!this.azureStorageService.isReady()) {
            Logger.getInstance().error(
                'Azure mode active but AzureStorageService not ready — falling back to local',
            );
            await this.handleLocalStorage(pngBuffer, metaData);
            return;
        }

        try {
            const azureBlobPath = await this.azureStorageService.upload(pngBuffer, metaData);
            await this.publishImageSaved({
                componentId: metaData.componentId,
                captureId: metaData.captureId,
                azureBlobPath,
                storageLocation: 'azure',
            });
        } catch (err) {
            Logger.getInstance().error('Azure upload failed — falling back to local', err);
            await this.handleLocalStorage(pngBuffer, metaData);
        }
    }

    private async publishImageSaved(payload: {
        componentId: string;
        captureId: string;
        filepath?: string;
        azureBlobPath?: string;
        storageLocation: 'local' | 'azure';
    }): Promise<void> {
        try {
            const redisService = RedisService.getInstance();
            await redisService.publish(IMAGE_SAVED_CHANNEL, JSON.stringify(payload));
            Logger.getInstance().debug(`Published image:saved for captureId=${payload.captureId}`);
        } catch (err) {
            Logger.getInstance().error('Failed to publish image:saved', err);
        }
    }

    static getInstance(): ImageSaver {
        if (!this.instance) {
            throw new Error('ImageSaver not initialized. Please call init first!');
        }
        return this.instance;
    }

    setLabelsMapping(mapping: Record<string, string>): void {
        this.imsLabelsMapping = mapping;
        Logger.getInstance().info(
            `[ImageSaver]: Labels mapping updated (${Object.keys(mapping).length} entries)`,
        );
    }

    getLabelsMapping(): Record<string, string> {
        return this.imsLabelsMapping;
    }

    storeForUploader(image: PngBuffer, uploaderEvent: UploaderEventDto): void {
        const date = new Date(+uploaderEvent.timestamp);
        const filename = `${date.getFullYear()}/${
            date.getMonth() < 9 ? '0' + (date.getMonth() + 1) : date.getMonth() + 1
        }/${date.getDate() < 10 ? '0' + date.getDate() : date.getDate()}/${
            date.getHours() < 10 ? '0' + date.getHours() : date.getHours()
        }/${uploaderEvent.meta.componentId}/original/${uploaderEvent.meta.captureId}.${
            uploaderEvent.meta.image_type
        }`;

        fs.mkdirSync(dirname(`${this.imsPathStoreUpl}/${filename}`), { recursive: true });
        fs.writeFileSync(`${this.imsPathStoreUpl}/${filename}`, image);
        fs.chmodSync(`${this.imsPathStoreUpl}/${filename}`, '0777');

        Logger.getInstance().info(`Image ${filename} saved for uploader.`);
    }

    private mapLabels(labels: LabelsInterface | undefined): ILabelEvent['labels'] {
        if (!labels) {
            return [];
        }
        return Object.values(labels).map(label => {
            const defectLabelId = label.av['1'];
            let defectClass = 'Defect';
            if (this.imsLabelsMapping[defectLabelId]) {
                defectClass = this.imsLabelsMapping[defectLabelId];
            }

            return {
                type: ILabelType.automatic,
                defectClass,
                defectClassId: !isNaN(Number(defectLabelId)) ? Number(defectLabelId) : undefined,
                labelData: {
                    xy: label.xy,
                    is_grid: label.is_grid,
                    flg: label.flg,
                    vid: label.vid,
                    confidence: label.confidence,
                    z: [],
                    av: { '1': defectClass },
                },
            };
        });
    }
}
