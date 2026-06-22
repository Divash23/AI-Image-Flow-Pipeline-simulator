import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { StorageService } from '../storage/storage.service';
import { RedisService } from '../redis/redis.service';
import { TenantClientService } from '../tenant-client/tenant-client.service';
import { ConfigHubData } from '../storage/interfaces/config-hub-data.interface';
import { SetSourceDto } from './dto/set-source.dto';
import { TenantModel, TenantProject } from '../tenant-client/interfaces/tenant.interface';
import { UploaderRedisPayload } from './interfaces/uploader-redis-payload.interface';

export const REDIS_KEY_UPLOADER = 'config:hub:uploader';
export const REDIS_KEY_LABELS = 'config:hub:labels';
export const REDIS_CHANNEL_UPDATED = 'config:hub:updated';

@Injectable()
export class ConfigHubCoreService implements OnModuleInit {
    private readonly logger = new Logger(ConfigHubCoreService.name);

    constructor(
        private readonly storage: StorageService,
        private readonly redis: RedisService,
        private readonly tenantClient: TenantClientService,
    ) {}

    async onModuleInit() {
        const data = this.storage.read();

        // Re-push to Redis on every Redis reconnect
        this.redis.onReady(() => {
            this.pushToRedis().catch(err =>
                this.logger.error(`Failed to push config to Redis on ready: ${err}`),
            );
        });

        // Initial push if we have data
        if (data.bearerToken) {
            await this.pushToRedis().catch(err =>
                this.logger.warn(`Initial Redis push failed (Redis may not be ready yet): ${err}`),
            );
        }

        // Trigger a refetch in the background if credentials are configured
        if (data.tenantUrl && data.tenantUsername && data.tenantPassword) {
            this.logger.log('Credentials found — triggering startup refetch');
            this.refetch().catch(err => this.logger.warn(`Startup refetch failed: ${err}`));
        } else {
            this.logger.log('No tenant credentials configured — awaiting setup via /api/v1/source');
        }
    }

    async setSource(dto: SetSourceDto): Promise<Omit<ConfigHubData, 'tenantPassword'>> {
        this.storage.update({
            tenantUrl: dto.tenantUrl,
            tenantUsername: dto.username,
            tenantPassword: dto.password,
            projectId: dto.projectId,
            selectedModelUuid: dto.modelUuid,
            selectedModelEpoch: dto.modelEpoch,
        });

        // Trigger async refetch — do not await, let caller proceed
        this.refetch().catch(err => this.logger.error(`Refetch after setSource failed: ${err}`));

        return this.getSource();
    }

    getSource(): Omit<ConfigHubData, 'tenantPassword'> {
        const { tenantPassword: _omit, ...rest } = this.storage.read();
        return rest;
    }

    getStatus(): {
        tenantUrl?: string;
        projectId?: number;
        selectedModelUuid?: string;
        selectedModelEpoch?: number;
        lastFetchedAt?: number;
        lastFetchStatus: 'success' | 'failed' | 'never';
        lastFetchError?: string;
        redisUploaderKeyPresent: boolean;
        redisLabelsKeyPresent: boolean;
    } {
        const data = this.storage.read();
        return {
            tenantUrl: data.tenantUrl,
            projectId: data.projectId,
            selectedModelUuid: data.selectedModelUuid,
            selectedModelEpoch: data.selectedModelEpoch,
            lastFetchedAt: data.lastFetchedAt,
            lastFetchStatus: data.lastFetchStatus ?? 'never',
            lastFetchError: data.lastFetchError,
            redisUploaderKeyPresent: !!data.bearerToken,
            redisLabelsKeyPresent: !!(data.labels && Object.keys(data.labels).length > 0),
        };
    }

    async refetch(): Promise<{ updatedAt: number; resolvedKeys: string[] }> {
        const data = this.storage.read();

        if (!data.tenantUrl || !data.tenantUsername || !data.tenantPassword) {
            throw new Error('Tenant credentials not configured');
        }

        this.logger.log('Starting refetch from tenant...');

        let token: string;
        try {
            token = await this.tenantClient.login(
                data.tenantUrl,
                data.tenantUsername,
                data.tenantPassword,
            );
        } catch (err) {
            this.storage.update({ lastFetchStatus: 'failed', lastFetchError: String(err) });
            throw err;
        }

        try {
            const [settings, compressionQuality, projects, fetchedLabels] = await Promise.all([
                this.tenantClient.fetchSettings(data.tenantUrl, token),
                this.tenantClient.fetchCompression(data.tenantUrl, token),
                this.tenantClient.fetchProjects(data.tenantUrl, token),
                this.tenantClient.fetchLabels(data.tenantUrl, token),
            ]);

            const azureConnectionString = this.tenantClient.buildAzureConnectionString(
                settings.azure,
            );

            const resolvedCompressionQuality = compressionQuality ?? settings.compressionQuality;
            const now = Date.now();

            const updatePayload: Partial<ConfigHubData> = {
                bearerToken: token,
                bearerTokenFetchedAt: now,
                azureConnectionString: azureConnectionString ?? undefined,
                compressionQuality: resolvedCompressionQuality,
                lastFetchedAt: now,
                lastFetchStatus: 'success',
                lastFetchError: undefined,
            };

            updatePayload.labels = fetchedLabels.labels;
            updatePayload.labelColors = fetchedLabels.labelColors;

            // Hide all newly fetched label names by default
            // Frontend uses label names (values) for visibility, not IDs (keys)
            const existingHidden = new Set(data.hiddenLabels ?? []);
            const existingLabelNames = new Set(Object.values(data.labels ?? {}));
            const fetchedNames = Object.values(fetchedLabels.labels);
            for (const name of fetchedNames) {
                if (!existingLabelNames.has(name)) {
                    existingHidden.add(name);
                }
            }
            // If this is the first fetch (no labels existed before), hide all
            if (existingLabelNames.size === 0) {
                for (const name of fetchedNames) {
                    existingHidden.add(name);
                }
            }
            updatePayload.hiddenLabels = [...existingHidden];

            this.logger.log(
                `Fetched ${fetchedNames.length} labels from tenant (${existingHidden.size} hidden)`,
            );

            this.storage.update(updatePayload);

            const currentLabels = this.storage.read().labels ?? {};
            this.logger.log(
                `Refetch complete. Labels: ${Object.keys(currentLabels).length}, Projects: ${projects.length}`,
            );

            await this.pushToRedis();

            return { updatedAt: now, resolvedKeys: [REDIS_KEY_UPLOADER, REDIS_KEY_LABELS] };
        } catch (err) {
            this.storage.update({ lastFetchStatus: 'failed', lastFetchError: String(err) });
            throw err;
        }
    }

    getRedisPayload(): {
        uploader: UploaderRedisPayload | null;
        labels: Record<string, string> | null;
        labelColors: Record<string, { color: string; textColor: string }> | null;
    } {
        const data = this.storage.read();
        const uploader: UploaderRedisPayload | null =
            data.tenantUrl && data.bearerToken
                ? {
                      tenantUrl: data.tenantUrl,
                      bearerToken: data.bearerToken,
                      projectId: data.projectId,
                      modelUuid: data.selectedModelUuid,
                      modelEpoch: data.selectedModelEpoch,
                      azureConnectionString: data.azureConnectionString ?? null,
                      compressionQuality: data.compressionQuality ?? null,
                      publishedAt: data.bearerTokenFetchedAt ?? 0,
                  }
                : null;
        return {
            uploader,
            labels: data.labels && Object.keys(data.labels).length > 0 ? data.labels : null,
            labelColors:
                data.labelColors && Object.keys(data.labelColors).length > 0
                    ? data.labelColors
                    : null,
        };
    }

    async getProjects(): Promise<TenantProject[]> {
        const data = this.storage.read();
        if (!data.tenantUrl || !data.tenantUsername || !data.tenantPassword) {
            throw new Error('Tenant credentials not configured');
        }
        const token = await this.tenantClient.login(
            data.tenantUrl,
            data.tenantUsername,
            data.tenantPassword,
        );
        return this.tenantClient.fetchProjects(data.tenantUrl, token);
    }

    async getModels(): Promise<TenantModel[]> {
        const data = this.storage.read();
        if (!data.tenantUrl || !data.tenantUsername || !data.tenantPassword) {
            throw new Error('Tenant credentials not configured');
        }
        const token = await this.tenantClient.login(
            data.tenantUrl,
            data.tenantUsername,
            data.tenantPassword,
        );
        return this.tenantClient.fetchModels(data.tenantUrl, token);
    }

    async refreshToken(): Promise<void> {
        const data = this.storage.read();
        if (!data.tenantUrl || !data.tenantUsername || !data.tenantPassword) return;

        this.logger.log('Refreshing bearer token...');
        const token = await this.tenantClient.login(
            data.tenantUrl,
            data.tenantUsername,
            data.tenantPassword,
        );
        const now = Date.now();

        this.storage.update({ bearerToken: token, bearerTokenFetchedAt: now });

        // Patch only the uploader key to avoid a full refetch
        const currentUploader = await this.redis.getJson<UploaderRedisPayload>(REDIS_KEY_UPLOADER);
        if (currentUploader) {
            await this.redis.setJson(REDIS_KEY_UPLOADER, {
                ...currentUploader,
                bearerToken: token,
                publishedAt: now,
            });
            await this.redis.publish(REDIS_CHANNEL_UPDATED, {
                keys: [REDIS_KEY_UPLOADER],
                timestamp: now,
            });
            this.logger.log('Bearer token refreshed and pushed to Redis');
        } else {
            // Full push if uploader key doesn't exist yet
            await this.pushToRedis();
        }
    }

    private async pushToRedis(): Promise<void> {
        const data = this.storage.read();
        const now = Date.now();
        const publishedKeys: string[] = [];

        if (data.tenantUrl && data.bearerToken) {
            const uploaderPayload: UploaderRedisPayload = {
                tenantUrl: data.tenantUrl,
                bearerToken: data.bearerToken,
                projectId: data.projectId,
                modelUuid: data.selectedModelUuid,
                modelEpoch: data.selectedModelEpoch,
                azureConnectionString: data.azureConnectionString ?? null,
                compressionQuality: data.compressionQuality ?? null,
                publishedAt: now,
            };
            await this.redis.setJson(REDIS_KEY_UPLOADER, uploaderPayload);
            publishedKeys.push(REDIS_KEY_UPLOADER);
        }

        if (data.labels && Object.keys(data.labels).length > 0) {
            await this.redis.setJson(REDIS_KEY_LABELS, data.labels);
            publishedKeys.push(REDIS_KEY_LABELS);
        }

        if (publishedKeys.length > 0) {
            await this.redis.publish(REDIS_CHANNEL_UPDATED, {
                keys: publishedKeys,
                timestamp: now,
            });
            this.logger.debug(`Pushed to Redis: ${publishedKeys.join(', ')}`);
        }
    }

    async setLabels(labels: Record<string, string>): Promise<{ labels: Record<string, string> }> {
        this.storage.update({ labels });
        await this.redis.setJson(REDIS_KEY_LABELS, labels);
        await this.redis.publish(REDIS_CHANNEL_UPDATED, {
            keys: [REDIS_KEY_LABELS],
            timestamp: Date.now(),
        });
        this.logger.log(`Manual labels set: ${Object.keys(labels).length} entries`);
        return { labels };
    }

    getHiddenLabels(): string[] {
        return this.storage.read().hiddenLabels ?? [];
    }

    setHiddenLabels(hiddenLabels: string[]): { hiddenLabels: string[] } {
        this.storage.update({ hiddenLabels });
        this.logger.log(`Hidden labels updated: ${hiddenLabels.length} entries`);
        return { hiddenLabels };
    }
}
