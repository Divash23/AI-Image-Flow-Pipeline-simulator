import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '../config/config.module';
import { RedisModule } from '../redis/redis.module';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ThresholdConfigController } from './threshold-config.controller';
import { ThresholdConfigService } from './threshold-config.service';

@Module({
    imports: [
        TypeOrmModule.forFeature([InspectionResultEntity]),
        ConfigModule,
        RedisModule,
        AuthModule,
        FeatureFlagsModule,
    ],
    controllers: [ThresholdConfigController],
    providers: [ThresholdConfigService],
    exports: [ThresholdConfigService],
})
export class ThresholdConfigModule {}
