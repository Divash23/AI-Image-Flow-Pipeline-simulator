import { Module } from '@nestjs/common';
import { TriggerCoordinatorService } from './trigger-coordinator.service';
import { ConfigModule } from '../config/config.module';
import { LoggerModule } from '../logger/logger.module';
import { AdaptersModule } from '../adapters/adapters.module';
import { RedisModule } from '../redis/redis.module';
import { RecipeClientModule } from '../recipe-client/recipe-client.module';
import { SignalMapperModule } from '../signal-mapper/signal-mapper.module';

/**
 * TriggerCoordinatorModule
 *
 * Coordinates trigger signals from PLC to orchestrate recipe loading
 * and camera triggering through ZMQ REQ/REP and Redis pub/sub.
 */
@Module({
    imports: [
        ConfigModule,
        LoggerModule,
        AdaptersModule.forRoot(),
        RedisModule,
        RecipeClientModule,
        SignalMapperModule,
    ],
    providers: [TriggerCoordinatorService],
    exports: [TriggerCoordinatorService],
})
export class TriggerCoordinatorModule {}
