import axios, { AxiosError, AxiosInstance, AxiosResponse } from 'axios';
import Redis from 'ioredis';

import { RedisKeyEnums } from '../enums/redis-key-enums';
import { Logger } from '../logger';

export class SendStatusToRedisService {
    private static instance: SendStatusToRedisService;
    private axiosClient: AxiosInstance | undefined;
    private redis: Redis | undefined;

    static async init(
        engineBaseUrl: string,
        enginePort: number,
        redisHost: string,
        redisPort: number,
    ): Promise<void> {
        this.instance = new SendStatusToRedisService();

        this.instance.axiosClient = axios.create({
            baseURL: `http://${engineBaseUrl}:${enginePort}/manifest.json`,
            timeout: 20000,
            headers: { 'Content-Type': 'application/json' },
        });

        try {
            this.instance.redis = new Redis({
                host: redisHost,
                port: redisPort,
                maxRetriesPerRequest: 0,
            });

            await this.instance.sendStatusToRedis();
        } catch (err) {
            Logger.getInstance().info('The error with Redis');
            this.instance.redis?.disconnect();
        }
    }

    static getInstance(): SendStatusToRedisService {
        if (!this.instance) {
            throw new Error('SendStatusToRedisService not initialized. Please call init first!');
        }
        return this.instance;
    }

    async getEngineStatus(): Promise<string> {
        try {
            const engineResponse: AxiosResponse | undefined = await this.axiosClient?.get('/');

            Logger.getInstance().info(`Engine status: ${engineResponse?.status}`);

            return engineResponse?.status === 200 ? 'ready' : 'error';
        } catch (err) {
            const axiosError = err as AxiosError;

            Logger.getInstance().debug(`Request to engine failed: ${axiosError}`);

            return 'error';
        }
    }

    async sendStatusToRedis(): Promise<void> {
        const status = await this.getEngineStatus();

        await this.redis?.set(RedisKeyEnums.STATUS_ENGINE, status);

        if (status === 'error') {
            const interval = setInterval(async () => {
                const retryStatus = await this.getEngineStatus();

                if (retryStatus === 'ready') {
                    await this.redis?.set(RedisKeyEnums.STATUS_ENGINE, retryStatus);
                    clearInterval(interval);
                }
            }, 10000);
        }
    }
}
