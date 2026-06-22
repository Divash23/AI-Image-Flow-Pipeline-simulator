import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DataRetentionConfig } from './data-retention.entity';
import { DataRetentionConfigResponse } from './dto/data-retention.dto';
import { ComponentEntity } from '../component/component.entity';
import { promisify } from 'util';
import { exec } from 'child_process';
import * as path from 'path';
import { RedisService } from '../redis/redis.service';

const execAsync = promisify(exec);

// Redis key for data retention config
const DATA_RETENTION_CONFIG_KEY = 'data-retention:config';

@Injectable()
export class DataRetentionService {
    private readonly logger = new Logger(DataRetentionService.name);

    constructor(
        private readonly redisService: RedisService,
        @InjectRepository(ComponentEntity)
        private readonly componentRepository: Repository<ComponentEntity>,
    ) {}

    async getConfig(): Promise<DataRetentionConfigResponse> {
        const [config, currentSizeGb, volumeStats] = await Promise.all([
            this.getLatestConfig(),
            this.calculateImagesFolderSize(),
            this.getVolumeStats(),
        ]);

        // Calculate inspection counts after we have the required values
        const inspectionCounts = await this.calculateInspectionCounts(
            currentSizeGb,
            config.maxStorageSizeGb,
            volumeStats.usedGb,
        );

        return {
            config,
            currentSizeGb,
            availableSpaceGb: volumeStats.availableGb,
            volumeTotalGb: volumeStats.totalGb,
            volumeUsedGb: volumeStats.usedGb,
            currentInspectionsCount: inspectionCounts.current,
            maxInspectionsCount: inspectionCounts.max,
        };
    }

    private async calculateInspectionCounts(
        currentSizeGb: number,
        maxStorageSizeGb: number,
        volumeUsedGb: number,
    ): Promise<{ current: number; max: number }> {
        // Count distinct components (inspections) that have images
        const currentCount = await this.componentRepository
            .createQueryBuilder('component')
            .innerJoin('component.images', 'image')
            .where('image.filepath != :deletedPath', {
                deletedPath: '_deleted_filepath',
            })
            .getCount();

        // Estimate max inspections based on average inspection size
        // If we have data, calculate average; otherwise use a conservative estimate
        let avgInspectionSizeGb = 0.1; // Default: 100MB per inspection
        if (currentCount > 0 && currentSizeGb > 0) {
            avgInspectionSizeGb = currentSizeGb / currentCount;
        }

        // Calculate remaining capacity relative to total volume usage —
        // consistent with how the warning cases compare total volume against the limit
        const remainingCapacityGb = Math.max(
            0,
            maxStorageSizeGb - volumeUsedGb,
        );
        const maxCount =
            currentCount +
            Math.floor(remainingCapacityGb / avgInspectionSizeGb);

        return {
            current: currentCount,
            max: maxCount,
        };
    }

    private async getLatestConfig(): Promise<DataRetentionConfig> {
        const exists = await this.redisService.exists(
            DATA_RETENTION_CONFIG_KEY,
        );
        if (!exists) {
            return this.createDefaultConfig();
        }

        const configData = await this.redisService.getHash(
            DATA_RETENTION_CONFIG_KEY,
        );
        return this.parseConfigFromRedis(configData);
    }

    private parseConfigFromRedis(
        configData: Record<string, string>,
    ): DataRetentionConfig {
        if (!configData.maxStorageSizeGb) {
            throw new Error(
                'Data retention config is missing required field: maxStorageSizeGb',
            );
        }
        const config = new DataRetentionConfig();
        config.id = parseInt(configData.id || '1', 10);
        config.retentionDays = parseInt(configData.retentionDays || '90', 10);
        config.maxStorageSizeGb = parseFloat(configData.maxStorageSizeGb);
        config.autoCleanup = configData.autoCleanup === 'true';
        config.createdAt = new Date(
            configData.createdAt || new Date().toISOString(),
        );
        config.updatedAt = new Date(
            configData.updatedAt || new Date().toISOString(),
        );
        return config;
    }

    private async createDefaultConfig(): Promise<DataRetentionConfig> {
        const now = new Date().toISOString();
        const volumeStats = await this.getVolumeStats();
        const config = new DataRetentionConfig();
        config.id = 1;
        config.retentionDays = 90;
        config.maxStorageSizeGb = volumeStats.totalGb;
        config.autoCleanup = true;
        config.createdAt = new Date(now);
        config.updatedAt = new Date(now);

        await this.redisService.setHash(DATA_RETENTION_CONFIG_KEY, {
            id: config.id.toString(),
            retentionDays: config.retentionDays.toString(),
            maxStorageSizeGb: config.maxStorageSizeGb.toString(),
            autoCleanup: config.autoCleanup.toString(),
            createdAt: now,
            updatedAt: now,
        });

        return config;
    }

    private async calculateImagesFolderSize(): Promise<number> {
        if (process.env.NODE_ENV === 'development') return 0;
        const imagesPath = path.join('/results', 'images');
        try {
            const { stdout } = await execAsync(`du -sb ${imagesPath}`);
            const sizeInBytes = parseInt(stdout.split('\t')[0], 10);
            return Number((sizeInBytes / (1024 * 1024 * 1024)).toFixed(2)); // Convert to GB with 2 decimal places
        } catch {
            return 0;
        }
    }

    private async getVolumeStats(): Promise<{
        totalGb: number;
        usedGb: number;
        availableGb: number;
    }> {
        try {
            // df output format: Filesystem 1B-blocks Used Available Use% Mounted
            const { stdout } = await execAsync(`df -B1 /results | tail -n 1`);
            const parts = stdout.trim().split(/\s+/);
            const toGb = (bytes: number) =>
                Number((bytes / (1024 * 1024 * 1024)).toFixed(2));
            return {
                totalGb: toGb(parseInt(parts[parts.length - 5], 10)),
                usedGb: toGb(parseInt(parts[parts.length - 4], 10)),
                availableGb: toGb(parseInt(parts[parts.length - 3], 10)),
            };
        } catch (error) {
            this.logger.error('Error getting volume stats:', error);
            return { totalGb: 0, usedGb: 0, availableGb: 0 };
        }
    }

    async updateConfig(
        retentionDays?: number,
        maxStorageSizeGb?: number,
        autoCleanup?: boolean,
    ): Promise<any> {
        try {
            const [volumeStats, currentUsageGb] = await Promise.all([
                this.getVolumeStats(),
                this.calculateImagesFolderSize(),
            ]);
            // Validate storage size against physical volume size
            if (maxStorageSizeGb !== undefined) {
                this.logger.log(
                    `Storage metrics - Volume total: ${volumeStats.totalGb} GB, ` +
                        `Volume used: ${volumeStats.usedGb} GB, ` +
                        `Available: ${volumeStats.availableGb} GB, ` +
                        `Images folder: ${currentUsageGb} GB`,
                );

                if (maxStorageSizeGb > volumeStats.totalGb) {
                    throw new BadRequestException(
                        `Cannot set storage limit to ${maxStorageSizeGb} GB. ` +
                            `Volume total size is ${volumeStats.totalGb} GB.`,
                    );
                }
            }

            const config = await this.getLatestConfig();
            const updateData: Record<string, string> = {};

            if (retentionDays !== undefined) {
                updateData.retentionDays = retentionDays.toString();
                config.retentionDays = retentionDays;
            }
            if (maxStorageSizeGb !== undefined) {
                updateData.maxStorageSizeGb = maxStorageSizeGb.toString();
                config.maxStorageSizeGb = maxStorageSizeGb;
            }
            if (autoCleanup !== undefined) {
                updateData.autoCleanup = autoCleanup.toString();
                config.autoCleanup = autoCleanup;
            }

            if (Object.keys(updateData).length > 0) {
                updateData.updatedAt = new Date().toISOString();
                config.updatedAt = new Date(updateData.updatedAt);

                // Update only the changed fields in Redis
                await this.redisService.setHash(
                    DATA_RETENTION_CONFIG_KEY,
                    updateData,
                );
            }

            const inspectionCounts = await this.calculateInspectionCounts(
                currentUsageGb,
                config.maxStorageSizeGb,
                volumeStats.usedGb,
            );

            return {
                config,
                currentSizeGb: currentUsageGb,
                availableSpaceGb: volumeStats.availableGb,
                volumeTotalGb: volumeStats.totalGb,
                volumeUsedGb: volumeStats.usedGb,
                currentInspectionsCount: inspectionCounts.current,
                maxInspectionsCount: inspectionCounts.max,
            };
        } catch (e) {
            throw e;
        }
    }
}
