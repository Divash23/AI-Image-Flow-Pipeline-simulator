import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';
import Redis from 'ioredis';

/**
 * Redis service for PLC Hub
 * Provides pub/sub functionality for sequence triggers
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private client!: Redis;
    private pubClient!: Redis;

    constructor(
        private readonly configService: ConfigService,
        private readonly logger: LoggerService,
    ) {}

    async onModuleInit() {
        const { host, port, password } = this.configService.redis;
        const redisConfig = {
            host,
            port,
            password: password || undefined,
            lazyConnect: true,
            retryStrategy: (times: number) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
        };

        this.client = new Redis(redisConfig);
        this.pubClient = new Redis(redisConfig);

        try {
            await this.client.connect();
            this.logger.log('Initialized Redis client', 'RedisService');
            await this.pubClient.connect();
            this.logger.log('Initialized Redis pub client', 'RedisService');
        } catch (error) {
            this.logger.error(`Failed to connect to Redis: ${error}`, undefined, 'RedisService');
            throw error;
        }
    }

    async onModuleDestroy() {
        if (this.client) {
            await this.client.quit();
        }
        if (this.pubClient) {
            await this.pubClient.quit();
        }
        this.logger.log('Redis connections closed', 'RedisService');
    }

    /**
     * Publish a message to a Redis channel
     * Used for sequence:trigger messages to Camera Orchestrator
     */
    async publish(channel: string, message: string): Promise<void> {
        await this.pubClient.publish(channel, message);
        this.logger.debug(`Published to channel '${channel}': ${message}`, 'RedisService');
    }

    /**
     * Get the Redis client for direct operations
     */
    getClient(): Redis {
        return this.client;
    }
}
