import { Module } from '@nestjs/common';
import { TrafficBufferService } from './traffic-buffer.service';
import { TrafficMonitorGateway } from './traffic-monitor.gateway';
import { LoggerModule } from '../logger/logger.module';

/**
 * Module for traffic monitoring and event streaming
 * Provides WebSocket endpoint for Logic Analyzer
 */
@Module({
    imports: [LoggerModule],
    providers: [TrafficBufferService, TrafficMonitorGateway],
    exports: [TrafficBufferService, TrafficMonitorGateway],
})
export class TrafficMonitorModule {}
