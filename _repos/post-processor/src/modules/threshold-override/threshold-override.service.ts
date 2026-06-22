import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '../config/config.service';
import { LabelRules } from '../recipe/types/recipe.types';

export interface ThresholdOverride {
  threshold: number;
  active: boolean;
}

export interface ThresholdResolution {
  threshold: number;
  source: string;
  shouldDrop: boolean;
}

@Injectable()
export class ThresholdOverrideService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ThresholdOverrideService.name);
  private readonly overrideCache = new Map<string, ThresholdOverride>();

  constructor(
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.loadOverridesFromRedis();
    await this.subscribeToConfigChanges();
  }

  async onModuleDestroy() {
    try {
      await this.redisService.unsubscribe(
        this.configService.threshold.redisChannel,
      );
    } catch (error) {
      this.logger.error(`Error unsubscribing from threshold channel: ${error}`);
    }
  }

  private async loadOverridesFromRedis(): Promise<void> {
    const { redisKeyPrefix } = this.configService.threshold;

    // Scan all keys matching the prefix pattern instead of hardcoded list
    try {
      const keys = await this.redisService.keys(`${redisKeyPrefix}*`);
      for (const key of keys) {
        const defectClass = key.substring(redisKeyPrefix.length);
        try {
          const raw = await this.redisService.get(key);
          if (raw) {
            const override = JSON.parse(raw) as ThresholdOverride;
            this.overrideCache.set(defectClass, override);
            this.logger.log(
              `Loaded override for ${defectClass}: threshold=${override.threshold}, active=${override.active}`,
            );
          }
        } catch (error) {
          this.logger.warn(
            `Failed to load override for ${defectClass}: ${error}`,
          );
        }
      }
    } catch (error) {
      this.logger.warn(
        `Failed to scan Redis for threshold overrides: ${error}`,
      );
    }

    this.logger.log(
      `Loaded ${this.overrideCache.size} threshold overrides from Redis`,
    );
  }

  private async subscribeToConfigChanges(): Promise<void> {
    const channel = this.configService.threshold.redisChannel;

    await this.redisService.subscribe(channel, async (_, message) => {
      try {
        const payload = JSON.parse(message);
        this.handleConfigChange(payload);
      } catch (error) {
        this.logger.error(`Error processing threshold config change: ${error}`);
      }
    });

    this.logger.log(`Subscribed to threshold config channel: ${channel}`);
  }

  private handleConfigChange(payload: {
    type: string;
    data: { defectClass: string; threshold: number; active: boolean };
  }): void {
    const { type, data } = payload;

    if (!data?.defectClass) {
      this.logger.warn(
        'Invalid threshold config change payload - missing defectClass',
      );
      return;
    }

    const { defectClass } = data;

    if (type === 'threshold_changed') {
      const override: ThresholdOverride = {
        threshold: data.threshold,
        active: data.active,
      };
      this.overrideCache.set(defectClass, override);
      this.logger.log(
        `Threshold override updated for ${defectClass}: threshold=${override.threshold}, active=${override.active}`,
      );
    } else if (type === 'threshold_reset') {
      this.overrideCache.delete(defectClass);
      this.logger.log(`Threshold override removed for ${defectClass}`);
    }
  }

  getOverride(defectClass: string): ThresholdOverride | null {
    return this.overrideCache.get(defectClass) || null;
  }

  hasOverride(defectClass: string): boolean {
    return this.overrideCache.has(defectClass);
  }

  /**
   * Resolve threshold for a label using the priority chain:
   * 1. Admin override (Redis) — highest priority, admins override everything
   * 2. Capture ID mapping
   * 3. Eval profile per-label threshold
   * 4. Eval profile default threshold
   * 5. .env global default
   */
  resolveThreshold(
    defectClass: string,
    captureId: string,
    captureIdThreshold: number | null,
    labelRules: LabelRules | null,
  ): ThresholdResolution {
    // Priority 1: Admin override from Redis (highest priority)
    // If override exists and is active, use it. If inactive, skip and
    // let the next threshold in the priority chain apply.
    const adminOverride = this.getOverride(defectClass);
    if (adminOverride && adminOverride.active) {
      return {
        threshold: adminOverride.threshold,
        source: 'admin_override',
        shouldDrop: false,
      };
    }

    // Priority 2: Capture ID-specific threshold
    if (captureIdThreshold !== null) {
      return {
        threshold: captureIdThreshold,
        source: `capture_id:${captureId}`,
        shouldDrop: false,
      };
    }

    // Priority 3: Evaluation profile per-label threshold
    if (labelRules?.labelThresholds?.[defectClass] !== undefined) {
      return {
        threshold: labelRules.labelThresholds[defectClass],
        source: 'eval_profile_label',
        shouldDrop: false,
      };
    }

    // Priority 4: Evaluation profile default threshold
    if (labelRules) {
      return {
        threshold: labelRules.defaultThreshold,
        source: 'eval_profile_default',
        shouldDrop: false,
      };
    }

    // Priority 5: .env global default
    return {
      threshold: this.configService.processing.confidenceThreshold,
      source: 'env_default',
      shouldDrop: false,
    };
  }
}
