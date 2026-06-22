import { Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { Subject } from 'rxjs';
import { ResultSubscriberService } from '../zeromq/result-subscriber.service';
import {
    ResultAggregatorService,
    AggregatedResult,
} from '../result-aggregator/result-aggregator.service';
import { HeartbeatService } from '../heartbeat/heartbeat.service';
import { LoggerService } from '../logger/logger.service';
import { InspectionResult } from '../core/interfaces/inspection-result.interface';
import { OutboundSignals } from '../core/types/outbound-signals.type';
import { SystemState } from '../core/enums/system-state.enum';
import { ResultState } from '../core/enums/result-state.enum';
import { TriggerErrorStateService } from '../trigger-error-state/trigger-error-state.service';
import { HubOverrideService } from '../hub-control/hub-override.service';
import { TrafficMonitorGateway } from '../traffic-monitor/traffic-monitor.gateway';
import { TrafficBufferService } from '../traffic-monitor/traffic-buffer.service';

/** Last known result values to persist between heartbeat updates */
interface LastResultState {
    componentId: string;
    overallState: ResultState;
    totalProcessingTime: number;
    imageCount: number;
    defectCount: number;
    captureComplete: boolean;
}

/**
 * Service to transform aggregated results to OutboundSignals
 */
@Injectable()
export class SignalMapperService implements OnModuleInit {
    /** Observable stream of mapped outbound signals */
    readonly outboundSignals$ = new Subject<OutboundSignals>();

    /** Current system state */
    private systemState: SystemState = SystemState.INITIALIZING;

    /** Track if any component is being processed */
    private activeComponents: Set<string> = new Set();

    /** Last known result state - persisted between heartbeat updates */
    private lastResult: LastResultState = {
        componentId: '',
        overallState: ResultState.IDLE,
        totalProcessingTime: 0,
        imageCount: 0,
        defectCount: 0,
        captureComplete: false,
    };

    constructor(
        private resultSubscriber: ResultSubscriberService,
        private resultAggregator: ResultAggregatorService,
        private heartbeatService: HeartbeatService,
        private logger: LoggerService,
        private triggerErrorState: TriggerErrorStateService,
        @Optional() private hubOverrideService?: HubOverrideService,
        @Optional() private trafficBuffer?: TrafficBufferService,
        @Optional() private trafficGateway?: TrafficMonitorGateway,
    ) {}

    onModuleInit() {
        // Subscribe to individual inspection results → feed to aggregator
        this.resultSubscriber.results$.subscribe(result => {
            this.handleInspectionResult(result);
        });

        // Subscribe to aggregated results → emit to adapters
        this.resultAggregator.aggregatedResults$.subscribe(aggregated => {
            this.handleAggregatedResult(aggregated);
        });

        // Subscribe to heartbeat updates
        this.heartbeatService.heartbeat$.subscribe(heartbeat => {
            this.emitHeartbeatUpdate(heartbeat);
        });

        // Mark system as ready after initialization
        setTimeout(() => {
            this.systemState = SystemState.READY;
            this.emitSystemStateUpdate();
        }, 1000);
    }

    /**
     * Handle individual inspection result - forward to aggregator
     * Does NOT emit to adapters directly (aggregator handles completion)
     */
    private handleInspectionResult(result: InspectionResult): void {
        this.logger.debug(
            `Received capture for ${result.componentId}/${result.captureId}: ${ResultState[result.result]}`,
            'SignalMapper',
        );

        // Track active component
        if (!this.activeComponents.has(result.componentId)) {
            this.activeComponents.add(result.componentId);
        }

        // Add to aggregator (it will emit when complete)
        this.resultAggregator.addResult(result);
    }

    /**
     * Handle aggregated result - emit final signals to adapters
     */
    private handleAggregatedResult(aggregated: AggregatedResult): void {
        this.logger.log(
            `Emitting aggregated result for ${aggregated.componentId}: ${ResultState[aggregated.overallState]}` +
                (aggregated.warnings.length > 0
                    ? ` [warnings: ${aggregated.warnings.join(', ')}]`
                    : ''),
            'SignalMapper',
        );

        // Remove from active tracking
        this.activeComponents.delete(aggregated.componentId);

        // Store last result for persistence between heartbeat updates
        this.lastResult = {
            componentId: aggregated.componentId,
            overallState: aggregated.overallState,
            totalProcessingTime: aggregated.totalProcessingTimeMs,
            imageCount: aggregated.captureCount,
            defectCount: aggregated.features.length,
            captureComplete: true,
        };

        // Capture result.overallState event
        this.captureSignalEvent('result.overallState', ResultState[aggregated.overallState]);

        // Map to outbound signals (pass through warnings from aggregator)
        const signals: OutboundSignals = {
            system: {
                state: this.activeComponents.size > 0 ? SystemState.BUSY : SystemState.READY,
                heartbeat: this.heartbeatService.currentValue,
                warnings: aggregated.warnings, // Pass through warnings (e.g., AGGREGATION_TIMEOUT)
                errorCode: this.triggerErrorState.getErrorCode(),
            },
            inspection: {
                captureComplete: true, // Aggregation complete means all captures received
            },
            result: {
                componentId: aggregated.componentId,
                overallState: aggregated.overallState,
                totalProcessingTime: aggregated.totalProcessingTimeMs,
                imageCount: aggregated.captureCount,
                defectCount: aggregated.features.length,
                features: aggregated.features,
            },
        };

        // Apply overrides and emit to adapters
        this.outboundSignals$.next(this.applyOverrides(signals));

        // Update system state if no more active components
        if (this.activeComponents.size === 0) {
            this.setSystemReady(); // Use setSystemReady() to capture the state change event
        }
    }

    /**
     * Emit heartbeat update
     * Preserves last known result values between inspections
     */
    private emitHeartbeatUpdate(heartbeat: number): void {
        // Capture heartbeat event
        this.captureSignalEvent('system.heartbeat', heartbeat);

        const signals: OutboundSignals = {
            system: {
                state: this.systemState,
                heartbeat,
                warnings: [],
                errorCode: this.triggerErrorState.getErrorCode(),
            },
            inspection: {
                captureComplete: this.lastResult.captureComplete,
            },
            result: {
                componentId: this.lastResult.componentId,
                overallState: this.lastResult.overallState,
                totalProcessingTime: this.lastResult.totalProcessingTime,
                imageCount: this.lastResult.imageCount,
                defectCount: this.lastResult.defectCount,
                features: [], // Features not persisted in heartbeat (too verbose)
            },
        };

        this.outboundSignals$.next(this.applyOverrides(signals));
    }

    /**
     * Emit system state update
     * Preserves last known result values
     */
    private emitSystemStateUpdate(): void {
        const signals: OutboundSignals = {
            system: {
                state: this.systemState,
                heartbeat: this.heartbeatService.currentValue,
                warnings: [],
                errorCode: this.triggerErrorState.getErrorCode(),
            },
            inspection: {
                captureComplete: this.lastResult.captureComplete,
            },
            result: {
                componentId: this.lastResult.componentId,
                overallState: this.lastResult.overallState,
                totalProcessingTime: this.lastResult.totalProcessingTime,
                imageCount: this.lastResult.imageCount,
                defectCount: this.lastResult.defectCount,
                features: [],
            },
        };

        this.outboundSignals$.next(this.applyOverrides(signals));
        this.logger.log(`System state changed to ${this.systemState}`, 'SignalMapper');
    }

    /**
     * Get current state
     */
    getCurrentState(): {
        systemState: SystemState;
        activeComponents: number;
        lastResult: {
            componentId: string;
            overallState: string;
            totalProcessingTime: number;
            imageCount: number;
            defectCount: number;
        };
    } {
        return {
            systemState: this.systemState,
            activeComponents: this.activeComponents.size,
            lastResult: {
                componentId: this.lastResult.componentId,
                overallState: ResultState[this.lastResult.overallState],
                totalProcessingTime: this.lastResult.totalProcessingTime,
                imageCount: this.lastResult.imageCount,
                defectCount: this.lastResult.defectCount,
            },
        };
    }

    /**
     * Set system state to BUSY (called by TriggerCoordinator when trigger fires)
     */
    setSystemBusy(): void {
        if (this.systemState !== SystemState.BUSY) {
            this.systemState = SystemState.BUSY;
            this.captureSignalEvent('system.state', 'BUSY');
            this.emitSystemStateUpdate();
        }
    }

    /**
     * Set system state to READY (called by TriggerCoordinator on error)
     */
    setSystemReady(): void {
        if (this.systemState !== SystemState.READY) {
            this.systemState = SystemState.READY;
            this.captureSignalEvent('system.state', 'READY');
            this.emitSystemStateUpdate();
        }
    }

    /**
     * Apply overrides to outbound signals before emitting
     */
    private applyOverrides(signals: OutboundSignals): OutboundSignals {
        if (!this.hubOverrideService) {
            return signals;
        }

        const result = { ...signals };

        // Apply inspection.captureComplete override
        if (this.hubOverrideService.hasOverride('inspection.captureComplete')) {
            result.inspection = {
                ...result.inspection,
                captureComplete: this.hubOverrideService.getValueOrOverride(
                    'inspection.captureComplete',
                    result.inspection.captureComplete,
                ) as boolean,
            };
        }

        // Apply system.warnings override
        if (this.hubOverrideService.hasOverride('system.warnings')) {
            result.system = {
                ...result.system,
                warnings: this.hubOverrideService.getValueOrOverride(
                    'system.warnings',
                    result.system.warnings,
                ) as string[],
            };
        }

        // Apply result.overallState override
        if (this.hubOverrideService.hasOverride('result.overallState')) {
            result.result = {
                ...result.result,
                overallState: this.hubOverrideService.getValueOrOverride(
                    'result.overallState',
                    result.result.overallState,
                ) as ResultState,
            };
        }

        return result;
    }

    /**
     * Helper method to capture signal events for traffic monitor
     */
    private captureSignalEvent(signal: string, value: any, forced = false): void {
        if (!this.trafficBuffer || !this.trafficGateway) {
            // Services not available (optional dependencies)
            return;
        }

        const event = {
            timestamp: Date.now(),
            signal,
            value,
            direction: 'outbound' as const,
            metadata: forced ? { forced: true } : undefined,
        };

        this.trafficBuffer.addEvent(signal, value, 'outbound', event.metadata);
        this.trafficGateway.broadcastEvent(event);

        // Debug log occasionally
        if (signal === 'system.heartbeat' && (value as number) % 50 === 0) {
            this.logger.debug(`Captured and broadcasting: ${signal}=${value}`, 'SignalMapper');
        }
    }
}
