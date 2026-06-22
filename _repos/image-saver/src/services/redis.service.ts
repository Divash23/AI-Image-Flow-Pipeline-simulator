import { createClient, RedisClientType } from 'redis';

import { Logger } from '../logger';

// Azure storage keys — must match backend's azure-storage.service.ts constants
export const STORAGE_MODE_KEY = 'azure:storage:mode';
export const AZURE_ACCOUNT_NAME_KEY = 'azure:storage:account_name';
export const AZURE_ACCOUNT_KEY_KEY = 'azure:storage:account_key';
export const AZURE_CONTAINER_KEY = 'azure:storage:container_name';
export const AZURE_CONFIG_UPDATED_CHANNEL = 'azure:config:updated';
export const IMAGE_SAVED_CHANNEL = 'image:saved';

export class RedisService {
    private static instance: RedisService | undefined;
    private client: RedisClientType;
    private subClient: RedisClientType; // Separate client for subscriptions
    private isConnected = false;
    private isSubClientConnected = false;
    private logger = Logger.getInstance();

    private constructor(redisHost: string, redisPort: number) {
        const url = `redis://${redisHost}:${redisPort}`;
        this.logger.info(`Initializing Redis clients with URL: ${url}`);

        // Create main client for regular Redis operations
        this.client = createClient({
            url,
            socket: {
                reconnectStrategy: retries => {
                    const delay = Math.min(retries * 50, 2000);
                    return delay;
                },
            },
        });

        // Create separate client for subscriptions
        this.subClient = createClient({
            url,
            socket: {
                reconnectStrategy: retries => {
                    const delay = Math.min(retries * 50, 2000);
                    return delay;
                },
            },
        });

        this.client.on('error', err => this.logger.error('Redis Client Error', err));
        this.client.on('connect', () => {
            this.logger.info('Redis main client connected');
            this.isConnected = true;
        });
        this.client.on('disconnect', () => {
            this.logger.warn('Redis main client disconnected');
            this.isConnected = false;
        });

        this.subClient.on('error', err =>
            this.logger.error('Redis Subscription Client Error', err),
        );
        this.subClient.on('connect', () => {
            this.logger.info('Redis subscription client connected');
            this.isSubClientConnected = true;
        });
        this.subClient.on('disconnect', () => {
            this.logger.warn('Redis subscription client disconnected');
            this.isSubClientConnected = false;
        });

        // Connect to Redis is now handled in init
    }

    static async init(redisHost: string, redisPort: number): Promise<RedisService> {
        if (!this.instance) {
            this.instance = new RedisService(redisHost, redisPort);
            Logger.getInstance().info('RedisService instance created. Connecting to Redis...');
            await this.instance.connect();
            Logger.getInstance().info('RedisService successfully initialized and connected.');
        } else {
            Logger.getInstance().warn(
                'RedisService is already initialized. Ignored attempt to re-initialize.',
            );
        }
        return this.instance;
    }

    static getInstance(): RedisService {
        if (!this.instance) {
            throw new Error('RedisService not initialized. Call init() first.');
        }
        return this.instance;
    }

    /**
     * Connects to Redis and returns a promise that resolves when connected
     * @returns Promise that resolves when connected to Redis
     */
    private async connect(): Promise<void> {
        try {
            this.logger.info('Connecting to Redis main client...');
            await this.client.connect();
            this.logger.info('Redis main client connection established.');

            this.logger.info('Connecting to Redis subscription client...');
            await this.subClient.connect();
            this.logger.info('Redis subscription client connection established.');
        } catch (error) {
            this.logger.error('Failed to connect to Redis:', error);
            throw error; // Re-throw to allow caller to handle
        }
    }

    async disconnect(): Promise<void> {
        try {
            this.logger.info('Disconnecting Redis clients...');
            await this.client.disconnect();
            await this.subClient.disconnect();
            this.logger.info('Redis clients disconnected');
        } catch (error) {
            this.logger.error('Error disconnecting from Redis:', error);
        }
    }

    async get(key: string): Promise<string | null> {
        if (!this.isConnected) {
            this.logger.warn('Redis main client not connected, cannot get value');
            return null;
        }

        try {
            return await this.client.get(key);
        } catch (error) {
            this.logger.error(`Error getting key ${key} from Redis:`, error);
            return null;
        }
    }

    async subscribe(channel: string, callback: (message: string) => void): Promise<void> {
        if (!this.isSubClientConnected) {
            this.logger.warn('Redis subscription client not connected, cannot subscribe');
            return;
        }

        try {
            await this.subClient.subscribe(channel, message => {
                this.logger.debug(`Received message from channel ${channel}: ${message}`);
                callback(message);
            });
            this.logger.info(`Subscribed to Redis channel: ${channel}`);
        } catch (error) {
            this.logger.error(`Error subscribing to channel ${channel}:`, error);
        }
    }

    async unsubscribe(channel: string): Promise<void> {
        if (!this.isSubClientConnected) {
            return;
        }

        try {
            await this.subClient.unsubscribe(channel);
            this.logger.info(`Unsubscribed from Redis channel: ${channel}`);
        } catch (error) {
            this.logger.error(`Error unsubscribing from channel ${channel}:`, error);
        }
    }

    /**
     * Waits until Redis is connected and ready to use
     * @param maxWaitTimeMs Maximum time to wait in milliseconds (default: 10000ms)
     * @returns Promise resolving to true when connected, or false if timeout
     */
    async waitForReady(maxWaitTimeMs = 10000): Promise<boolean> {
        if (this.isConnected && this.isSubClientConnected) {
            return true;
        }

        this.logger.info(`Waiting for Redis clients to be ready (timeout: ${maxWaitTimeMs}ms)...`);

        return new Promise<boolean>(resolve => {
            const checkInterval = 100; // Check every 100ms
            let totalWaitTime = 0;

            const intervalId = setInterval(() => {
                if (this.isConnected && this.isSubClientConnected) {
                    clearInterval(intervalId);
                    this.logger.info('Redis clients are now ready.');
                    resolve(true);
                    return;
                }

                totalWaitTime += checkInterval;
                if (totalWaitTime >= maxWaitTimeMs) {
                    clearInterval(intervalId);
                    this.logger.warn(`Timed out waiting for Redis after ${maxWaitTimeMs}ms`);
                    resolve(false);
                }
            }, checkInterval);
        });
    }

    /**
     * Checks if Redis is currently connected
     * @returns true if connected, false otherwise
     */
    isReady(): boolean {
        return this.isConnected && this.isSubClientConnected;
    }

    async set(key: string, value: string): Promise<void> {
        if (!this.isConnected) {
            this.logger.warn('Redis main client not connected, cannot set value');
            return;
        }

        try {
            await this.client.set(key, value);
            this.logger.debug(`Set Redis key ${key} to: ${value}`);
        } catch (error) {
            this.logger.error(`Error setting key ${key} to ${value}:`, error);
            throw error;
        }
    }

    async publish(channel: string, message: string): Promise<void> {
        if (!this.isConnected) {
            this.logger.warn('Redis main client not connected, cannot publish');
            return;
        }
        try {
            await this.client.publish(channel, message);
            this.logger.debug(`Published to channel ${channel}`);
        } catch (error) {
            this.logger.error(`Error publishing to channel ${channel}:`, error);
        }
    }

    async initConfigHubIntegration(
        onLabelsUpdate: (mapping: Record<string, string>) => void,
    ): Promise<void> {
        const raw = await this.get('config:hub:labels');
        if (raw) {
            try {
                onLabelsUpdate(JSON.parse(raw));
                this.logger.info('[RedisService]: Loaded config:hub:labels from Redis');
            } catch (err) {
                this.logger.error('[RedisService]: Failed to parse config:hub:labels', err);
            }
        }
        await this.subscribe('config:hub:updated', async () => {
            const updated = await this.get('config:hub:labels');
            if (updated) {
                try {
                    onLabelsUpdate(JSON.parse(updated));
                    this.logger.info('[RedisService]: Refreshed labels from config:hub:updated');
                } catch (err) {
                    this.logger.error(
                        '[RedisService]: Failed to parse updated config:hub:labels',
                        err,
                    );
                }
            }
        });
    }

    async getStorageMode(): Promise<'local' | 'azure'> {
        const value = await this.get(STORAGE_MODE_KEY);
        if (value === 'azure') return 'azure';
        return 'local';
    }

    async getAzureConfig(): Promise<{
        accountName: string;
        accountKey: string;
        containerName: string;
    }> {
        const accountName = (await this.get(AZURE_ACCOUNT_NAME_KEY)) || '';
        const accountKey = (await this.get(AZURE_ACCOUNT_KEY_KEY)) || '';
        const containerName = (await this.get(AZURE_CONTAINER_KEY)) || '';
        return { accountName, accountKey, containerName };
    }
}
