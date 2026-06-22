import { Injectable } from '@nestjs/common';
import { ResultSubscriberService } from '../zeromq/result-subscriber.service';
import { ResultAggregatorService } from '../result-aggregator/result-aggregator.service';
import { SignalMapperService } from '../signal-mapper/signal-mapper.service';
import { AdapterRegistryService } from '../adapters/adapter-registry.service';
import { HeartbeatService } from '../heartbeat/heartbeat.service';
import { SignalsConfigService } from '../signals-config/signals-config.service';

export interface DebugStatus {
    timestamp: string;
    zeromq: {
        connected: boolean;
        address: string;
    };
    aggregator: {
        activeAggregations: number;
        componentIds: string[];
    };
    signalMapper: {
        systemState: string;
        activeComponents: number;
        lastResult: {
            componentId: string;
            overallState: string;
            totalProcessingTime: number;
            imageCount: number;
            defectCount: number;
        };
    };
    heartbeat: {
        currentValue: number;
    };
    enabledSignals: string[];
}

export interface DebugAdapters {
    adapters: Array<{
        name: string;
        type: string;
        connected: boolean;
        lastCommunication: string | null;
        errors: string[];
        metrics: {
            messagesSent: number;
            messagesReceived: number;
            errorCount: number;
            avgWriteLatencyMs: number;
        };
    }>;
}

/**
 * Debug service for status and diagnostics
 */
@Injectable()
export class DebugService {
    constructor(
        private resultSubscriber: ResultSubscriberService,
        private resultAggregator: ResultAggregatorService,
        private signalMapper: SignalMapperService,
        private adapterRegistry: AdapterRegistryService,
        private heartbeatService: HeartbeatService,
        private signalsConfig: SignalsConfigService,
    ) {}

    /**
     * Get debug status
     */
    getStatus(): DebugStatus {
        const zmqStatus = this.resultSubscriber.getStatus();
        const aggregatorStatus = this.resultAggregator.getStatus();
        const mapperState = this.signalMapper.getCurrentState();

        return {
            timestamp: new Date().toISOString(),
            zeromq: zmqStatus,
            aggregator: aggregatorStatus,
            signalMapper: {
                systemState: mapperState.systemState,
                activeComponents: mapperState.activeComponents,
                lastResult: mapperState.lastResult,
            },
            heartbeat: {
                currentValue: this.heartbeatService.currentValue,
            },
            enabledSignals: this.signalsConfig.getEnabledOutboundSignals(),
        };
    }

    /**
     * Get adapter details
     */
    getAdapters(): DebugAdapters {
        const statuses = this.adapterRegistry.getAdapterStatuses();
        return {
            adapters: statuses.map(s => ({
                name: s.name,
                type: s.type,
                connected: s.connected,
                lastCommunication: s.lastCommunication?.toISOString() || null,
                errors: s.errors,
                metrics: s.metrics,
            })),
        };
    }

    /**
     * Get current signal values (for traffic monitor)
     */
    getSignals(): Record<string, unknown> {
        const mapperState = this.signalMapper.getCurrentState();
        return {
            system: {
                state: mapperState.systemState,
                heartbeat: this.heartbeatService.currentValue,
            },
            activeComponents: mapperState.activeComponents,
        };
    }
}
