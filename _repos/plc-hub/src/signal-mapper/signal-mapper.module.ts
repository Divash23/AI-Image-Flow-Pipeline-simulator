import { Module, forwardRef } from '@nestjs/common';
import { ZeromqModule } from '../zeromq/zeromq.module';
import { ResultAggregatorModule } from '../result-aggregator/result-aggregator.module';
import { HeartbeatModule } from '../heartbeat/heartbeat.module';
import { TrafficMonitorModule } from '../traffic-monitor/traffic-monitor.module';
import { SignalMapperService } from './signal-mapper.service';

/**
 * Module for signal mapping
 */
@Module({
    imports: [
        forwardRef(() => ZeromqModule),
        ResultAggregatorModule,
        HeartbeatModule,
        forwardRef(() => TrafficMonitorModule),
    ],
    providers: [SignalMapperService],
    exports: [SignalMapperService],
})
export class SignalMapperModule {}
