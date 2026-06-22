import {
    Injectable,
    Logger,
    OnModuleInit,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '../config/config.service';
import { ComponentEntity } from '../component/component.entity';
import { RedisService } from '../redis/redis.service';
import { SequenceService } from '../sequence/sequence.service';
import { ComponentParametersService } from '../component-parameters/component-parameters.service';

interface LuminaSettings {
    exposureTime: number;
    gain: number;
    pixelFormat: string;
    triggerMode: boolean;
    triggerSource: string;
    binningHorizontal: number;
    binningVertical: number;
}

interface LuminaSequence {
    name: string;
    steps: number;
    filePath?: string;
}

@Injectable()
export class CameraService implements OnModuleInit {
    private readonly logger = new Logger(CameraService.name);
    private readonly luminaApiUrl: string | undefined;

    constructor(
        private readonly configService: ConfigService,
        private readonly redisService: RedisService,
        private readonly sequenceService: SequenceService,
        @InjectRepository(ComponentEntity)
        private readonly componentRepository: Repository<ComponentEntity>,
        private readonly componentParametersService: ComponentParametersService,
    ) {
        this.luminaApiUrl = this.configService.luminaApiUrl;
        if (this.luminaApiUrl) {
            this.logger.log(
                `Using Lumina API for camera operations: ${this.luminaApiUrl}`,
            );
        } else {
            this.logger.warn(
                'LUMINA_API_URL not set - Lumina camera operations disabled',
            );
        }
    }

    async onModuleInit() {
        this.logger.log('Camera service initialized');
    }

    /**
     * Gets settings for a specific camera via Lumina API
     */
    async getCameraSettingsById(id: string): Promise<any> {
        this.logger.log(`Getting settings for camera with ID: ${id}`);

        if (!this.luminaApiUrl) {
            throw new Error('LUMINA_API_URL not configured');
        }

        try {
            const response = await fetch(
                `${this.luminaApiUrl}/api/integration/cameras/${id}/settings`,
            );

            if (!response.ok) {
                if (response.status === 404) {
                    throw new NotFoundException(
                        `Camera ${id} not found in Lumina`,
                    );
                }
                throw new Error(
                    `Lumina API returned ${response.status}: ${response.statusText}`,
                );
            }

            const luminaSettings: LuminaSettings = await response.json();

            // Map Lumina settings format to expected format
            const settings = {
                exposureTime: luminaSettings.exposureTime,
                gain: luminaSettings.gain,
                pixelFormat: luminaSettings.pixelFormat,
                triggerMode: luminaSettings.triggerMode,
                triggerSource: luminaSettings.triggerSource,
                binningHorizontal: luminaSettings.binningHorizontal,
                binningVertical: luminaSettings.binningVertical,
            };

            this.logger.log(
                `Successfully loaded settings for camera ${id} from Lumina API`,
            );
            return settings;
        } catch (error) {
            if (error instanceof NotFoundException) {
                throw error;
            }
            this.logger.error(
                `Error loading settings for camera ${id} from Lumina:`,
                error,
            );
            throw new Error(
                `Failed to load camera settings from Lumina: ${(error as Error).message}`,
            );
        }
    }

    /**
     * Triggers a capture sequence via Redis
     * @param sequenceName The sequence name to trigger
     * @param triggerUid Optional trigger UID for tracking
     */
    async triggerSequence(
        sequenceName: string,
        triggerUid?: string,
    ): Promise<void> {
        this.logger.log(`Triggering sequence: ${sequenceName}`);

        const activeParams =
            this.componentParametersService.getActiveParameters();
        const paramPrefix =
            activeParams && Object.keys(activeParams).length > 0
                ? Object.values(activeParams)
                      .filter(v => v !== undefined && v !== null && v !== '')
                      .join('_') + '_'
                : '';
        const uid = triggerUid || `${paramPrefix}${Date.now()}`;

        const totalImages =
            await this.sequenceService.fetchTotalImagesFromLumina(sequenceName);
        await this.preCreateComponent(uid, totalImages);

        const channel = 'sequence:trigger';
        const message = JSON.stringify({
            sequenceName,
            triggerUid: uid,
        });

        try {
            await this.redisService.publish(channel, message);
            this.logger.log(
                `Successfully triggered sequence '${sequenceName}' (uid=${uid}, totalImages=${totalImages}) via Redis`,
            );
        } catch (error) {
            this.logger.error(
                `Failed to trigger sequence '${sequenceName}':`,
                error,
            );
            throw new Error(
                `Failed to trigger sequence: ${(error as Error).message}`,
            );
        }
    }

    private async preCreateComponent(
        uid: string,
        expectedTotalImages: number,
    ): Promise<void> {
        try {
            await this.componentRepository.insert({
                id: uid,
                timestamp: new Date(),
                expectedTotalImages,
            });
        } catch (err: any) {
            if (err?.code !== 'ER_DUP_ENTRY') {
                this.logger.warn(
                    `Could not pre-create component ${uid}: ${err?.message}`,
                );
            }
        }
    }

    /**
     * Stops the current sequence.
     *
     * Strategy:
     * 1. Try Lumina REST API (POST /api/integration/sequences/cancel) - for MST 3.0
     * 2. Fallback to Redis publish (sequence:stop) - for legacy camera-orchestrator
     */
    async stopSequence(): Promise<void> {
        this.logger.log('Stopping sequence');

        // Try Lumina REST API first (MST 3.0)
        try {
            const luminaApiUrl = this.luminaApiUrl;
            if (!luminaApiUrl) {
                throw new Error('LUMINA_API_URL not configured');
            }

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const response = await fetch(
                `${luminaApiUrl}/api/integration/sequences/cancel`,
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
                const channel = 'sequence:stop';
                const message = JSON.stringify({
                    stopAt: Date.now().toString(),
                });

                await this.redisService.publish(channel, message);
                this.logger.log(
                    'Successfully published sequence stop via Redis',
                );
            } catch (redisError) {
                this.logger.error(
                    'Failed to stop sequence via Redis:',
                    redisError,
                );
                throw new Error(
                    `Failed to stop sequence: ${(redisError as Error).message}`,
                );
            }
        }
    }

    /**
     * Gets the list of available capture sequences.
     * Prioritizes Lumina API; falls back to BCK_ORCHESTRATOR_SEQUENCES env.
     * Returns empty array if neither is available.
     * @returns Array of sequence names
     */
    async getSequences(): Promise<string[]> {
        this.logger.log('Getting available sequences');

        // Try Lumina API first
        if (this.luminaApiUrl) {
            try {
                const response = await fetch(
                    `${this.luminaApiUrl}/api/integration/sequences`,
                );

                if (response.ok) {
                    const sequences: LuminaSequence[] = await response.json();
                    const sequenceNames = sequences.map(s => s.name).sort();
                    this.logger.log(
                        `✓ Found ${sequenceNames.length} sequences via Lumina API`,
                    );
                    return sequenceNames;
                } else {
                    this.logger.warn(
                        `Lumina API returned ${response.status}, falling back to env config`,
                    );
                }
            } catch (error) {
                this.logger.warn(
                    `Failed to fetch from Lumina: ${(error as Error).message}`,
                );
            }
        } else {
            this.logger.log('LUMINA_API_URL not configured');
        }

        // Fallback to environment-configured sequences
        const configured = this.configService.orchestratorSequences;
        if (configured.length > 0) {
            this.logger.log(
                `Using ${configured.length} sequence(s) from BCK_ORCHESTRATOR_SEQUENCES`,
            );
            return configured;
        }

        // No sequences available
        this.logger.warn('No sequences available from Lumina or config');
        return [];
    }

    /**
     * Gets the currently selected sequence from Redis
     * @returns The selected sequence name, or null if not set
     */
    async getSelectedSequence(): Promise<string | null> {
        try {
            const selected = await this.redisService.get(
                'camera:selected-sequence',
            );
            this.logger.log(
                `Retrieved selected sequence: ${selected || 'none'}`,
            );
            return selected;
        } catch (error) {
            this.logger.error(
                'Failed to get selected sequence from Redis:',
                error,
            );
            return null;
        }
    }

    /**
     * Saves the selected sequence to Redis
     * @param sequenceName The sequence name to save
     */
    async setSelectedSequence(sequenceName: string): Promise<void> {
        try {
            await this.redisService.set(
                'camera:selected-sequence',
                sequenceName,
            );
            this.logger.log(`Saved selected sequence: ${sequenceName}`);
        } catch (error) {
            this.logger.error(
                'Failed to save selected sequence to Redis:',
                error,
            );
            throw new Error(
                `Failed to save selected sequence: ${(error as Error).message}`,
            );
        }
    }
}
