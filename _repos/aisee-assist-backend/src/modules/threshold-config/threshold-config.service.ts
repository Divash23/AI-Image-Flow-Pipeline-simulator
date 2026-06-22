import {
    ConflictException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '../config/config.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import {
    ThresholdConfigResponseDto,
    ThresholdDefectClassDto,
    UpdateThresholdDto,
} from './dto/threshold-config.dto';

interface RedisThresholdOverride {
    threshold: number;
    active: boolean;
}

const REDIS_KEY_PREFIX = 'threshold:override:';
const REDIS_CHANNEL = 'threshold:config:changed';

@Injectable()
export class ThresholdConfigService {
    private readonly logger = new Logger(ThresholdConfigService.name);
    constructor(
        private readonly redisService: RedisService,
        private readonly configService: ConfigService,
        private readonly featureFlagsService: FeatureFlagsService,
        @InjectRepository(InspectionResultEntity)
        private readonly inspectionResultRepository: Repository<InspectionResultEntity>,
    ) {}

    /**
     * Loads defect class names from BCK_LABELS_MAPPING env var.
     * e.g. BCK_LABELS_MAPPING={"0":"Scratch","1":"Dent","2":"Stain"}
     * Returns empty array if BCK_LABELS_MAPPING is not set.
     * Classes have no default threshold — admin must explicitly enable each one.
     */
    private loadDefectClassNames(): string[] {
        const mapping = this.configService.bckLabelsMapping;

        if (!mapping || typeof mapping !== 'object') {
            this.logger.warn(
                'BCK_LABELS_MAPPING not configured, no defect classes available for threshold config',
            );
            return [];
        }

        return Object.entries(mapping)
            .map(([key, value]) => ({
                key: parseInt(key, 10),
                name: value as string,
            }))
            .sort((a, b) => a.key - b.key)
            .map(item => item.name);
    }

    private assertFeatureEnabled(): void {
        if (!this.featureFlagsService.isDynamicThresholdsEnabled()) {
            throw new NotFoundException(
                'Dynamic thresholds feature is not enabled',
            );
        }
    }

    async getAllThresholdConfigs(): Promise<ThresholdConfigResponseDto> {
        this.assertFeatureEnabled();
        const defectClasses: ThresholdDefectClassDto[] = [];

        for (const name of this.loadDefectClassNames()) {
            const override = await this.getOverride(name);

            defectClasses.push({
                defectClass: name,
                threshold: override ? override.threshold : 0,
                active: override ? override.active : false,
                isOverridden: !!override,
            });
        }

        return { defectClasses };
    }

    async updateThreshold(
        defectClass: string,
        dto: UpdateThresholdDto,
    ): Promise<ThresholdDefectClassDto> {
        this.assertFeatureEnabled();
        this.validateDefectClass(defectClass);
        await this.assertNoInspectionInProgress();

        const override: RedisThresholdOverride = {
            threshold: dto.threshold,
            active: dto.active,
        };

        const redisKey = `${REDIS_KEY_PREFIX}${defectClass}`;
        await this.redisService.set(redisKey, JSON.stringify(override));

        await this.redisService.publish(
            REDIS_CHANNEL,
            JSON.stringify({
                type: 'threshold_changed',
                data: {
                    defectClass,
                    threshold: override.threshold,
                    active: override.active,
                    source: 'override',
                },
            }),
        );

        this.logger.log(
            `Updated threshold for ${defectClass}: threshold=${override.threshold}, active=${override.active}`,
        );

        return {
            defectClass,
            threshold: override.threshold,
            active: override.active,
            isOverridden: true,
        };
    }

    async resetThreshold(
        defectClass: string,
    ): Promise<ThresholdDefectClassDto> {
        this.assertFeatureEnabled();
        this.validateDefectClass(defectClass);
        await this.assertNoInspectionInProgress();

        const redisKey = `${REDIS_KEY_PREFIX}${defectClass}`;
        await this.redisService.del(redisKey);

        await this.redisService.publish(
            REDIS_CHANNEL,
            JSON.stringify({
                type: 'threshold_reset',
                data: {
                    defectClass,
                    threshold: 0,
                    active: false,
                    source: 'override_removed',
                },
            }),
        );

        this.logger.log(
            `Reset threshold for ${defectClass} (override removed)`,
        );

        return {
            defectClass,
            threshold: 0,
            active: false,
            isOverridden: false,
        };
    }

    private async getOverride(
        defectClass: string,
    ): Promise<RedisThresholdOverride | null> {
        const redisKey = `${REDIS_KEY_PREFIX}${defectClass}`;
        const raw = await this.redisService.get(redisKey);

        if (!raw) return null;

        try {
            return JSON.parse(raw) as RedisThresholdOverride;
        } catch {
            this.logger.warn(
                `Invalid JSON in Redis for key ${redisKey}, ignoring override`,
            );
            return null;
        }
    }

    private validateDefectClass(defectClass: string): void {
        const classNames = this.loadDefectClassNames();
        const valid = classNames.includes(defectClass);
        if (!valid) {
            throw new NotFoundException(
                `Unknown defect class: ${defectClass}. Valid classes: ${classNames.join(', ')}`,
            );
        }
    }

    private async assertNoInspectionInProgress(): Promise<void> {
        const inProgress = await this.inspectionResultRepository
            .createQueryBuilder('inspection')
            .where('inspection.inspectionCompleted = :completed', {
                completed: false,
            })
            .orderBy('inspection.createdAt', 'DESC')
            .getOne();

        if (inProgress) {
            throw new ConflictException(
                'Cannot update thresholds while an inspection is in progress',
            );
        }
    }
}
