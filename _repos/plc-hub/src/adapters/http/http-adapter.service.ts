import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { LoggerService } from '../../logger/logger.service';
import { SignalsConfigService } from '../../signals-config/signals-config.service';
import {
    IProtocolAdapter,
    ProtocolAdapterConfig,
    AdapterStatus,
    AdapterMetrics,
    InboundSignalCallback,
    InboundSignalEvent,
} from '../../core/interfaces/protocol-adapter.interface';
import { OutboundSignals } from '../../core/types/outbound-signals.type';
import { createDefaultOutboundSignals } from '../../core/types/outbound-signals.type';

/**
 * HTTP REST API protocol adapter implementing IProtocolAdapter
 * Provides the same signals as Modbus and OPC UA adapters via HTTP endpoints
 */
@Injectable()
export class HttpAdapterService implements IProtocolAdapter, OnModuleInit, OnModuleDestroy {
    readonly name = 'http';
    readonly type = 'http' as const;

    private _isConnected = false;
    private inboundCallbacks: InboundSignalCallback[] = [];
    private metrics: AdapterMetrics = {
        messagesSent: 0,
        messagesReceived: 0,
        errorCount: 0,
        avgWriteLatencyMs: 0,
    };
    private lastCommunication: Date | null = null;
    private errors: string[] = [];
    private writeLatencies: number[] = [];

    /** Current outbound signals stored in memory for GET endpoints */
    private currentOutboundSignals: OutboundSignals = createDefaultOutboundSignals();

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
        private signalsConfig: SignalsConfigService,
    ) {}

    async onModuleInit() {
        if (this.config.adapters.http.enabled) {
            await this.initialize({
                enabled: true,
                name: this.name,
                type: this.type,
                options: {
                    basePath: this.config.adapters.http.basePath || '/api/http',
                },
            });
            await this.connect();
        }
    }

    onModuleDestroy(): void {
        this.disconnect();
    }

    // ========================================
    // IProtocolAdapter Implementation
    // ========================================

    get isConnected(): boolean {
        return this._isConnected;
    }

    async initialize(config: ProtocolAdapterConfig): Promise<void> {
        const basePath = (config.options.basePath as string) || '/api/http';
        this.logger.log(`Initializing HTTP adapter with base path: ${basePath}`, 'HttpAdapter');
    }

    async connect(): Promise<boolean> {
        try {
            // HTTP adapter is always "connected" (stateless HTTP)
            // Connection state reflects HTTP server availability
            this._isConnected = true;
            this.lastCommunication = new Date();
            this.logger.log('HTTP adapter connected', 'HttpAdapter');
            return true;
        } catch (error) {
            this.errors.push(`Connection failed: ${error}`);
            this.metrics.errorCount++;
            return false;
        }
    }

    async disconnect(): Promise<void> {
        this._isConnected = false;
        this.logger.log('HTTP adapter disconnected', 'HttpAdapter');
    }

    async writeOutboundSignals(signals: OutboundSignals): Promise<boolean> {
        if (!this._isConnected) {
            return false;
        }

        const startTime = Date.now();

        try {
            // Store signals in memory for GET endpoints
            this.currentOutboundSignals = signals;

            // Update metrics
            const latency = Date.now() - startTime;
            this.writeLatencies.push(latency);
            if (this.writeLatencies.length > 100) {
                this.writeLatencies.shift();
            }
            this.metrics.avgWriteLatencyMs =
                this.writeLatencies.reduce((a, b) => a + b, 0) / this.writeLatencies.length;
            this.metrics.messagesSent++;
            this.lastCommunication = new Date();

            return true;
        } catch (error) {
            this.errors.push(`Write failed: ${error}`);
            if (this.errors.length > 10) {
                this.errors.shift();
            }
            this.metrics.errorCount++;
            this.logger.error(`Failed to write signals: ${error}`, undefined, 'HttpAdapter');
            return false;
        }
    }

    onInboundSignal(callback: InboundSignalCallback): void {
        this.inboundCallbacks.push(callback);
    }

    /**
     * Emit inbound signal to all callbacks
     * Called by HTTP controller when POST request is received
     */
    emitInboundSignal(signal: InboundSignalEvent): void {
        this.metrics.messagesReceived++;
        this.lastCommunication = new Date();

        for (const callback of this.inboundCallbacks) {
            try {
                callback(signal);
            } catch (error) {
                this.logger.error(
                    `Error in inbound signal callback: ${error}`,
                    undefined,
                    'HttpAdapter',
                );
            }
        }
    }

    getStatus(): AdapterStatus {
        return {
            name: this.name,
            type: this.type,
            connected: this._isConnected,
            lastCommunication: this.lastCommunication,
            errors: [...this.errors],
            metrics: { ...this.metrics },
        };
    }

    // ========================================
    // Public Methods for HTTP Controller
    // ========================================

    /**
     * Get current outbound signals
     * Used by HTTP controller GET endpoints
     */
    getOutboundSignals(): OutboundSignals {
        return this.currentOutboundSignals;
    }

    /**
     * Get specific signal value by path
     * @param path Signal path (e.g., 'system.state', 'result.overallState')
     */
    getSignalValue(path: string): unknown {
        const parts = path.split('.');
        if (parts.length !== 2) return undefined;

        const [category, signal] = parts;
        const signals = this.currentOutboundSignals;

        switch (category) {
            case 'system':
                return (signals.system as Record<string, any>)[signal]; // assume system is dynamic
            case 'inspection':
                return (signals.inspection as Record<string, any>)[signal]; // assume inspection is dynamic
            case 'result':
                // safest way: map string to known keys
                const result = signals.result;
                switch (signal) {
                    case 'componentId':
                        return result.componentId;
                    case 'overallState':
                        return result.overallState;
                    case 'totalProcessingTime':
                        return result.totalProcessingTime;
                    case 'imageCount':
                        return result.imageCount;
                    case 'defectCount':
                        return result.defectCount;
                    case 'features':
                        return result.features;
                    default:
                        return undefined;
                }
            default:
                return undefined;
        }
    }
}
