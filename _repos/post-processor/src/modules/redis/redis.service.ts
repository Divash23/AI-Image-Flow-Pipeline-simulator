import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import Redis from 'ioredis';
import { ConfigService } from '../config/config.service';

export class RedisPublishEventDTO {
  channel!: string;
  message!: string;
  key!: string;
  value!: string | number | boolean | Buffer;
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
    const { url, port, password } = this.configService.redis;
    const redisConfig = {
      host: url,
      port,
      password,
      lazyConnect: true,
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      reconnectOnError: (error: Error) => {
        this.logger.error(`Redis connection error: ${error.message}`);
        return true; // Auto-reconnect
      },
    };

    this.client = new Redis(redisConfig);
    this.pubClient = new Redis(redisConfig);
    this.subClient = new Redis(redisConfig);

    try {
      await this.client.connect();
      this.logger.log('Initialized Redis client');
      await this.pubClient.connect();
      this.logger.log('Initialized Redis pub client');
      await this.subClient.connect();
      this.logger.log('Initialized Redis sub client');
    } catch (error) {
      this.logger.error('Failed to connect to Redis:', error);
      // We don't rethrow to allow the service to continue without Redis
      this.logger.warn('Service will continue without Redis functionality');
    }
  }

  async onModuleDestroy() {
    try {
      if (this.client) {
        await this.client.quit();
      }
      if (this.pubClient) {
        await this.pubClient.quit();
      }
      if (this.subClient) {
        await this.subClient.quit();
      }
    } catch (error) {
      this.logger.error(`Error during Redis cleanup: ${error}`);
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.client.setex(key, ttlSeconds, value);
      } else {
        await this.client.set(key, value);
      }
    } catch (error) {
      this.logger.error(`Failed to set Redis key ${key}: ${error}`);
      // Don't rethrow to prevent Redis errors from affecting the main flow
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (error) {
      this.logger.error(`Failed to get Redis key ${key}: ${error}`);
      return null;
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      this.logger.error(`Failed to delete Redis key ${key}: ${error}`);
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error(`Failed to check Redis key existence ${key}: ${error}`);
      return false;
    }
  }

  async setHash(key: string, hash: Record<string, string>): Promise<void> {
    try {
      await this.client.hmset(key, hash);
    } catch (error) {
      this.logger.error(`Failed to set Redis hash ${key}: ${error}`);
    }
  }

  async getHash(key: string): Promise<Record<string, string>> {
    try {
      return await this.client.hgetall(key);
    } catch (error) {
      this.logger.error(`Failed to get Redis hash ${key}: ${error}`);
      return {};
    }
  }

  async lpush(key: string, ...values: string[]): Promise<void> {
    try {
      await this.client.lpush(key, ...values);
    } catch (error) {
      this.logger.error(`Failed to push to Redis list ${key}: ${error}`);
    }
  }

  async rpush(key: string, ...values: string[]): Promise<void> {
    try {
      await this.client.rpush(key, ...values);
    } catch (error) {
      this.logger.error(`Failed to push to Redis list ${key}: ${error}`);
    }
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    try {
      return await this.client.lrange(key, start, stop);
    } catch (error) {
      this.logger.error(`Failed to read Redis list range ${key}: ${error}`);
      return [];
    }
  }

  async keys(pattern: string): Promise<string[]> {
    try {
      return await this.client.keys(pattern);
    } catch (error) {
      this.logger.error(`Failed to scan Redis keys ${pattern}: ${error}`);
      return [];
    }
  }

  async expire(key: string, seconds: number): Promise<void> {
    try {
      await this.client.expire(key, seconds);
    } catch (error) {
      this.logger.error(`Failed to set Redis key expiry ${key}: ${error}`);
    }
  }

  async subscribe(
    channel: string,
    callback: RedisMessageCallback,
  ): Promise<void> {
    try {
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
            this.logger.error(`Error processing Redis message: ${error}`);
          }
        }
      });
    } catch (error) {
      this.logger.error(
        `Failed to subscribe to Redis channel ${channel}: ${error}`,
      );
    }
  }

  async unsubscribe(channel: string): Promise<void> {
    try {
      await this.subClient.unsubscribe(channel);
      this.logger.log(`Unsubscribed from Redis channel: ${channel}`);
    } catch (error) {
      this.logger.error(
        `Failed to unsubscribe from Redis channel ${channel}: ${error}`,
      );
    }
  }

  /**
   * Publishes a message to a Redis channel if results publishing is enabled
   * @param channel The channel to publish to
   * @param message The message to publish
   */
  async publish(channel: string, message: string): Promise<void> {
    // Skip publishing if results publishing is disabled
    if (!this.configService.redis.publish_results) {
      this.logger.debug(
        `Skipping Redis publish to channel '${channel}': publishing is disabled`,
      );
      return;
    }

    try {
      await this.pubClient.publish(channel, message);
      this.logger.debug(
        `Successfully published to Redis channel '${channel}': ${message}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to publish to Redis channel ${channel}: ${error}`,
      );
      // Don't rethrow to prevent Redis errors from affecting the main flow
    }
  }

  async writeEvent(
    key: string,
    value: string | number | boolean | Buffer,
  ): Promise<void> {
    try {
      if (typeof value === 'boolean') {
        await this.pubClient.set(key, value.toString());
      } else {
        await this.pubClient.set(key, value);
      }
      this.logger.debug(`Successfully written to Redis: ${key} - ${value}`);
    } catch (error) {
      this.logger.error(`Failed to write event to Redis ${key}: ${error}`);
    }
  }

  getClient(): Redis {
    return this.client;
  }
}
