import * as fs from 'fs';
import Redis from 'ioredis';
import * as path from 'path';
import { Subject } from 'rxjs';

import { ComponentDataDto } from '../dto';
import { RedisChannelEnum } from '../enum/redis.enum';
import { Logger } from '../logger';
import { ITriggerStrategy } from './interfaces';

export class RedisTriggerStrategy implements ITriggerStrategy {
    private static instance: RedisTriggerStrategy;
    redisClient: Redis | undefined;
    redisPubClient: Redis | undefined;

    events$ = new Subject<ComponentDataDto>();
    searchVariable = '';
    flwRedisSubscribeChannel = '';

    static init(
        flwRedisHost: string,
        flwRedisPort: number,
        flwWatchDirs: string[],
        events: Subject<ComponentDataDto>,
        searchVariable: string,
        flwRedisSubscribeChannel: string,
    ): RedisTriggerStrategy {
        if (this.instance) {
            Logger.getInstance().warn(
                '[RedisTriggerStrategy] RedisTriggerStrategy is already initialized. Ignoring attempt to re-initialize.',
            );
        }

        Logger.getInstance().info('[RedisTriggerStrategy] Initializing RedisTriggerStrategy');
        this.instance = new RedisTriggerStrategy();
        this.instance.events$ = events;
        this.instance.initializeRedisClient(
            flwRedisHost,
            flwRedisPort,
            flwWatchDirs,
            flwRedisSubscribeChannel,
        );
        this.instance.searchVariable = searchVariable;
        return this.instance;
    }

    initializeRedisClient(
        flwRedisHost: string,
        flwRedisPort: number,
        flwWatchDirs: string[],
        flwRedisSubscribeChannel: string,
    ): void {
        this.redisClient = new Redis({
            host: flwRedisHost,
            port: flwRedisPort,
            maxRetriesPerRequest: 0,
        });
        this.redisPubClient = new Redis({
            host: flwRedisHost,
            port: flwRedisPort,
            maxRetriesPerRequest: 0,
        });

        this.flwRedisSubscribeChannel = flwRedisSubscribeChannel;

        this.setUpListeners(flwWatchDirs);
    }

    searchFilePathInFolder(folderPath: string, barcode: string): string {
        const items = fs.readdirSync(folderPath);

        for (const item of items) {
            Logger.getInstance().info(`Checking item: ${item}`);
            const currentPath = path.join(folderPath, item);

            const isDirectory = fs.lstatSync(currentPath).isDirectory();

            if (!isDirectory) {
                const parts = item.split('.')[0].split('_');
                Logger.getInstance().info(`Infos: ${JSON.stringify(parts)}`);
                if (parts.includes(barcode)) {
                    return currentPath;
                }
            } else {
                const file = this.searchFilePathInFolder(currentPath, barcode);
                if (file) return file;
            }
        }
        return '';
    }

    private setUpListeners(flwWatchDirs: string[]): void {
        this.redisClient?.on('connect', async () => {
            Logger.getInstance().info('[RedisTriggerStrategy] Connected to Redis');

            // Check if folder exists
            for (const dir of flwWatchDirs) {
                if (!fs.existsSync(dir)) {
                    Logger.getInstance().error(
                        `[RedisTriggerStrategy] Folder ${dir} does not exist. Please create it.`,
                    );
                } else {
                    Logger.getInstance().info(`[RedisTriggerStrategy] Found folder: ${dir}`);
                }
            }
            this.redisClient?.subscribe(this.flwRedisSubscribeChannel);
            Logger.getInstance().info(
                `[RedisTriggerStrategy] Subscribed to channel: ${this.flwRedisSubscribeChannel}`,
            );

            this.redisClient?.on('message', async (channel, message) => {
                const componentData: ComponentDataDto = {};
                try {
                    const jMessage = JSON.parse(message);

                    if (this.searchVariable in jMessage) {
                        componentData.barcode = jMessage[this.searchVariable];
                        if (!componentData.barcode) {
                            Logger.getInstance().error(
                                `[RedisTriggerStrategy] Missing barcode in message: ${message}`,
                            );
                            return;
                        }
                        let imagePath = '';
                        for (const dir of flwWatchDirs) {
                            imagePath = this.searchFilePathInFolder(dir, componentData.barcode);
                            Logger.getInstance().info(
                                `[RedisTriggerStrategy] imagePath: ${imagePath}`,
                            );
                        }
                        if (!imagePath) {
                            Logger.getInstance().error(
                                `[RedisTriggerStrategy] No image found with barcode: ${componentData.barcode}`,
                            );
                            await this.publish(RedisChannelEnum.INSPECTION_RESULT, {
                                componentId: componentData.barcode,
                                inspection_result: 'NONE',
                            });

                            return;
                        }
                        componentData.metadata = jMessage;

                        if (jMessage['componentType']) {
                            componentData.componentType = jMessage['componentType'];
                        }

                        componentData.imagePath = imagePath;
                        componentData.componentId = componentData.barcode;
                    }
                } catch (error) {
                    Logger.getInstance().error(
                        `[RedisTriggerStrategy] Failed to parse message: ${message}`,
                    );
                    await this.publish(RedisChannelEnum.INSPECTION_RESULT, {
                        componentId: componentData.barcode,
                        inspection_result: 'NONE',
                    });
                    return;
                }

                if (!componentData.imagePath) {
                    Logger.getInstance().error(
                        `[RedisTriggerStrategy] No file found for ${this.searchVariable}: ${message}`,
                    );
                    await this.publish(RedisChannelEnum.INSPECTION_RESULT, {
                        componentId: componentData.barcode,
                        inspection_result: 'NONE',
                    });
                    return;
                }

                if (!componentData.componentId) {
                    Logger.getInstance().warn(
                        `[RedisTriggerStrategy] Missing componentId in message: ${message}`,
                    );
                }

                this.events$.next(componentData);
            });

            Logger.getInstance().info('[RedisTriggerStrategy] Successfully connected to Redis!');
        });

        this.redisClient?.on('error', (error: { message: unknown }) => {
            Logger.getInstance().error(`[RedisTriggerStrategy] Redis error: ${error.message}`);
        });

        this.redisClient?.on('close', () => {
            Logger.getInstance().error('[RedisTriggerStrategy] Redis is not connected');
            this.redisClient!.disconnect();
        });
    }
    async publish(channel: string, message: unknown): Promise<void> {
        if (!this.redisPubClient) {
            throw new Error('[RedisService] Redis client is not initialized');
        }
        Logger.getInstance().info(
            `[RedisService] Publishing message to channel: ${JSON.stringify(message)}`,
        );
        await this.redisPubClient?.publish(channel, JSON.stringify(message));
    }
}
