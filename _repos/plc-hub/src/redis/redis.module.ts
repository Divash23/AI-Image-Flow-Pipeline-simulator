import { Module } from '@nestjs/common';
import { RedisService } from './redis.service';

/**
 * Redis module for PLC Hub
 * Provides pub/sub functionality for sequence triggers
 */
@Module({
    providers: [RedisService],
    exports: [RedisService],
})
export class RedisModule {}
