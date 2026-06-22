import {
    forwardRef,
    Inject,
    Injectable,
    Logger,
    NotFoundException,
    OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Semaphore } from 'async-mutex';
import { exec as execCallback } from 'child_process';
import * as fs from 'fs/promises';
import { Brackets, DataSource, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { promisify } from 'util';
import { ConfigService } from '../config/config.service';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { ImageEntity } from '../image/image.entity';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ComponentOeeService } from '../oee/services/component-oee.service';
import { StatisticsService } from '../statistics/statistics.service';
import { MetaDataDto } from '../websocket/dto/inspection-event.dto';
import { WebsocketService } from '../websocket/websocket.service';
import { ZeroMqSourceService } from '../zeromq/zeromq-source/zeromq-source.service';
import { ComponentParametersService } from '../component-parameters/component-parameters.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { RedisService } from '../redis/redis.service';
import { REDIS_KEY_IMAGE_SAVED_PENDING } from '../azure-storage/azure-storage.service';
import { SequenceService } from '../sequence/sequence.service';
import { SettingsService } from '../settings/settings.service';
import { ComponentEntity } from './component.entity';

export type BackendEventDto = { image: string; metadata: MetaDataDto };

const SORT_COLUMN_MAP: Record<string, string> = {
    updatedAt: 'inspection.updatedAt',
    componentId: 'component.id',
};

@Injectable()
export class ComponentService implements OnModuleInit {
    private readonly logger = new Logger(ComponentService.name);
    private readonly dataSource: DataSource;
    private componentSemaphores = new Map<string, Semaphore>();
    private lastStatisticsUpdate = 0;
    private statisticsUpdateThrottleMs = 10000; // 10 seconds

    constructor(
        @InjectRepository(ComponentEntity)
        private readonly componentRepository: Repository<ComponentEntity>,
        @InjectRepository(ImageEntity)
        private readonly imageRepository: Repository<ImageEntity>,
        @InjectRepository(InspectionResultEntity)
        private readonly inspectionResultRepository: Repository<InspectionResultEntity>,
        @InjectRepository(ImageResultEntity)
        private readonly imageResultRepository: Repository<ImageResultEntity>,
        @InjectRepository(ImageResultLabelEntity)
        private readonly imageResultLabelRepository: Repository<ImageResultLabelEntity>,
        private readonly configService: ConfigService,
        private readonly websocketService: WebsocketService,
        private readonly zeroMqSource: ZeroMqSourceService,
        private readonly componentOeeService: ComponentOeeService,
        @Inject(forwardRef(() => StatisticsService))
        private readonly statisticsService: StatisticsService,
        private readonly componentParametersService: ComponentParametersService,
        private readonly featureFlagsService: FeatureFlagsService,
        private readonly redisService: RedisService,
        private readonly sequenceService: SequenceService,
        private readonly settingsService: SettingsService,
        dataSource: DataSource,
    ) {
        this.dataSource = dataSource;
    }

    async onModuleInit() {
        await this.setupZmqSubscriptions();
    }

    private async setupZmqSubscriptions() {
        // Subscribe to main ZMQ input
        await this.zeroMqSource.subscribe(
            this.configService.zeromq.input,
            payload =>
                this.processComponentEvent(
                    payload as unknown as BackendEventDto,
                ),
        );

        // Subscribe to camera ZMQ input if configured
        if (this.configService.zeromq.inputCam) {
            await this.zeroMqSource.subscribe(
                this.configService.zeromq.inputCam,
                payload =>
                    this.processComponentEvent(
                        payload as unknown as BackendEventDto,
                    ),
            );
        }
    }

    private getSemaphore(componentId: string): Semaphore {
        let semaphore = this.componentSemaphores.get(componentId);
        if (!semaphore) {
            semaphore = new Semaphore(1);
            this.componentSemaphores.set(componentId, semaphore);
        }
        return semaphore;
    }

    private async processComponentEvent(payload: BackendEventDto) {
        const { metadata } = payload;

        if (
            metadata.componentId?.startsWith('fleet-e2e-') &&
            !this.configService.processE2eComponents
        ) {
            this.logger.log(
                `Ignoring E2E component result componentId=${metadata.componentId} captureId=${metadata.captureId} filename=${metadata.filename ?? ''}`,
            );
            return;
        }

        if (!this.configService.bckLabelsMapping) {
            this.logger.error(
                'Label mapping not configured — dropping inspection event. ' +
                    'Set up tenant credentials in Settings → Tenant Config before processing results.',
            );
            this.websocketService.emitConfigMissing(
                'Label mapping not configured. Set up tenant credentials in Settings → Tenant Config before processing results.',
            );
            return;
        }

        const semaphore = this.getSemaphore(metadata.componentId);

        try {
            await semaphore.acquire();

            // Map numeric labels to label names if inspectionJson exists and has labels
            if (metadata.inspectionJson?.labels) {
                const labels = metadata.inspectionJson.labels;
                for (const key in labels) {
                    if (labels[key].av && labels[key].av['1'] !== undefined) {
                        const numericLabel = labels[key].av['1'];
                        labels[key].av['1'] =
                            this.configService.bckLabelsMapping[numericLabel] ||
                            numericLabel;
                    }
                }
            }

            // Derive filename from metadata (image-saver owns the actual file write)
            const baseFilename = metadata.filename || `${metadata.captureId}`;
            const fileName = baseFilename.endsWith('.png')
                ? baseFilename
                : `${baseFilename}.png`;

            // Load the component row (may have been pre-created by
            // CameraService.triggerSequence). OEE init is gated on image count,
            // not row existence, to avoid double-init when the row was
            // pre-created before the first image arrived.
            let component = await this.componentRepository.findOne({
                where: { id: metadata.componentId },
            });

            const imageCount = await this.imageRepository.count({
                where: { componentId: metadata.componentId },
            });
            const isFirstImage = imageCount === 0;
            const isNewComponent = !component;
            if (!component) {
                component = new ComponentEntity();
                component.id = metadata.componentId;
                component.expectedTotalImages = 1;
            }
            component.timestamp = new Date(metadata.timestamp);
            component.componentType = metadata.componentType;

            // Only fetch from Lumina if the component was not pre-created at
            // trigger time (fallback for sequences triggered directly via Lumina UI).
            if (isFirstImage && isNewComponent && metadata.sequenceName) {
                component.expectedTotalImages =
                    await this.sequenceService.fetchTotalImagesFromLumina(
                        metadata.sequenceName,
                    );
            }

            if (isFirstImage) {
                await this.componentOeeService.startComponentProcessing(
                    component,
                );
            } else {
                await this.componentRepository.save(component);
            }

            // Create image entry — filepath not set here, image-saver owns file I/O
            // and will publish image:saved to Redis when done; AzureStorageService
            // subscriber then updates the record with filepath/status=ready
            const imageEntity = new ImageEntity();
            imageEntity.filename = fileName;
            imageEntity.componentId = metadata.componentId;
            imageEntity.captureId = metadata.captureId;
            imageEntity.captureDate = new Date(metadata.timestamp);
            imageEntity.status = 'uploading';
            imageEntity.component = component;

            imageEntity.uploaded =
                this.settingsService.getUploadMode() !== 'deferred';

            // Extract camera ID and image index for analytics (only when collect is enabled)
            if (this.featureFlagsService.isAnalyticsCollectEnabled()) {
                if (metadata.cameraId) {
                    imageEntity.cameraId = metadata.cameraId;
                } else {
                    this.logger.warn(
                        `cameraId missing from ZMQ metadata for captureId "${metadata.captureId}"`,
                    );
                }

                if (imageEntity.cameraId) {
                    const cameraImageCount = await this.imageRepository.count({
                        where: {
                            componentId: metadata.componentId,
                            cameraId: imageEntity.cameraId,
                        },
                    });
                    imageEntity.imageIndex = cameraImageCount + 1;
                }
            }

            // Create or update inspection result
            let inspectionResult =
                await this.inspectionResultRepository.findOne({
                    where: { componentId: metadata.componentId },
                });

            // Guard against duplicate delivery of the same ZeroMQ message
            let newImageId: number;
            try {
                const insertImageResult = await this.imageRepository.insert(
                    imageEntity as QueryDeepPartialEntity<ImageEntity>,
                );
                newImageId = insertImageResult.identifiers[0].id;
            } catch (insertErr: any) {
                // MySQL ER_DUP_ENTRY — image row already exists (re-delivered message)
                if (
                    insertErr?.code === 'ER_DUP_ENTRY' ||
                    insertErr?.errno === 1062
                ) {
                    this.logger.warn(
                        `Duplicate image insert skipped for ${metadata.componentId}/${metadata.captureId}`,
                    );
                    return;
                }
                throw insertErr;
            }

            // image-saver may have already published image:saved before we created
            // the component row (FK parent). Check Redis for a pending filepath payload.
            const pendingKey = `${REDIS_KEY_IMAGE_SAVED_PENDING}:${metadata.componentId}:${metadata.captureId}`;
            const pendingJson = await this.redisService.get(pendingKey);
            if (pendingJson) {
                const pending = JSON.parse(pendingJson) as {
                    filepath?: string;
                    azureBlobPath?: string;
                    storageLocation: 'local' | 'azure';
                };
                await this.imageRepository.update(newImageId, {
                    filepath: pending.filepath ?? undefined,
                    azureBlobPath: pending.azureBlobPath ?? undefined,
                    storageLocation: pending.storageLocation,
                    status: 'ready',
                });
                await this.redisService.del(pendingKey);
                this.websocketService.emitImageReady(
                    newImageId,
                    metadata.componentId,
                    metadata.captureId,
                );
                this.logger.debug(
                    `image:saved pending applied — imageId=${newImageId} status=ready`,
                );
            }

            // Initialize or update the inspection result
            const currentResultCode =
                metadata.inspection_result === 'OK' ? 1 : 2;
            if (!inspectionResult) {
                inspectionResult = new InspectionResultEntity();
                inspectionResult.componentId = metadata.componentId;
                inspectionResult.resultCode = currentResultCode;
                inspectionResult.processedImages = 1;
                inspectionResult.totalImages = component.expectedTotalImages;

                // Store recipe/sequence information for Grafana analytics
                if (this.featureFlagsService.isAnalyticsCollectEnabled()) {
                    if (metadata.recipeName) {
                        inspectionResult.recipeName = metadata.recipeName;
                    }
                    if (metadata.recipeId) {
                        inspectionResult.recipeId = metadata.recipeId;
                    }
                    const resolvedSequenceName =
                        metadata.sequenceName ||
                        (metadata as any).sequence?.name;
                    if (resolvedSequenceName) {
                        inspectionResult.sequenceName = resolvedSequenceName;
                    }
                }

                // Attach active parameters to the new inspection
                const activeParams =
                    this.componentParametersService.getActiveParameters();
                if (activeParams) {
                    inspectionResult.parameters = activeParams;
                    this.logger.log(
                        `Attached parameters to inspection for ${metadata.componentId}`,
                    );
                }

                await this.inspectionResultRepository.insert(
                    inspectionResult as QueryDeepPartialEntity<
                        Record<string, unknown>
                    >,
                );
            } else {
                // Update existing inspection result
                const updatedProcessedImages =
                    inspectionResult.processedImages + 1;
                // If any inspection is NOK, the result is NOK (code 2)
                const resultCode =
                    metadata.inspection_result === 'NOK'
                        ? 2
                        : inspectionResult.resultCode;

                await this.inspectionResultRepository.update(
                    { componentId: metadata.componentId },
                    {
                        processedImages: updatedProcessedImages,
                        resultCode,
                    },
                );

                inspectionResult.processedImages = updatedProcessedImages;
                inspectionResult.resultCode = resultCode;
            }

            // Check if inspection is complete after processing this image
            const isInspectionComplete =
                inspectionResult.processedImages >=
                inspectionResult.totalImages;

            // Update completion status if needed
            if (isInspectionComplete) {
                await this.inspectionResultRepository.update(
                    { componentId: metadata.componentId },
                    { inspectionCompleted: true },
                );
                inspectionResult.inspectionCompleted = true;

                // Complete OEE component processing when inspection is complete
                await this.componentOeeService.finishComponentProcessing(
                    component,
                    inspectionResult,
                );
            }

            // Create image result
            const imageResult = new ImageResultEntity();
            imageResult.resultJson = metadata.inspectionJson;
            imageResult.inspectionResultId = inspectionResult.id;
            imageResult.imageId = newImageId;
            imageResult.captureDate = new Date(metadata.timestamp);
            imageResult.type = 'predicted';
            imageResult.resultCode = currentResultCode;

            const savedImageResult = await this.imageResultRepository.insert(
                imageResult as QueryDeepPartialEntity<Record<string, unknown>>,
            );

            // Store label data if present
            if (metadata.inspectionJson?.labels) {
                const labels = metadata.inspectionJson.labels;
                const thresholdMetadata =
                    metadata.inspectionJson?.thresholdMetadata || {};

                for (const key in labels) {
                    const label = labels[key];
                    if (label.av && label.av['1'] !== undefined) {
                        const imageResultLabel = new ImageResultLabelEntity();
                        imageResultLabel.imageResultId =
                            savedImageResult.identifiers[0].id;
                        imageResultLabel.xy = label.xy;
                        imageResultLabel.label =
                            this.configService.bckLabelsMapping[
                                label.av['1']
                            ] || label.av['1'].toString();
                        imageResultLabel.confidence = label.confidence || 0;

                        // Save threshold metadata if available
                        const labelThresholdInfo = thresholdMetadata[key];
                        if (labelThresholdInfo) {
                            imageResultLabel.thresholdUsed =
                                labelThresholdInfo.threshold;
                            imageResultLabel.thresholdSource =
                                labelThresholdInfo.source;
                        }

                        await this.imageResultLabelRepository.insert(
                            imageResultLabel as QueryDeepPartialEntity<
                                Record<string, unknown>
                            >,
                        );
                    }
                }
            }

            // Emit events sequentially
            if (isFirstImage) {
                this.emitInspectionStartEvent(
                    metadata.componentId,
                    metadata.captureId,
                    inspectionResult.totalImages,
                    metadata.sequenceName || (metadata as any).sequence?.name,
                );
            }

            this.emitInspectionProgressEvent(
                metadata.componentId,
                metadata.captureId,
                inspectionResult.processedImages,
                inspectionResult.totalImages,
                inspectionResult.resultCode,
            );

            if (isInspectionComplete) {
                await this.emitInspectionCompleteEvent(
                    metadata.componentId,
                    metadata.captureId,
                    inspectionResult.processedImages,
                    inspectionResult.totalImages,
                    inspectionResult.resultCode,
                    metadata.componentType,
                );
            }
        } catch (error) {
            this.logger.error('Error processing component event:', error);
        } finally {
            semaphore.release();
            // Clean up semaphore if no pending operations
            if (semaphore.getValue() === 1) {
                this.componentSemaphores.delete(metadata.componentId);
            }
        }
    }

    private async updateStatistics() {
        const now = Date.now();
        if (now - this.lastStatisticsUpdate < this.statisticsUpdateThrottleMs) {
            return;
        }
        this.lastStatisticsUpdate = now;

        try {
            const statistics = await this.statisticsService.getStatistics();
            this.websocketService.emitStatistics(statistics);
        } catch (error) {
            this.logger.error('Error updating statistics:', error);
        }
    }

    /**
     * Emits an event when inspection starts for a component
     */
    private emitInspectionStartEvent(
        componentId: string,
        captureId: string,
        totalImages: number,
        sequenceName?: string,
    ): void {
        this.websocketService.emitInspectionStart({
            componentId,
            captureId,
            timestamp: Date.now(),
            totalImages,
            sequenceName,
        });
    }

    /**
     * Emits an event for inspection progress
     */
    private emitInspectionProgressEvent(
        componentId: string,
        captureId: string,
        processedImages: number,
        totalImages: number,
        resultCode: number,
    ): void {
        this.websocketService.emitInspectionProgress({
            componentId,
            captureId,
            processedImages,
            totalImages,
            resultCode,
            timestamp: Date.now(),
        });
    }

    /**
     * Emits an event when inspection is complete
     */
    private async emitInspectionCompleteEvent(
        componentId: string,
        captureId: string,
        processedImages: number,
        totalImages: number,
        resultCode: number,
        componentType: string,
    ): Promise<void> {
        // Fetch inspection result with related image results
        const inspectionResult =
            await this.getInspectionResultByComponentId(componentId);

        this.websocketService.emitInspectionComplete({
            componentId,
            captureId,
            processedImages,
            totalImages,
            resultCode,
            timestamp: Date.now(),
            manualImageResults: inspectionResult.manualImageResults || [],
            predictedImageResults: inspectionResult.predictedImageResults || [],
            componentType,
        });

        // Update statistics when a component is completed
        await this.updateStatistics();
    }

    async getImageFile(
        componentId: string,
        captureId: string,
    ): Promise<ImageEntity> {
        // Find image by capture ID
        const image = await this.imageRepository.findOne({
            where: {
                componentId,
                captureId,
            },
        });

        if (!image) {
            throw new NotFoundException(
                `Image not found for component ${componentId} with capture ID ${captureId}`,
            );
        }

        // For local images, verify the file exists on disk
        if (image.storageLocation === 'local' && image.filepath) {
            try {
                await fs.stat(image.filepath);
            } catch {
                this.logger.error(`File not found at path: ${image.filepath}`);
                throw new NotFoundException(
                    `Image file not found at path: ${image.filepath}`,
                );
            }
        }

        return image;
    }

    async getImageResult(componentId: string, captureId: string) {
        const image = await this.imageRepository
            .createQueryBuilder('image')
            .leftJoinAndSelect(
                'image.manualImageResult',
                'manualResult',
                'manualResult.type = :manualType',
                { manualType: 'manual' },
            )
            .leftJoinAndSelect('manualResult.imageResultLabels', 'manualLabels')
            .leftJoinAndSelect(
                'image.predictedImageResult',
                'predictedResult',
                'predictedResult.type = :predictedType',
                { predictedType: 'predicted' },
            )
            .leftJoinAndSelect(
                'predictedResult.imageResultLabels',
                'predictedLabels',
            )
            .where('image.componentId = :componentId', { componentId })
            .andWhere('image.captureId = :captureId', { captureId })
            .getOne();

        if (!image) {
            throw new NotFoundException(
                `Image result not found for component ${componentId} with capture ID ${captureId}`,
            );
        }

        return image;
    }

    async getComponent(componentId: string) {
        const component = await this.componentRepository
            .createQueryBuilder('component')
            .leftJoin('component.inspectionResult', 'inspectionResult')
            .leftJoin('component.images', 'images')
            .leftJoin(
                'images.manualImageResult',
                'manualResults',
                'manualResults.type = :manualType',
                { manualType: 'manual' },
            )
            .leftJoin('manualResults.imageResultLabels', 'manualLabels')
            .leftJoin(
                'images.predictedImageResult',
                'predictedResults',
                'predictedResults.type = :predictedType',
                { predictedType: 'predicted' },
            )
            .leftJoin('predictedResults.imageResultLabels', 'predictedLabels')
            .select([
                'component',
                'inspectionResult',
                'images',
                'manualResults.id',
                'manualResults.inspectionResultId',
                'manualResults.imageId',
                'manualResults.captureDate',
                'manualResults.type',
                'manualResults.resultCode',
                'manualResults.createdAt',
                'manualLabels',
                'predictedResults.id',
                'predictedResults.inspectionResultId',
                'predictedResults.imageId',
                'predictedResults.captureDate',
                'predictedResults.type',
                'predictedResults.resultCode',
                'predictedResults.createdAt',
                'predictedLabels',
            ])
            .where('component.id = :componentId', { componentId })
            .getOne();

        if (!component) {
            throw new NotFoundException('Component not found');
        }

        return component;
    }

    async getInspectionResultByComponentId(componentId: string) {
        const queryBuilder = this.inspectionResultRepository
            .createQueryBuilder('inspection')
            .where('inspection.componentId = :componentId', { componentId })
            .leftJoin(
                'inspection.manualImageResults',
                'manualImageResult',
                'manualImageResult.type = :manualType',
                { manualType: 'manual' },
            )
            .addSelect([
                'manualImageResult.id',
                'manualImageResult.inspectionResultId',
                'manualImageResult.imageId',
                'manualImageResult.captureDate',
                'manualImageResult.resultCode',
                'manualImageResult.createdAt',
            ])
            .leftJoinAndSelect(
                'manualImageResult.imageResultLabels',
                'manualLabels',
            )
            .leftJoin(
                'inspection.predictedImageResults',
                'predictedImageResult',
                'predictedImageResult.type = :predictedType',
                { predictedType: 'predicted' },
            )
            .addSelect([
                'predictedImageResult.id',
                'predictedImageResult.inspectionResultId',
                'predictedImageResult.imageId',
                'predictedImageResult.captureDate',
                'predictedImageResult.resultCode',
                'predictedImageResult.createdAt',
            ])
            .leftJoinAndSelect(
                'predictedImageResult.imageResultLabels',
                'predictedLabels',
            )
            .leftJoinAndSelect('predictedImageResult.image', 'predictedImage')
            .orderBy('inspection.updatedAt', 'DESC');

        const inspectionResult = await queryBuilder.getOne();

        if (!inspectionResult) {
            throw new NotFoundException(
                `Inspection result for component ID ${componentId} not found`,
            );
        }

        return inspectionResult;
    }

    /**
     * Get the previous component (older) before a specified component ID.
     *
     * The component returned will be the one created AFTER the reference component
     * (with a larger createdAt value, i.e., a previous component in timeline).
     * This is determined by finding the component with the largest createdAt value
     * among those with an ID less than the provided componentId.
     */
    async getNextComponent(
        componentId: string,
        captureIds?: string[],
        defectTypes?: string[],
    ) {
        const currentComponent = await this.componentRepository
            .createQueryBuilder('component')
            .select(['component.createdAt'])
            .where('component.id = :componentId', { componentId })
            .getOne();

        if (!currentComponent) {
            throw new NotFoundException(
                `Component with ID ${componentId} not found`,
            );
        }

        const queryBuilder = this.inspectionResultRepository
            .createQueryBuilder('inspection')
            .leftJoin(
                'inspection.manualImageResults',
                'manualImageResult',
                'manualImageResult.type = :manualType',
                { manualType: 'manual' },
            )
            .addSelect([
                'manualImageResult.id',
                'manualImageResult.inspectionResultId',
                'manualImageResult.imageId',
                'manualImageResult.captureDate',
                'manualImageResult.resultCode',
                'manualImageResult.createdAt',
            ])
            .leftJoinAndSelect(
                'manualImageResult.imageResultLabels',
                'manualLabels',
            )
            .leftJoin(
                'inspection.predictedImageResults',
                'predictedImageResult',
                'predictedImageResult.type = :predictedType',
                { predictedType: 'predicted' },
            )
            .addSelect([
                'predictedImageResult.id',
                'predictedImageResult.inspectionResultId',
                'predictedImageResult.imageId',
                'predictedImageResult.captureDate',
                'predictedImageResult.resultCode',
                'predictedImageResult.createdAt',
            ])
            .leftJoinAndSelect(
                'predictedImageResult.imageResultLabels',
                'predictedLabels',
            )
            .leftJoinAndSelect('predictedImageResult.image', 'predictedImage')
            .leftJoinAndSelect('manualImageResult.image', 'manualImage')
            .innerJoinAndSelect('inspection.component', 'component')
            .where('component.createdAt > :createdAt', {
                createdAt: currentComponent.createdAt,
            })
            .orderBy('component.createdAt', 'ASC')
            .take(1);

        // Apply defect type filtering
        this.applyDefectTypeFiltering(queryBuilder, defectTypes);

        // For capture ID filtering
        if (captureIds && captureIds.length > 0) {
            const ids = captureIds.flatMap(id =>
                id.split(',').map(s => s.trim()),
            );

            queryBuilder.andWhere(
                new Brackets(qb => {
                    qb.where('manualImage.captureId IN (:...ids)', {
                        ids,
                    }).orWhere('predictedImage.captureId IN (:...ids)', {
                        ids,
                    });
                }),
            );
        }

        const nextComponent = await queryBuilder.getOne();

        if (!nextComponent) {
            throw new NotFoundException(
                `No next component found after component ID ${componentId}`,
            );
        }

        return nextComponent;
    }

    /**
     * Apply defect type filtering to a query builder
     */
    private applyDefectTypeFiltering(
        queryBuilder: any,
        defectTypes?: string[],
    ): void {
        if (!defectTypes || defectTypes.length === 0) {
            return;
        }

        const types = defectTypes.flatMap(t => t.split(',').map(s => s.trim()));

        // Check if "Ok" is in the filter
        const hasOkFilter = types.includes('Ok');
        const otherTypes = types.filter(t => t !== 'Ok');

        if (hasOkFilter && otherTypes.length > 0) {
            // Both "Ok" and other defect types are selected
            queryBuilder.andWhere(
                new Brackets(qb => {
                    // Components with no labels AND classification 2, type 1 or 2
                    qb.where(
                        new Brackets(subQb => {
                            subQb
                                .where('inspection.resultCode = :resultCode', {
                                    resultCode: 2,
                                })
                                .andWhere('manualLabels.id IS NULL')
                                .andWhere('predictedLabels.id IS NULL');
                        }),
                    ).orWhere(
                        // Components with "Ok" labels or the specified defect types
                        new Brackets(subQb => {
                            const allTypes = [
                                this.configService.defaultLabels.ok,
                                ...otherTypes,
                            ];
                            subQb
                                .where('manualLabels.label IN (:...allTypes)', {
                                    allTypes,
                                })
                                .orWhere(
                                    'predictedLabels.label IN (:...allTypes)',
                                    {
                                        allTypes,
                                    },
                                );
                        }),
                    );
                }),
            );
        } else if (hasOkFilter) {
            // Only "Ok" is selected - components with no defect labels or explicit "Ok" labels
            queryBuilder.andWhere(
                new Brackets(qb => {
                    qb.where(
                        new Brackets(subQb => {
                            subQb
                                .where('inspection.resultCode = :resultCode', {
                                    resultCode: 2,
                                })
                                .andWhere('manualLabels.id IS NULL')
                                .andWhere('predictedLabels.id IS NULL');
                        }),
                    ).orWhere(
                        // Components with explicit "Ok" labels (components without labels are assumed OK)
                        new Brackets(subQb => {
                            subQb
                                .where('manualLabels.label = :okLabel', {
                                    okLabel:
                                        this.configService.defaultLabels.ok,
                                })
                                .orWhere('predictedLabels.label = :okLabel', {
                                    okLabel:
                                        this.configService.defaultLabels.ok,
                                });
                        }),
                    );
                }),
            );
        } else if (otherTypes.length > 0) {
            // Only other defect types are selected
            queryBuilder.andWhere(
                new Brackets(qb => {
                    qb.where('manualLabels.label IN (:...otherTypes)', {
                        otherTypes,
                    }).orWhere('predictedLabels.label IN (:...otherTypes)', {
                        otherTypes,
                    });
                }),
            );
        }
    }

    /**
     * Filter by whether AI found any predicted labels.
     */
    private applyAiDefectFiltering(queryBuilder: any, aiDefect?: string): void {
        if (!aiDefect || aiDefect === 'all') return;
        if (aiDefect === 'defect') {
            queryBuilder.andWhere('predictedLabels.id IS NOT NULL');
        } else if (aiDefect === 'no-defect') {
            queryBuilder.andWhere('predictedLabels.id IS NULL');
        }
    }

    /**
     * Filter by whether a manual annotation exists.
     */
    private applyAnnotationFiltering(
        queryBuilder: any,
        annotation?: string,
    ): void {
        if (!annotation || annotation === 'all') return;
        if (annotation === 'annotated') {
            queryBuilder.andWhere('manualLabels.id IS NOT NULL');
        } else if (annotation === 'not-annotated') {
            queryBuilder.andWhere('manualLabels.id IS NULL');
        }
    }

    /**
     * Filter by agreement or mismatch between AI prediction and human annotation.
     * Uses EXISTS subqueries to avoid multi-row join artefacts.
     */
    private applyAiVsHumanFiltering(
        queryBuilder: any,
        aiVsHuman?: string,
    ): void {
        if (!aiVsHuman || aiVsHuman === 'all') return;

        const hasPredictedLabels = `EXISTS (
            SELECT 1 FROM image_result ir
            INNER JOIN image_result_label irl ON irl.image_result_id = ir.id
            WHERE ir.inspection_result_id = inspection.id AND ir.type = 'predicted'
        )`;
        const hasManualAnnotation = `EXISTS (
            SELECT 1 FROM image_result ir
            INNER JOIN image_result_label irl ON irl.image_result_id = ir.id
            WHERE ir.inspection_result_id = inspection.id AND ir.type = 'manual'
        )`;
        const hasManualNonOkLabel = `EXISTS (
            SELECT 1 FROM image_result ir
            INNER JOIN image_result_label irl ON irl.image_result_id = ir.id
            WHERE ir.inspection_result_id = inspection.id AND ir.type = 'manual' AND irl.label != 'Ok'
        )`;

        // Only compare when a manual annotation exists
        queryBuilder.andWhere(hasManualAnnotation);

        if (aiVsHuman === 'mismatch') {
            queryBuilder.andWhere(
                new Brackets(qb => {
                    // AI NOK + Human OK
                    qb.where(
                        `(${hasPredictedLabels} AND NOT ${hasManualNonOkLabel})`,
                    )
                        // AI OK + Human NOK
                        .orWhere(
                            `(NOT ${hasPredictedLabels} AND ${hasManualNonOkLabel})`,
                        );
                }),
            );
        } else if (aiVsHuman === 'agreement') {
            queryBuilder.andWhere(
                new Brackets(qb => {
                    // Both NOK
                    qb.where(
                        `(${hasPredictedLabels} AND ${hasManualNonOkLabel})`,
                    )
                        // Both OK
                        .orWhere(
                            `(NOT ${hasPredictedLabels} AND NOT ${hasManualNonOkLabel})`,
                        );
                }),
            );
        }
    }

    /**
     * Get all component results with optional filtering
     */
    async getComponentResults(params: {
        limit?: number;
        offset?: number;
        startDate?: Date;
        endDate?: Date;
        captureIds?: string[];
        componentIds?: string[];
        defectTypes?: string[];
        sort?: string;
        order?: 'asc' | 'desc';
        aiDefect?: string;
        annotation?: string;
        aiVsHuman?: string;
    }) {
        const {
            limit = 10,
            offset = 0,
            startDate,
            endDate,
            captureIds,
            componentIds,
            defectTypes,
            sort,
            order = 'desc',
            aiDefect,
            annotation,
            aiVsHuman,
        } = params;

        const sortDirection = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const queryBuilder = this.inspectionResultRepository
            .createQueryBuilder('inspection')
            // Inner join with component as inspection results should always have a component
            .innerJoinAndSelect('inspection.component', 'component')
            // Manual image results
            .leftJoin(
                'inspection.manualImageResults',
                'manualImageResult',
                'manualImageResult.type = :manualType',
                { manualType: 'manual' },
            )
            .addSelect([
                'manualImageResult.id',
                'manualImageResult.inspectionResultId',
                'manualImageResult.imageId',
                'manualImageResult.captureDate',
                'manualImageResult.resultCode',
                'manualImageResult.createdAt',
            ])
            .leftJoinAndSelect(
                'manualImageResult.imageResultLabels',
                'manualLabels',
            )
            .leftJoinAndSelect('manualImageResult.image', 'manualImage')
            // Predicted image results
            .leftJoin(
                'inspection.predictedImageResults',
                'predictedImageResult',
                'predictedImageResult.type = :predictedType',
                { predictedType: 'predicted' },
            )
            .addSelect([
                'predictedImageResult.id',
                'predictedImageResult.inspectionResultId',
                'predictedImageResult.imageId',
                'predictedImageResult.captureDate',
                'predictedImageResult.resultCode',
                'predictedImageResult.createdAt',
            ])
            .leftJoinAndSelect(
                'predictedImageResult.imageResultLabels',
                'predictedLabels',
            )
            .leftJoinAndSelect('predictedImageResult.image', 'predictedImage');

        if (sort === 'aiDefectCount') {
            queryBuilder
                .addSelect(
                    `(SELECT COUNT(DISTINCT irl.id)
                      FROM image_result ir
                      LEFT JOIN image_result_label irl ON irl.image_result_id = ir.id
                      WHERE ir.inspection_result_id = inspection.id AND ir.type = 'predicted')`,
                    'aiDefectCount',
                )
                .orderBy('aiDefectCount', sortDirection);
        } else if (sort === 'manualDefectCount') {
            queryBuilder
                .addSelect(
                    `(SELECT COUNT(DISTINCT irl.id)
                      FROM image_result ir
                      LEFT JOIN image_result_label irl ON irl.image_result_id = ir.id
                      WHERE ir.inspection_result_id = inspection.id AND ir.type = 'manual' AND irl.label != 'Ok')`,
                    'manualDefectCount',
                )
                .orderBy('manualDefectCount', sortDirection);
        } else if (
            sort &&
            ['statusNOK', 'statusFN', 'statusFP', 'statusOK'].includes(sort)
        ) {
            // 5-mode status sort: compute hasPredicted/hasManualNok/hasManualOk once
            // in a subquery and reuse — avoids re-executing correlated subqueries per CASE branch
            const statsSubquery = queryBuilder
                .subQuery()
                .select('ir.inspection_result_id', 'inspId')
                .addSelect(
                    `MAX(CASE WHEN ir.type = 'predicted' AND irl.label IS NOT NULL THEN 1 ELSE 0 END)`,
                    'hasPredicted',
                )
                .addSelect(
                    `MAX(CASE WHEN ir.type = 'manual' AND irl.label != 'Ok' THEN 1 ELSE 0 END)`,
                    'hasManualNok',
                )
                .addSelect(
                    `MAX(CASE WHEN ir.type = 'manual' AND irl.label = 'Ok' THEN 1 ELSE 0 END)`,
                    'hasManualOk',
                )
                .from('image_result', 'ir')
                .leftJoin(
                    'image_result_label',
                    'irl',
                    'irl.image_result_id = ir.id',
                )
                .groupBy('ir.inspection_result_id')
                .getQuery();

            queryBuilder.leftJoin(
                `(${statsSubquery})`,
                'statusStats',
                'statusStats.inspId = inspection.id',
            );

            const isNOK = `(statusStats.hasPredicted = 1 AND (statusStats.hasManualOk = 0 OR statusStats.hasManualNok = 1))`;
            const isFN = `(statusStats.hasPredicted = 0 AND statusStats.hasManualNok = 1)`;
            const isFP = `(statusStats.hasPredicted = 1 AND statusStats.hasManualOk = 1 AND statusStats.hasManualNok = 0)`;

            let caseExpr: string;
            if (sort === 'statusNOK') {
                caseExpr = `(CASE WHEN ${isNOK} THEN 1 WHEN ${isFN} THEN 2 WHEN ${isFP} THEN 3 ELSE 4 END)`;
            } else if (sort === 'statusFN') {
                caseExpr = `(CASE WHEN ${isFN} THEN 1 WHEN ${isNOK} THEN 2 WHEN ${isFP} THEN 3 ELSE 4 END)`;
            } else if (sort === 'statusFP') {
                caseExpr = `(CASE WHEN ${isFP} THEN 1 WHEN ${isNOK} THEN 2 WHEN ${isFN} THEN 3 ELSE 4 END)`;
            } else {
                // statusOK: OK first, NOK last
                caseExpr = `(CASE WHEN ${isNOK} THEN 4 WHEN ${isFN} THEN 3 WHEN ${isFP} THEN 2 ELSE 1 END)`;
            }

            queryBuilder
                .addSelect(caseExpr, 'statusSortOrder')
                .orderBy('statusSortOrder', 'ASC');
        } else {
            queryBuilder.orderBy(
                (sort && SORT_COLUMN_MAP[sort]) || 'inspection.updatedAt',
                sortDirection,
            );
        }

        // Apply defect type filtering
        this.applyDefectTypeFiltering(queryBuilder, defectTypes);
        this.applyAiDefectFiltering(queryBuilder, aiDefect);
        this.applyAnnotationFiltering(queryBuilder, annotation);
        this.applyAiVsHumanFiltering(queryBuilder, aiVsHuman);

        // For capture ID filtering
        if (captureIds && captureIds.length > 0) {
            const ids = captureIds.flatMap(id =>
                id.split(',').map(s => s.trim()),
            );

            queryBuilder.andWhere(
                new Brackets(qb => {
                    qb.where('manualImage.captureId IN (:...ids)', {
                        ids,
                    }).orWhere('predictedImage.captureId IN (:...ids)', {
                        ids,
                    });
                }),
            );
        }

        // For component ID filtering
        if (componentIds && componentIds.length > 0) {
            const ids = componentIds.flatMap(id =>
                id.split(',').map(s => s.trim()),
            );

            queryBuilder.andWhere('component.id IN (:...componentIds)', {
                componentIds: ids,
            });
        }

        if (startDate) {
            queryBuilder.andWhere('inspection.createdAt >= :startDate', {
                startDate,
            });
        }
        if (endDate) {
            queryBuilder.andWhere('inspection.createdAt <= :endDate', {
                endDate,
            });
        }

        const [results, total] = await queryBuilder
            .take(limit)
            .skip(offset)
            .getManyAndCount();

        return {
            results,
            total,
            limit,
            offset,
        };
    }

    async getComponents(params: {
        limit?: number;
        offset?: number;
        startDate?: Date;
        endDate?: Date;
        componentType?: string;
    }) {
        const {
            limit = 10,
            offset = 0,
            startDate,
            endDate,
            componentType,
        } = params;

        const queryBuilder = this.componentRepository
            .createQueryBuilder('component')
            .leftJoinAndSelect('component.inspectionResult', 'inspectionResult')
            .orderBy('component.updatedAt', 'DESC');

        if (startDate) {
            queryBuilder.andWhere('component.createdAt >= :startDate', {
                startDate,
            });
        }
        if (endDate) {
            queryBuilder.andWhere('component.createdAt <= :endDate', {
                endDate,
            });
        }
        if (componentType) {
            queryBuilder.andWhere('component.componentType = :componentType', {
                componentType,
            });
        }

        const [results, total] = await queryBuilder
            .take(limit)
            .skip(offset)
            .getManyAndCount();

        return {
            results,
            total,
            limit,
            offset,
        };
    }

    async getFilters(): Promise<{
        captureIds: string[];
        defectTypes: string[];
    }> {
        this.logger.log(
            'Fetching unique capture IDs and defect types for filters',
        );

        // Get unique capture IDs from the image table
        const uniqueCaptureIds = await this.imageRepository
            .createQueryBuilder('image')
            .select('DISTINCT image.captureId', 'captureId')
            .orderBy('image.captureId', 'ASC')
            .getRawMany();

        // Get unique defect types from the image result labels
        const uniqueDefectTypes = await this.imageResultLabelRepository
            .createQueryBuilder('label')
            .select('DISTINCT label.label', 'label')
            .where('label.label NOT IN (:...okLabels)', {
                okLabels: ['Ok'],
            })
            .orderBy('label.label', 'ASC')
            .getRawMany();

        // Always include "Ok" as the first option
        const defectTypes = ['Ok'];

        // Add other defect types
        uniqueDefectTypes.forEach(item => {
            if (item.label && !['Ok'].includes(item.label)) {
                defectTypes.push(item.label);
            }
        });

        return {
            captureIds: uniqueCaptureIds.map(item => item.captureId),
            defectTypes,
        };
    }

    async clearAllHistory(): Promise<void> {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Truncate all tables in the correct order (respecting foreign key constraints)
            await queryRunner.query('DELETE FROM `image_result_label`');
            await queryRunner.query('DELETE FROM `image_result`');
            await queryRunner.query('DELETE FROM `inspection_result`');
            await queryRunner.query('DELETE FROM `image`');
            await queryRunner.query('DELETE FROM `component`');

            // Delete all files in the images directory
            const imagesDir = '/results/images';
            const exec = promisify(execCallback);

            try {
                await exec(`rm -rf ${imagesDir}/*`);
                await fs.mkdir(imagesDir, { recursive: true }); // Ensure the directory exists for future use
                this.logger.log(
                    `Cleared all component directories from ${imagesDir}`,
                );
            } catch (fsError) {
                this.logger.error(
                    `Error deleting files from ${imagesDir}:`,
                    fsError,
                );
                throw fsError;
            }

            await queryRunner.commitTransaction();
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    }
}
