import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

const REDIS_KEY_UPLOAD_MODE = 'mst:settings:upload-mode';
const REDIS_CHANNEL_UPLOAD_MODE = 'mst:config:upload-mode';
const DEFAULT_UPLOAD_MODE = 'instant';

export type UploadMode = 'instant' | 'deferred';

@Injectable()
export class SettingsService implements OnModuleInit {
    private readonly logger = new Logger(SettingsService.name);
    private currentUploadMode: UploadMode = DEFAULT_UPLOAD_MODE;

    constructor(private readonly redisService: RedisService) {}

    async onModuleInit() {
        // Get initial value from Redis or set default
        const savedMode = await this.redisService.get(REDIS_KEY_UPLOAD_MODE);
        if (savedMode) {
            this.currentUploadMode = savedMode as UploadMode;
            this.logger.log(
                `Upload mode loaded from Redis: ${this.currentUploadMode}`,
            );
        } else {
            // Set default in Redis
            await this.redisService.set(
                REDIS_KEY_UPLOAD_MODE,
                DEFAULT_UPLOAD_MODE,
            );
            this.logger.log(
                `Upload mode initialized to default: ${DEFAULT_UPLOAD_MODE}`,
            );
        }

        // Subscribe to config changes
        await this.redisService.subscribe(
            REDIS_CHANNEL_UPLOAD_MODE,
            async (_channel, message) => {
                this.currentUploadMode = message as UploadMode;
                this.logger.log(`Upload mode updated to: ${message}`);
            },
        );
    }

    getUploadMode(): UploadMode {
        return this.currentUploadMode;
    }

    async setUploadMode(mode: UploadMode): Promise<void> {
        // Save to Redis
        await this.redisService.set(REDIS_KEY_UPLOAD_MODE, mode);

        // Publish change notification
        await this.redisService.publish(REDIS_CHANNEL_UPLOAD_MODE, mode);

        // Update local cache
        this.currentUploadMode = mode;

        this.logger.log(`Upload mode set to: ${mode}`);
    }
}
