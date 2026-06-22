import { Module } from '@nestjs/common';
import { ConfigHubService } from './config-hub.service';
import { ConfigHubController } from './config-hub.controller';
import { ConfigHubRedisListenerService } from './config-hub-redis-listener.service';
import { RedisModule } from '../redis/redis.module';
import { ConfigModule } from '../config/config.module';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';

@Module({
    imports: [RedisModule, ConfigModule, AuthModule, FeatureFlagsModule],
    providers: [ConfigHubService, ConfigHubRedisListenerService],
    controllers: [ConfigHubController],
})
export class ConfigHubModule {}
