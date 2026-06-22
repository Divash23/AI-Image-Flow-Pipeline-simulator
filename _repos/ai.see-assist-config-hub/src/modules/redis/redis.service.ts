import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(RedisService.name);
    private client!: Redis;
    private readonly onReadyCallbacks: Array<() => void> = [];

    onModuleInit() {
        const host = process.env.REDIS_HOST ?? 'redis';
        const port = parseInt(process.env.REDIS_PORT ?? '6379', 10);

        this.client = new Redis({
            host,
            port,
            lazyConnect: true,
            retryStrategy: (times: number) => Math.min(times * 100, 5000),
        });

        this.client.on('ready', () => {
            this.logger.log('Redis connected');
            for (const cb of this.onReadyCallbacks) {
                try {
                    cb();
                } catch (err) {
                    this.logger.error(`onReady callback error: ${err}`);
                }
            }
        });

        this.client.on('error', err => {
            this.logger.error(`Redis error: ${err}`);
        });

        this.client.connect().catch(err => {
            this.logger.warn(`Initial Redis connect failed (will retry): ${err}`);
        });
    }

    async onModuleDestroy() {
        await this.client.quit();
    }

    onReady(callback: () => void): void {
        this.onReadyCallbacks.push(callback);
    }

    async setJson(key: string, value: unknown): Promise<void> {
        await this.client.set(key, JSON.stringify(value));
    }

    async getJson<T = unknown>(key: string): Promise<T | null> {
        const raw = await this.client.get(key);
        if (!raw) return null;
        try {
            return JSON.parse(raw) as T;
        } catch {
            return null;
        }
    }

    async exists(key: string): Promise<boolean> {
        const result = await this.client.exists(key);
        return result === 1;
    }

    async publish(channel: string, payload: unknown): Promise<void> {
        await this.client.publish(channel, JSON.stringify(payload));
        this.logger.debug(`Published to ${channel}`);
    }
}
