import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '../config/config.service';

const REDIS_KEY_LABELS = 'config:hub:labels';
const REDIS_CHANNEL_UPDATED = 'config:hub:updated';

@Injectable()
export class ConfigHubRedisListenerService implements OnModuleInit {
    private readonly logger = new Logger(ConfigHubRedisListenerService.name);

    constructor(
        private readonly redisService: RedisService,
        private readonly configService: ConfigService,
    ) {}

    async onModuleInit() {
        this.logger.log('Initializing config hub Redis listener...');

        // Load labels from Redis if already present (e.g. config hub started before backend)
        const existing = await this.redisService.get(REDIS_KEY_LABELS);
        if (existing) {
            try {
                const mapping = JSON.parse(existing) as Record<string, string>;
                this.configService.setLabelsMapping(mapping);
                this.logger.log(
                    `Loaded ${Object.keys(mapping).length} labels from Redis key ${REDIS_KEY_LABELS}`,
                );
            } catch {
                this.logger.warn('Failed to parse existing labels from Redis');
            }
        } else {
            this.logger.log(
                `No labels in Redis yet (key: ${REDIS_KEY_LABELS}). Awaiting config hub push.`,
            );
        }

        // Subscribe to config hub updates
        await this.redisService.subscribe(
            REDIS_CHANNEL_UPDATED,
            async (_channel, _message) => {
                const raw = await this.redisService.get(REDIS_KEY_LABELS);
                if (!raw) return;
                try {
                    const mapping = JSON.parse(raw) as Record<string, string>;
                    this.configService.setLabelsMapping(mapping);
                    this.logger.log(
                        `Labels mapping updated from config hub: ${Object.keys(mapping).length} classes`,
                    );
                } catch {
                    this.logger.error(
                        'Failed to parse labels mapping from Redis after config:hub:updated',
                    );
                }
            },
        );
    }
}
