import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { LoggerService } from '../../logger/logger.service';
import { SignalsConfigService } from '../../signals-config/signals-config.service';
import { OpcuaServerService } from './opcua-server.service';
import {
    IProtocolAdapter,
    ProtocolAdapterConfig,
    AdapterStatus,
    AdapterMetrics,
    InboundSignalCallback,
    InboundSignalEvent,
} from '../../core/interfaces/protocol-adapter.interface';
import { OutboundSignals } from '../../core/types/outbound-signals.type';
import { SystemStateNumeric } from '../../core/enums/system-state.enum';
import { OUTBOUND_NODE_IDS, INBOUND_NODE_IDS } from './constants/node-ids';

/**
 * OPC UA protocol adapter implementing IProtocolAdapter
 * Provides the same signals as Modbus adapter plus componentId
 */
@Injectable()
export class OpcuaAdapterService implements IProtocolAdapter, OnModuleInit {
    readonly name = 'opcua';
    readonly type = 'opcua' as const;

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

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
        private signalsConfig: SignalsConfigService,
        private opcuaServer: OpcuaServerService,
    ) {}

    async onModuleInit() {
        if (this.config.adapters.opcua.enabled) {
            await this.initialize({
                enabled: true,
                name: this.name,
                type: this.type,
                options: {
                    port: this.config.adapters.opcua.port,
                },
            });
            await this.connect();

            // Register for inbound writes from OPC UA clients
            this.opcuaServer.onWrite((nodeId, value) => {
                this.handleOpcuaWrite(nodeId, value);
            });
        }
    }

    get isConnected(): boolean {
        return this._isConnected;
    }

    async initialize(config: ProtocolAdapterConfig): Promise<void> {
        this.logger.log(
            `Initializing OPC UA adapter on port ${config.options.port}`,
            'OpcuaAdapter',
        );
    }

    async connect(): Promise<boolean> {
        try {
            // Server is started by OpcuaServerService
            const status = this.opcuaServer.getStatus();
            this._isConnected = status.running;
            this.lastCommunication = new Date();
            this.logger.log('OPC UA adapter connected', 'OpcuaAdapter');
            return true;
        } catch (error) {
            this.errors.push(`Connection failed: ${error}`);
            this.metrics.errorCount++;
            return false;
        }
    }

    async disconnect(): Promise<void> {
        this._isConnected = false;
        this.logger.log('OPC UA adapter disconnected', 'OpcuaAdapter');
    }

    async writeOutboundSignals(signals: OutboundSignals): Promise<boolean> {
        if (!this._isConnected) {
            return false;
        }

        const startTime = Date.now();

        try {
            // Write system signals
            if (this.signalsConfig.isOutboundEnabled('system', 'heartbeat')) {
                this.opcuaServer.writeVariable(
                    OUTBOUND_NODE_IDS.SYSTEM_HEARTBEAT,
                    signals.system.heartbeat,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('system', 'state')) {
                const stateValue = SystemStateNumeric[signals.system.state];
                this.opcuaServer.writeVariable(OUTBOUND_NODE_IDS.SYSTEM_STATE, stateValue);
            }

            // Serialize warnings array as JSON string
            this.opcuaServer.writeVariable(
                OUTBOUND_NODE_IDS.SYSTEM_WARNINGS,
                JSON.stringify(signals.system.warnings),
            );

            // Write inspection signals
            if (this.signalsConfig.isOutboundEnabled('inspection', 'captureComplete')) {
                this.opcuaServer.writeVariable(
                    OUTBOUND_NODE_IDS.CAPTURE_COMPLETE,
                    signals.inspection.captureComplete,
                );
            }

            // Write result signals (including componentId - OPC UA specific)
            this.opcuaServer.writeVariable(
                OUTBOUND_NODE_IDS.RESULT_COMPONENT_ID,
                signals.result.componentId,
            );

            if (this.signalsConfig.isOutboundEnabled('result', 'overallState')) {
                this.opcuaServer.writeVariable(
                    OUTBOUND_NODE_IDS.RESULT_STATE,
                    signals.result.overallState,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'totalProcessingTime')) {
                // OPC UA uses native UInt32, no need to split
                this.opcuaServer.writeVariable(
                    OUTBOUND_NODE_IDS.RESULT_PROCESSING_TIME,
                    signals.result.totalProcessingTime,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'imageCount')) {
                this.opcuaServer.writeVariable(
                    OUTBOUND_NODE_IDS.RESULT_IMAGE_COUNT,
                    signals.result.imageCount,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'defectCount')) {
                this.opcuaServer.writeVariable(
                    OUTBOUND_NODE_IDS.RESULT_DEFECT_COUNT,
                    signals.result.defectCount,
                );
            }

            // Serialize features as JSON string
            if (this.signalsConfig.isOutboundEnabled('result', 'features')) {
                this.opcuaServer.writeVariable(
                    OUTBOUND_NODE_IDS.RESULT_FEATURES_JSON,
                    JSON.stringify(signals.result.features),
                );
            }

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
            this.logger.error(`Failed to write signals: ${error}`, undefined, 'OpcuaAdapter');
            return false;
        }
    }

    /**
     * Handle write from OPC UA client (inbound signal)
     */
    private handleOpcuaWrite(nodeId: string, value: unknown): void {
        this.metrics.messagesReceived++;
        this.lastCommunication = new Date();

        // Map node ID to signal path
        let signalPath: string | null = null;

        if (nodeId === INBOUND_NODE_IDS.CONTROL_TRIGGER) {
            signalPath = 'control.trigger';
        } else if (nodeId === INBOUND_NODE_IDS.CONTROL_RESET) {
            signalPath = 'control.reset';
        } else if (nodeId === INBOUND_NODE_IDS.JOB_RECIPE_ID) {
            signalPath = 'job.recipeId';
        }

        if (signalPath) {
            const signal: InboundSignalEvent = {
                path: signalPath,
                value: value,
                timestamp: new Date(),
            };
            this.emitInboundSignal(signal);
            this.logger.debug(`Inbound signal: ${signalPath} = ${value}`, 'OpcuaAdapter');
        }
    }

    onInboundSignal(callback: InboundSignalCallback): void {
        this.inboundCallbacks.push(callback);
    }

    /**
     * Emit inbound signal to all callbacks
     */
    private emitInboundSignal(signal: InboundSignalEvent): void {
        for (const callback of this.inboundCallbacks) {
            callback(signal);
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
}
