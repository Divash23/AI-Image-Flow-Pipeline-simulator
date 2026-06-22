import { Module } from '@nestjs/common';
import { ThresholdOverrideService } from './threshold-override.service';
import { ConfigModule } from '../config/config.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [ConfigModule, RedisModule],
  providers: [ThresholdOverrideService],
  exports: [ThresholdOverrideService],
})
export class ThresholdOverrideModule {}
