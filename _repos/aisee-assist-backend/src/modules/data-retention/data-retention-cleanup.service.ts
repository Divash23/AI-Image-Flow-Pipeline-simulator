import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataRetentionService } from './data-retention.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ImageEntity } from '../image/image.entity';
import { ComponentEntity } from '../component/component.entity';
import { WebsocketService } from '../websocket/websocket.service';
import * as fs from 'fs/promises';
import * as path from 'path';

const DELETED_FILEPATH = '_deleted_filepath';
const BATCH_SIZE = 100;

enum StorageAction {
    Cleanup = 'cleanup',
    WarnNonLiOverflow = 'warn-non-li-overflow',
    WarnLiOverflow = 'warn-li-overflow',
    Ok = 'ok',
}

@Injectable()
export class DataRetentionCleanupService implements OnModuleInit {
    private readonly logger = new Logger(DataRetentionCleanupService.name);
    private readonly imagesPath = '/results/images';
    private readonly CHECK_INTERVAL = 10 * 60 * 1000; // 10 minutes in milliseconds
    private readonly SPACE_TO_FREE = 500 * 1024 * 1024; // 500MB in bytes
    private isCheckingStorage = false;

    constructor(
        private readonly dataRetentionService: DataRetentionService,
        @InjectRepository(ImageEntity)
        private readonly imageRepository: Repository<ImageEntity>,
        @InjectRepository(ComponentEntity)
        private readonly componentRepository: Repository<ComponentEntity>,
        private readonly websocketService: WebsocketService,
    ) {}

    async onModuleInit() {
        this.logger.log('Initializing Data Retention Cleanup Service');
        this.startStorageCheck();
    }

    private startStorageCheck() {
        this.logger.log('Starting periodic storage check');
        this.checkStorageLimit().finally(() => {
            setTimeout(() => this.startStorageCheck(), this.CHECK_INTERVAL);
        });
    }

    private async checkStorageLimit() {
        if (this.isCheckingStorage) {
            this.logger.log('Storage check already in progress, skipping...');
            return;
        }

        try {
            this.isCheckingStorage = true;
            this.logger.log('Starting storage limit check...');

            const config = await this.dataRetentionService.getConfig();
            const currentSizeBytes = await this.calculateTotalSize(
                this.imagesPath,
            );
            const maxSizeBytes =
                config.config.maxStorageSizeGb * 1024 * 1024 * 1024;

            this.logger.log(
                `Current storage usage: ${(currentSizeBytes / (1024 * 1024 * 1024)).toFixed(2)}GB / ${config.config.maxStorageSizeGb}GB`,
            );

            // Use ceiling to match df's rounding behavior — df rounds 89.3% up to 90%
            // so we use Math.ceil to ensure the trigger fires at the same threshold df reports
            const usedPlusAvailable =
                config.volumeUsedGb + config.availableSpaceGb;
            const volumeAbove90 =
                usedPlusAvailable > 0 &&
                Math.ceil((config.volumeUsedGb / usedPlusAvailable) * 100) >=
                    90;

            const exceedsConfiguredMax = currentSizeBytes > maxSizeBytes;

            const liSizeGb = currentSizeBytes / (1024 * 1024 * 1024);
            const maxSizeGb = config.config.maxStorageSizeGb;
            const volumeUsedGb = config.volumeUsedGb;
            const nonLiUsedGb = Math.max(0, volumeUsedGb - liSizeGb);
            const volumeExceedsLimit = volumeUsedGb > maxSizeGb;
            const canReachLimitByClearingLi = nonLiUsedGb <= maxSizeGb;

            const action = this.determineStorageAction(
                volumeAbove90,
                exceedsConfiguredMax,
                volumeExceedsLimit,
                canReachLimitByClearingLi,
                config.config.autoCleanup,
            );

            if (action === StorageAction.Cleanup) {
                let bytesToFree: number;
                if (volumeAbove90 || exceedsConfiguredMax) {
                    // Cases 1 & 2: free LI excess only (or 500MB minimum)
                    const exceedingBytes = exceedsConfiguredMax
                        ? currentSizeBytes - maxSizeBytes
                        : 0;
                    bytesToFree = Math.max(exceedingBytes, this.SPACE_TO_FREE);
                } else {
                    // Case B: volume exceeds limit due to LI — free volume excess
                    bytesToFree = Math.max(
                        (volumeUsedGb - maxSizeGb) * 1024 * 1024 * 1024,
                        this.SPACE_TO_FREE,
                    );
                }

                if (volumeAbove90) {
                    this.logger.warn(
                        `Volume usage above 90% (${volumeUsedGb}GB / ${config.volumeTotalGb}GB). ` +
                            `Triggering cleanup, need to free at least: ${(bytesToFree / (1024 * 1024 * 1024)).toFixed(2)}GB`,
                    );
                } else if (volumeExceedsLimit) {
                    this.logger.warn(
                        `Volume usage (${volumeUsedGb.toFixed(1)}GB) exceeds limit (${maxSizeGb}GB). ` +
                            `LI images (${liSizeGb.toFixed(1)}GB) are causing the overflow. Auto-cleanup enabled — clearing.`,
                    );
                } else {
                    this.logger.warn(
                        `Storage limit exceeded. Current: ${liSizeGb.toFixed(2)}GB, ` +
                            `Max: ${maxSizeGb}GB. Need to free: ${(bytesToFree / (1024 * 1024 * 1024)).toFixed(2)}GB`,
                    );
                }

                await this.freeUpSpace(bytesToFree);
            } else if (action === StorageAction.WarnNonLiOverflow) {
                this.logger.warn(
                    `Volume usage (${volumeUsedGb.toFixed(1)}GB) exceeds limit (${maxSizeGb}GB). ` +
                        `Non-LI usage (${nonLiUsedGb.toFixed(1)}GB) alone exceeds the limit — cannot auto-clear.`,
                );
                this.websocketService.emitStorageNotification(
                    `Storage usage (${volumeUsedGb.toFixed(1)} GB) is above the configured limit (${maxSizeGb} GB). ` +
                        `Non-Line-Inspector data (${nonLiUsedGb.toFixed(1)} GB) alone exceeds the limit — ` +
                        `automatic cleanup of LI image data cannot bring usage below the target.`,
                );
            } else if (action === StorageAction.WarnLiOverflow) {
                this.logger.warn(
                    `Volume usage (${volumeUsedGb.toFixed(1)}GB) exceeds limit (${maxSizeGb}GB). ` +
                        `LI images (${liSizeGb.toFixed(1)}GB) are causing the overflow. Auto-cleanup disabled — sending warning.`,
                );
                this.websocketService.emitStorageNotification(
                    `Storage usage (${volumeUsedGb.toFixed(1)} GB) is above the configured limit (${maxSizeGb} GB). ` +
                        `Line Inspector images (${liSizeGb.toFixed(1)} GB) are contributing to the overflow. ` +
                        `Enable auto-cleanup or clear old inspection data manually.`,
                );
            } else {
                this.logger.log(
                    'Storage usage within limits, no cleanup needed',
                );
            }
        } catch (error) {
            this.logger.error('Error during storage check:', error);
        } finally {
            this.isCheckingStorage = false;
            this.logger.log('Storage check completed');
        }
    }

    private determineStorageAction(
        volumeAbove90: boolean,
        exceedsConfiguredMax: boolean,
        volumeExceedsLimit: boolean,
        canReachLimitByClearingLi: boolean,
        autoCleanup: boolean,
    ): StorageAction {
        if (volumeAbove90 || (exceedsConfiguredMax && autoCleanup)) {
            return StorageAction.Cleanup;
        }
        if (volumeExceedsLimit && !canReachLimitByClearingLi) {
            return StorageAction.WarnNonLiOverflow;
        }
        if (volumeExceedsLimit) {
            return autoCleanup
                ? StorageAction.Cleanup
                : StorageAction.WarnLiOverflow;
        }
        return StorageAction.Ok;
    }

    private async freeUpSpace(bytesToFree: number) {
        let freedBytes = 0;
        let totalInspectionsDeleted = 0;
        let totalErrors = 0;
        let oldestComponentId: string | null = null;

        this.logger.log(
            `Starting space cleanup, need to free ${(bytesToFree / (1024 * 1024 * 1024)).toFixed(2)}GB`,
        );

        while (freedBytes < bytesToFree) {
            // Get oldest component (inspection) that still has images
            // Use a subquery to find component IDs with non-deleted images
            const componentIdsWithImages = await this.imageRepository
                .createQueryBuilder('image')
                .select('DISTINCT image.componentId', 'componentId')
                .where('image.filepath != :deletedPath', {
                    deletedPath: DELETED_FILEPATH,
                })
                .getRawMany();

            if (componentIdsWithImages.length === 0) {
                this.logger.log('No more inspections to process');
                break;
            }

            const componentIds = componentIdsWithImages.map(
                (row: { componentId: string }) => row.componentId,
            );

            // Get the oldest component from these IDs
            const oldestComponent = await this.componentRepository
                .createQueryBuilder('component')
                .where('component.id IN (:...ids)', { ids: componentIds })
                .orderBy('component.timestamp', 'ASC')
                .limit(1)
                .getOne();

            if (!oldestComponent) {
                this.logger.log('No more inspections to process');
                break;
            }

            // Track the oldest component for notification
            if (oldestComponentId === null) {
                oldestComponentId = oldestComponent.id;
            }

            this.logger.log(
                `Processing inspection (component) ${oldestComponent.id} with timestamp ${oldestComponent.timestamp}`,
            );

            // Get all images for this component
            const images = await this.imageRepository
                .createQueryBuilder('image')
                .where('image.componentId = :componentId', {
                    componentId: oldestComponent.id,
                })
                .andWhere('image.filepath != :deletedPath', {
                    deletedPath: DELETED_FILEPATH,
                })
                .getMany();

            if (images.length === 0) {
                this.logger.log(
                    `No images found for component ${oldestComponent.id}, skipping`,
                );
                continue;
            }

            this.logger.log(
                `Deleting ${images.length} images for inspection ${oldestComponent.id}`,
            );

            // Delete all images for this component
            for (const image of images) {
                try {
                    const filePath = image.filepath;
                    // Skip azure images or images still uploading (no local file)
                    if (!filePath) {
                        await this.imageRepository.update(
                            { id: image.id },
                            { filepath: DELETED_FILEPATH },
                        );
                        continue;
                    }
                    const stats = await fs.stat(filePath);

                    // Delete the physical file
                    await fs.unlink(filePath);
                    freedBytes += stats.size;

                    // Update the database record
                    await this.imageRepository.update(
                        { id: image.id },
                        { filepath: DELETED_FILEPATH },
                    );

                    // Try to remove parent directory if empty
                    try {
                        const dirPath = path.dirname(filePath);
                        const remainingFiles = await fs.readdir(dirPath);
                        if (remainingFiles.length === 0) {
                            await fs.rmdir(dirPath);
                        }
                    } catch {
                        // Ignore directory removal errors
                    }
                } catch (error) {
                    totalErrors++;
                    this.logger.error(
                        `Error processing image ${image.filepath}:`,
                        error,
                    );

                    // If file doesn't exist, still mark it as deleted in DB
                    if ((error as Record<string, unknown>).code === 'ENOENT') {
                        await this.imageRepository.update(
                            { id: image.id },
                            { filepath: DELETED_FILEPATH },
                        );
                    }
                }
            }

            totalInspectionsDeleted++;

            // Send notification for the first (oldest) inspection deleted
            if (oldestComponentId === oldestComponent.id) {
                this.websocketService.emitStorageNotification(
                    `Oldest inspection (${oldestComponent.id}) deleted due to storage limit`,
                    {
                        componentId: oldestComponent.id,
                        timestamp: oldestComponent.timestamp.toISOString(),
                        imagesDeleted: images.length,
                        spaceFreedGb: parseFloat(
                            (freedBytes / (1024 * 1024 * 1024)).toFixed(2),
                        ),
                    },
                );
                this.logger.log(
                    `Sent notification for deleted inspection ${oldestComponent.id}`,
                );
            }

            if (freedBytes >= bytesToFree) {
                this.logger.log(
                    'Reached target space to free, stopping cleanup',
                );
                break;
            }
        }

        this.logger.log(
            `Storage cleanup completed:\n` +
                `- Inspections deleted: ${totalInspectionsDeleted}\n` +
                `- Space freed: ${(freedBytes / (1024 * 1024 * 1024)).toFixed(2)}GB\n` +
                `- Errors encountered: ${totalErrors}`,
        );
    }

    private async calculateTotalSize(dirPath: string): Promise<number> {
        const stats = await fs.stat(dirPath);

        if (stats.isFile()) {
            return stats.size;
        }

        let totalSize = 0;
        const files = await fs.readdir(dirPath);

        for (const file of files) {
            const filePath = path.join(dirPath, file);
            totalSize += await this.calculateTotalSize(filePath);
        }

        return totalSize;
    }

    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
    async cleanupOldImages() {
        try {
            this.logger.log('Starting daily cleanup of old images...');
            const config = await this.dataRetentionService.getConfig();

            if (!config.config.autoCleanup) {
                this.logger.log('Auto cleanup is disabled, skipping cleanup');
                return;
            }

            const cutoffDate = new Date();
            cutoffDate.setDate(
                cutoffDate.getDate() - config.config.retentionDays,
            );

            this.logger.log(
                `Cleaning up images older than ${cutoffDate.toISOString()} (${config.config.retentionDays} days)`,
            );

            let totalDeletedSize = 0;
            let totalDeletedFiles = 0;
            let totalErrors = 0;

            while (true) {
                const images = await this.imageRepository
                    .createQueryBuilder('image')
                    .where('image.filepath != :deletedPath', {
                        deletedPath: DELETED_FILEPATH,
                    })
                    .andWhere('image.createdAt < :cutoffDate', { cutoffDate })
                    .limit(BATCH_SIZE)
                    .getMany();

                if (images.length === 0) {
                    this.logger.log('No more old images to process');
                    break;
                }

                this.logger.log(
                    `Processing batch of ${images.length} old images`,
                );

                for (const image of images) {
                    try {
                        const filePath = image.filepath;
                        // Skip azure images or images with no local file
                        if (!filePath) {
                            await this.imageRepository.update(
                                { id: image.id },
                                { filepath: DELETED_FILEPATH },
                            );
                            totalDeletedFiles++;
                            continue;
                        }
                        const stats = await fs.stat(filePath);

                        // Delete the physical file
                        await fs.unlink(filePath);
                        totalDeletedSize += stats.size;
                        totalDeletedFiles++;

                        // Update the database record
                        await this.imageRepository.update(
                            { id: image.id },
                            { filepath: DELETED_FILEPATH },
                        );

                        this.logger.log(
                            `[${totalDeletedFiles}] Deleted old image ${filePath} ` +
                                `(${(stats.size / (1024 * 1024)).toFixed(2)}MB), ` +
                                `Total freed: ${(totalDeletedSize / (1024 * 1024 * 1024)).toFixed(2)}GB`,
                        );

                        // Try to remove parent directory if empty
                        try {
                            const dirPath = path.dirname(filePath);
                            const remainingFiles = await fs.readdir(dirPath);
                            if (remainingFiles.length === 0) {
                                await fs.rmdir(dirPath);
                                this.logger.log(
                                    `Removed empty folder: ${dirPath}`,
                                );
                            }
                        } catch (error) {
                            this.logger.error(
                                `Error checking/removing empty folder: ${path.dirname(filePath)}`,
                                error,
                            );
                        }
                    } catch (error) {
                        totalErrors++;
                        this.logger.error(
                            `Error processing image ${image.filepath}:`,
                            error,
                        );

                        // If file doesn't exist, still mark it as deleted in DB
                        if (
                            (error as Record<string, unknown>).code === 'ENOENT'
                        ) {
                            await this.imageRepository.update(
                                { id: image.id },
                                { filepath: DELETED_FILEPATH },
                            );
                            this.logger.log(
                                `Marked non-existent file ${image.filepath} as deleted in DB`,
                            );
                        }
                    }
                }
            }

            this.logger.log(
                `Daily cleanup completed:\n` +
                    `- Files deleted: ${totalDeletedFiles}\n` +
                    `- Space freed: ${(totalDeletedSize / (1024 * 1024 * 1024)).toFixed(2)}GB\n` +
                    `- Errors encountered: ${totalErrors}`,
            );
        } catch (error) {
            this.logger.error('Error during daily cleanup:', error);
        }
    }

    async runCleanupManually() {
        this.logger.log('Starting manual cleanup...');
        await this.cleanupOldImages();
    }
}
