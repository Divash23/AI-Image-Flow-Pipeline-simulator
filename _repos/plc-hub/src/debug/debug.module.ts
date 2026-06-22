import { Module } from '@nestjs/common';
import { ZeromqModule } from '../zeromq/zeromq.module';
import { ResultAggregatorModule } from '../result-aggregator/result-aggregator.module';
import { SignalMapperModule } from '../signal-mapper/signal-mapper.module';
import { AdaptersModule } from '../adapters/adapters.module';
import { HeartbeatModule } from '../heartbeat/heartbeat.module';
import { SignalsConfigModule } from '../signals-config/signals-config.module';
import { DebugController } from './debug.controller';
import { DebugService } from './debug.service';

/**
 * Debug endpoints module
 */
@Module({
    imports: [
        ZeromqModule,
        ResultAggregatorModule,
        SignalMapperModule,
        AdaptersModule.forRoot(),
        HeartbeatModule,
        SignalsConfigModule,
    ],
    controllers: [DebugController],
    providers: [DebugService],
    exports: [DebugService],
})
export class DebugModule {}
