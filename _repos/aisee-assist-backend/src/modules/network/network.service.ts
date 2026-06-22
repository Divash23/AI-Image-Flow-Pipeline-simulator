import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Socket } from 'zeromq';
import { ZeroMqService } from '../zeromq/zeromq.service';
import { ConfigService } from '../config/config.service';
import { RedisService } from '../redis/redis.service';
import {
    NetworkCheckConfigDto,
    UpdateNetworkCheckConfigDto,
} from './dto/network-check-config.dto';

const NETWORK_CHECK_CONFIG_KEY = 'network:checks:config';
const NETWORK_CHECK_CONFIG_CHANNEL = 'network:checks:config:updated';

const DEFAULT_CONFIG: NetworkCheckConfigDto = {
    internetCheckEnabled: true,
    dnsCheckEnabled: true,
    tailscaleCheckEnabled: true,
};

@Injectable()
export class NetworkService implements OnModuleInit {
    private readonly logger = new Logger(NetworkService.name);
    private cachedConfig: NetworkCheckConfigDto = { ...DEFAULT_CONFIG };

    constructor(
        private readonly zeroMqService: ZeroMqService,
        private readonly configService: ConfigService,
        private readonly redisService: RedisService,
    ) {}

    async onModuleInit() {
        await this.loadConfigFromRedis();
        await this.subscribeToConfigChanges();
    }

    private async loadConfigFromRedis(): Promise<void> {
        try {
            const hash = await this.redisService.getHash(
                NETWORK_CHECK_CONFIG_KEY,
            );

            if (hash && Object.keys(hash).length > 0) {
                this.cachedConfig = {
                    internetCheckEnabled: hash.internetCheckEnabled === 'true',
                    dnsCheckEnabled: hash.dnsCheckEnabled === 'true',
                    tailscaleCheckEnabled:
                        hash.tailscaleCheckEnabled === 'true',
                };
            }

            this.logger.log(
                `Loaded network check config: ${JSON.stringify(this.cachedConfig)}`,
            );
        } catch (error) {
            this.logger.error(
                `Failed to load network check config from Redis: ${error}`,
            );
        }
    }

    private async subscribeToConfigChanges(): Promise<void> {
        await this.redisService.subscribe(
            NETWORK_CHECK_CONFIG_CHANNEL,
            (_channel, message) => {
                try {
                    const newConfig = JSON.parse(
                        message,
                    ) as NetworkCheckConfigDto;
                    this.cachedConfig = newConfig;
                    this.logger.log(
                        `Network check config updated: ${JSON.stringify(this.cachedConfig)}`,
                    );
                } catch (error) {
                    this.logger.error(
                        `Failed to parse network check config update: ${error}`,
                    );
                }
            },
        );
        this.logger.log(
            `Subscribed to network check config channel: ${NETWORK_CHECK_CONFIG_CHANNEL}`,
        );
    }

    async getNetworkStatus() {
        let socket: Socket | undefined;
        try {
            socket = this.zeroMqService.createSocket('req');
            this.zeroMqService.connectSocket(
                socket,
                'ipc:///signals/network-status',
            );

            await this.zeroMqService.sendMessage(socket, '');

            const response = await Promise.race<Buffer>([
                new Promise<Buffer>((resolve, reject) => {
                    socket!.on('message', (response: Buffer) => {
                        resolve(response);
                    });

                    socket!.on('error', (error: unknown) => {
                        reject(error);
                    });
                }),
                new Promise<never>((_, reject) =>
                    setTimeout(
                        () =>
                            reject(
                                new Error(
                                    'Network status request timeout after 20s',
                                ),
                            ),
                        20000,
                    ),
                ),
            ]);

            const status = JSON.parse(response.toString());
            return this.filterNetworkStatus(status);
        } catch (error) {
            throw new Error(
                `Failed to get network status: ${(error as Error).message}`,
            );
        } finally {
            if (socket) {
                this.zeroMqService.closeSocket(socket);
            }
        }
    }

    private filterNetworkStatus(
        response: Record<string, unknown>,
    ): Record<string, unknown> {
        const status = response.status as Record<string, unknown> | undefined;

        // If no nested status object, return response as-is
        if (!status) {
            return response;
        }

        const filteredStatus: Record<string, unknown> = {};

        // Copy connectivity if present (always included)
        if (status.connectivity) {
            filteredStatus.connectivity = status.connectivity;
        }

        // Only include internet if enabled
        if (this.cachedConfig.internetCheckEnabled && status.internet) {
            filteredStatus.internet = status.internet;
        }

        // Only include dns if enabled
        if (this.cachedConfig.dnsCheckEnabled && status.dns) {
            filteredStatus.dns = status.dns;
        }

        // Only include tailscale if enabled
        if (this.cachedConfig.tailscaleCheckEnabled && status.tailscale) {
            filteredStatus.tailscale = status.tailscale;
        }

        // Note: interfaces are intentionally excluded from the response

        return {
            timestamp: response.timestamp,
            status: filteredStatus,
        };
    }

    async getNetworkCheckConfig(): Promise<NetworkCheckConfigDto> {
        const hash = await this.redisService.getHash(NETWORK_CHECK_CONFIG_KEY);

        if (!hash || Object.keys(hash).length === 0) {
            // Return default config if none exists
            return { ...DEFAULT_CONFIG };
        }

        return {
            internetCheckEnabled: hash.internetCheckEnabled === 'true',
            dnsCheckEnabled: hash.dnsCheckEnabled === 'true',
            tailscaleCheckEnabled: hash.tailscaleCheckEnabled === 'true',
        };
    }

    async updateNetworkCheckConfig(
        dto: UpdateNetworkCheckConfigDto,
    ): Promise<NetworkCheckConfigDto> {
        // Get current config
        const currentConfig = await this.getNetworkCheckConfig();

        // Merge with updates
        const updatedConfig: NetworkCheckConfigDto = {
            internetCheckEnabled:
                dto.internetCheckEnabled ?? currentConfig.internetCheckEnabled,
            dnsCheckEnabled:
                dto.dnsCheckEnabled ?? currentConfig.dnsCheckEnabled,
            tailscaleCheckEnabled:
                dto.tailscaleCheckEnabled ??
                currentConfig.tailscaleCheckEnabled,
        };

        // Save to Redis
        await this.redisService.setHash(NETWORK_CHECK_CONFIG_KEY, {
            internetCheckEnabled: String(updatedConfig.internetCheckEnabled),
            dnsCheckEnabled: String(updatedConfig.dnsCheckEnabled),
            tailscaleCheckEnabled: String(updatedConfig.tailscaleCheckEnabled),
        });

        // Publish update to notify subscribers
        await this.redisService.publish(
            NETWORK_CHECK_CONFIG_CHANNEL,
            JSON.stringify(updatedConfig),
        );

        // Update local cache
        this.cachedConfig = updatedConfig;

        return updatedConfig;
    }
}
