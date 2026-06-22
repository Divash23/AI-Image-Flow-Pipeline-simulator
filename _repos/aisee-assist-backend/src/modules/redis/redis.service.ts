import {
    Injectable,
    OnModuleDestroy,
    OnModuleInit,
    Logger,
} from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import Redis from 'ioredis';

export interface RedisPublishEventDTO {
    channel: string;
    message: string;
    key: string;
    value: string | number | boolean | Buffer;
}

export type RedisMessageCallback = (
    channel: string,
    message: string,
) => void | Promise<void>;

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private client!: Redis;
    private pubClient!: Redis;
    private subClient!: Redis;
    private readonly logger = new Logger(RedisService.name);

    constructor(private readonly configService: ConfigService) {}

    async onModuleInit() {
        const { url, password, port } = this.configService.redis;
        const redisConfig = {
            host: url,
            port,
            password,
            lazyConnect: true,
            retryStrategy: (times: number) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
        };

        this.client = new Redis(redisConfig);
        this.pubClient = new Redis(redisConfig);
        this.subClient = new Redis(redisConfig);

        try {
            this.logger.log(`Connecting to Redis at ${url}:${port}...`);
            await this.client.connect();
            this.logger.log('Initialized Redis client');
            await this.pubClient.connect();
            this.logger.log('Initialized Redis pub client');
            await this.subClient.connect();
            this.logger.log('Initialized Redis sub client');
            this.logger.log('All Redis clients connected');
        } catch (error) {
            this.logger.error('Failed to connect to Redis:', error);
            throw error;
        }
    }

    async onModuleDestroy() {
        await this.client.quit();
        await this.pubClient.quit();
        await this.subClient.quit();
    }

    async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
        if (ttlSeconds) {
            await this.client.setex(key, ttlSeconds, value);
        } else {
            await this.client.set(key, value);
        }
    }

    async get(key: string): Promise<string | null> {
        return this.client.get(key);
    }

    async del(key: string): Promise<void> {
        await this.client.del(key);
    }

    async exists(key: string): Promise<boolean> {
        const result = await this.client.exists(key);
        return result === 1;
    }

    async setHash(key: string, hash: Record<string, string>): Promise<void> {
        await this.client.hmset(key, hash);
    }

    async getHash(key: string): Promise<Record<string, string>> {
        return this.client.hgetall(key);
    }

    async lpush(key: string, ...values: string[]): Promise<void> {
        await this.client.lpush(key, ...values);
    }

    async rpush(key: string, ...values: string[]): Promise<void> {
        await this.client.rpush(key, ...values);
    }

    async lrange(key: string, start: number, stop: number): Promise<string[]> {
        return this.client.lrange(key, start, stop);
    }

    async expire(key: string, seconds: number): Promise<void> {
        await this.client.expire(key, seconds);
    }

    async subscribe(
        channel: string,
        callback: RedisMessageCallback,
    ): Promise<void> {
        this.logger.log(`Subscribing to Redis channel: ${channel}`);

        await this.subClient.subscribe(channel);
        this.subClient.on('message', async (thatChannel, message) => {
            if (thatChannel === channel) {
                this.logger.debug(
                    `New message from Redis received in ${thatChannel}: ${message}`,
                );
                try {
                    await callback(channel, message);
                } catch (error) {
                    this.logger.error(
                        `Error processing Redis message: ${error}`,
                    );
                }
            }
        });
    }

    async unsubscribe(channel: string): Promise<void> {
        await this.subClient.unsubscribe(channel);
        this.logger.log(`Unsubscribed from Redis channel: ${channel}`);
    }

    async publish(channel: string, message: string): Promise<void> {
        await this.pubClient.publish(channel, message);
        this.logger.debug(
            `Successfully published to Redis channel '${channel}': ${message}`,
        );
    }

    async writeEvent(
        key: string,
        value: string | number | boolean | Buffer,
    ): Promise<void> {
        if (typeof value === 'boolean') {
            await this.pubClient.set(key, value.toString());
        } else {
            await this.pubClient.set(key, value);
        }
        this.logger.debug(`Successfully written to Redis: ${key} - ${value}`);
    }

    /**
     * Get Redis client, optionally waiting with exponential backoff
     * @param withBackoff If true, waits for Redis to be ready with retries
     * @param maxRetries Maximum number of retry attempts (default: 30)
     */
    async getClient(withBackoff = false, maxRetries = 30): Promise<Redis> {
        if (withBackoff) {
            await this.waitForConnection(maxRetries);
        }
        return this.client;
    }

    /**
     * Wait for Redis connection to be ready with exponential backoff
     * @param maxRetries Maximum number of retry attempts
     */
    private async waitForConnection(maxRetries: number): Promise<void> {
        this.logger.log('Waiting for Redis to be ready...');

        for (let i = 0; i < maxRetries; i++) {
            try {
                // Check if Redis client is ready by trying to ping
                if (this.client) {
                    await this.client.ping();
                    this.logger.log('✓ Redis is ready');
                    return;
                }
            } catch {
                // Client not accessible or not connected yet - this is normal during startup
            }

            // Wait before retry with exponential backoff
            const delay = Math.min(200 * Math.pow(1.3, i), 3000);
            if (i % 5 === 0 && i > 0) {
                this.logger.log(
                    `Still waiting for Redis... (attempt ${i + 1}/${maxRetries})`,
                );
            }
            await new Promise(resolve => setTimeout(resolve, delay));
        }

        throw new Error('Redis not available after maximum retries');
    }
}
