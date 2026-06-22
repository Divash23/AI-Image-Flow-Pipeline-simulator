import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import axios from 'axios';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '../config/config.service';

@Injectable()
export class SequenceService {
    private readonly logger = new Logger(SequenceService.name);
    private readonly SEQUENCE_STOP_CHANNEL = 'sequence:stop';
    private readonly luminaApiUrl: string | undefined;

    constructor(
        private readonly redisService: RedisService,
        private readonly configService: ConfigService,
    ) {
        this.luminaApiUrl = this.configService.luminaApiUrl;
        if (this.luminaApiUrl) {
            this.logger.log(`Lumina API URL: ${this.luminaApiUrl}`);
        } else {
            this.logger.warn('LUMINA_API_URL not configured');
        }
    }

    /**
     * Stop the currently running sequence
     *
     * Strategy:
     * 1. Try Lumina REST API (POST /api/integration/sequences/cancel) - for MST 3.0
     * 2. Fallback to Redis publish (sequence:stop) - for legacy camera-orchestrator
     */
    async fetchTotalImagesFromLumina(sequenceName: string): Promise<number> {
        if (!this.luminaApiUrl || !sequenceName) return 1;

        try {
            const url = `${this.luminaApiUrl.replace(/\/$/, '')}/api/sequences/${encodeURIComponent(sequenceName)}`;
            const { data } = await axios.get(url, { timeout: 5000 });

            return data.total_images ?? 1;
        } catch (error) {
            this.logger.warn(
                `Could not fetch sequence "${sequenceName}" from Lumina: ${
                    error instanceof Error ? error.message : error
                }`,
            );
            return 1;
        }
    }

    async stopSequence(): Promise<void> {
        this.logger.log('Attempting to stop sequence...');

        // Try Lumina REST API first (MST 3.0)
        try {
            if (!this.luminaApiUrl) {
                throw new Error('LUMINA_API_URL not configured');
            }

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const response = await fetch(
                `${this.luminaApiUrl}/api/integration/sequences/cancel`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    signal: controller.signal,
                },
            );

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(
                    `Lumina API returned ${response.status}: ${response.statusText}`,
                );
            }

            const data = await response.json();
            this.logger.log(
                `✓ Sequence stopped via Lumina API: ${JSON.stringify(data)}`,
            );
            return;
        } catch (luminaError) {
            const errorMsg =
                luminaError instanceof Error
                    ? luminaError.message
                    : String(luminaError);

            this.logger.warn(
                `Lumina API stop failed (${errorMsg}), trying Redis fallback...`,
            );

            // Fallback to Redis for legacy camera-orchestrator
            try {
                const message = JSON.stringify({
                    command: 'stop',
                    timestamp: Date.now(),
                });

                await this.redisService.publish(
                    this.SEQUENCE_STOP_CHANNEL,
                    message,
                );
                this.logger.log(
                    '✓ Stop command published to Redis (legacy mode)',
                );
                return;
            } catch (redisError) {
                const redisErrorMsg =
                    redisError instanceof Error
                        ? redisError.message
                        : String(redisError);

                this.logger.error(
                    `Both Lumina API and Redis stop failed. Lumina: ${errorMsg}, Redis: ${redisErrorMsg}`,
                );
                throw new HttpException(
                    'Failed to stop sequence via both Lumina API and Redis',
                    HttpStatus.INTERNAL_SERVER_ERROR,
                );
            }
        }
    }
}
