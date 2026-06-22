import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { CoreModule } from './core/core.module';
import { LoggerModule } from './logger/logger.module';
import { SignalsConfigModule } from './signals-config/signals-config.module';
import { HeartbeatModule } from './heartbeat/heartbeat.module';
import { ZeromqModule } from './zeromq/zeromq.module';
import { ResultAggregatorModule } from './result-aggregator/result-aggregator.module';
import { SignalMapperModule } from './signal-mapper/signal-mapper.module';
import { AdaptersModule } from './adapters/adapters.module';
import { HealthModule } from './health/health.module';
import { DebugModule } from './debug/debug.module';
import { RedisModule } from './redis/redis.module';
import { RecipeClientModule } from './recipe-client/recipe-client.module';
import { TriggerCoordinatorModule } from './trigger-coordinator/trigger-coordinator.module';
import { FrontendModule } from './frontend/frontend.module';
import { TriggerErrorStateModule } from './trigger-error-state/trigger-error-state.module';
import { HubControlModule } from './hub-control/hub-control.module';
import { TrafficMonitorModule } from './traffic-monitor/traffic-monitor.module';

/**
 * Root application module
 * Wires together all PLC Hub components
 */
@Module({
    imports: [
        // Global configuration (loaded first)
        ConfigModule,

        // Core types and interfaces
        CoreModule,

        // Logging infrastructure
        LoggerModule,

        // Shared error state (global, used by TriggerCoordinator and SignalMapper)
        TriggerErrorStateModule,

        // Signal configuration
        SignalsConfigModule,

        // Heartbeat generation
        HeartbeatModule,

        // Backend integration (ZeroMQ subscriber)
        ZeromqModule,

        // Result aggregation
        ResultAggregatorModule,

        // Signal translation
        SignalMapperModule,

        // Protocol adapters (dynamic loading)
        AdaptersModule.forRoot(),

        // Health checks
        HealthModule,

        // Debug endpoints
        DebugModule,

        // Redis pub/sub (for sequence:trigger to Camera Orchestrator)
        RedisModule,

        // Recipe client (ZMQ REQ to Post-Processor)
        RecipeClientModule,

        // Trigger coordination (PLC trigger → Recipe load → Camera trigger)
        TriggerCoordinatorModule,

        // I/O Commissioning: inject/override API
        HubControlModule,

        // I/O Commissioning: traffic monitor (WebSocket for Logic Analyzer)
        TrafficMonitorModule,

        // I/O Commissioning frontend (SPA)
        FrontendModule,
    ],
})
export class AppModule {}
