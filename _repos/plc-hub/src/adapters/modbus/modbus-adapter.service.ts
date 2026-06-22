import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { LoggerService } from '../../logger/logger.service';
import { SignalsConfigService } from '../../signals-config/signals-config.service';
import { ModbusServerService } from './modbus-server.service';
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
import { HOLDING_REGISTERS, INPUT_REGISTERS } from './constants/register-addresses';

/**
 * Modbus TCP protocol adapter implementing IProtocolAdapter
 */
@Injectable()
export class ModbusAdapterService implements IProtocolAdapter, OnModuleInit, OnModuleDestroy {
    readonly name = 'modbus-tcp';
    readonly type = 'modbus' as const;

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

    /** Polling interval handle */
    private pollingInterval: NodeJS.Timeout | null = null;

    /** Previous input register values for change detection */
    private previousInputRegisters: Record<number, number> = {
        [INPUT_REGISTERS.TRIGGER]: 0,
        [INPUT_REGISTERS.RESET]: 0,
        [INPUT_REGISTERS.RECIPE_ID]: 0,
    };

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
        private signalsConfig: SignalsConfigService,
        private modbusServer: ModbusServerService,
    ) {}

    async onModuleInit() {
        if (this.config.adapters.modbus.enabled) {
            await this.initialize({
                enabled: true,
                name: this.name,
                type: this.type,
                options: {
                    port: this.config.adapters.modbus.port,
                },
            });
            await this.connect();
        }
    }

    get isConnected(): boolean {
        return this._isConnected;
    }

    async initialize(config: ProtocolAdapterConfig): Promise<void> {
        this.logger.log(
            `Initializing Modbus adapter on port ${config.options.port}`,
            'ModbusAdapter',
        );
    }

    async connect(): Promise<boolean> {
        try {
            // Server is started by ModbusServerService
            const status = this.modbusServer.getStatus();
            this._isConnected = status.running;
            this.lastCommunication = new Date();
            this.logger.log('Modbus adapter connected', 'ModbusAdapter');

            // Start inbound signal polling
            this.startInboundPolling();

            return true;
        } catch (error) {
            this.errors.push(`Connection failed: ${error}`);
            this.metrics.errorCount++;
            return false;
        }
    }

    async disconnect(): Promise<void> {
        this.stopInboundPolling();
        this._isConnected = false;
        this.logger.log('Modbus adapter disconnected', 'ModbusAdapter');
    }

    onModuleDestroy(): void {
        this.stopInboundPolling();
    }

    async writeOutboundSignals(signals: OutboundSignals): Promise<boolean> {
        if (!this._isConnected) {
            return false;
        }

        const startTime = Date.now();

        try {
            // Write system signals
            if (this.signalsConfig.isOutboundEnabled('system', 'heartbeat')) {
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.HEARTBEAT,
                    signals.system.heartbeat,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('system', 'state')) {
                const stateValue = SystemStateNumeric[signals.system.state];
                this.modbusServer.writeHoldingRegister(HOLDING_REGISTERS.SYSTEM_STATE, stateValue);
            }

            // Write result signals
            if (this.signalsConfig.isOutboundEnabled('result', 'overallState')) {
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.RESULT_STATE,
                    signals.result.overallState,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'totalProcessingTime')) {
                // Split 32-bit processing time into two 16-bit registers
                const time = signals.result.totalProcessingTime;
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.PROCESSING_TIME_LOW,
                    time & 0xffff,
                );
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.PROCESSING_TIME_HIGH,
                    (time >> 16) & 0xffff,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'imageCount')) {
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.IMAGE_COUNT,
                    signals.result.imageCount,
                );
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'defectCount')) {
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.DEFECT_COUNT,
                    signals.result.defectCount,
                );
            }

            // Write inspection signals
            if (this.signalsConfig.isOutboundEnabled('inspection', 'captureComplete')) {
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.CAPTURE_COMPLETE,
                    signals.inspection.captureComplete ? 1 : 0,
                );
            }

            // Write component ID - Reserved register, outputs 0 (structure TBD)
            // Note: componentId is a string, cannot be represented in 16-bit Modbus register
            // This is a placeholder until a numeric encoding scheme is agreed upon
            this.modbusServer.writeHoldingRegister(HOLDING_REGISTERS.COMPONENT_ID, 0);

            // Write error code from trigger coordinator
            if (this.signalsConfig.isOutboundEnabled('system', 'errorCode')) {
                this.modbusServer.writeHoldingRegister(
                    HOLDING_REGISTERS.ERROR_CODE,
                    signals.system.errorCode,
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
            this.logger.error(`Failed to write signals: ${error}`, undefined, 'ModbusAdapter');
            return false;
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

    // ============================================
    // Inbound Signal Polling
    // ============================================

    /**
     * Start polling input registers for changes
     */
    private startInboundPolling(): void {
        if (this.pollingInterval) {
            return; // Already polling
        }

        const intervalMs = this.config.adapters.modbus.pollingIntervalMs;
        this.logger.log(
            `Starting inbound signal polling (interval: ${intervalMs}ms)`,
            'ModbusAdapter',
        );

        // Log which signals are enabled for debugging
        const recipeIdEnabled = this.signalsConfig.isInboundEnabled('job', 'recipeId');
        const triggerEnabled = this.signalsConfig.isInboundEnabled('control', 'trigger');
        const resetEnabled = this.signalsConfig.isInboundEnabled('control', 'reset');
        this.logger.log(
            `Inbound signals: trigger=${triggerEnabled}, reset=${resetEnabled}, recipeId=${recipeIdEnabled}`,
            'ModbusAdapter',
        );

        this.pollingInterval = setInterval(() => {
            this.pollInputRegisters();
        }, intervalMs);
    }

    /**
     * Stop polling input registers
     */
    private stopInboundPolling(): void {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
            this.logger.log('Stopped inbound signal polling', 'ModbusAdapter');
        }
    }

    /**
     * Poll input registers and emit signals on change
     *
     * IMPORTANT: Signal processing order matters!
     * Job data (recipeId) must be processed BEFORE control signals (trigger)
     * to ensure recipe ID is available when trigger is handled.
     */
    private pollInputRegisters(): void {
        if (!this._isConnected) {
            return;
        }

        // Read current input register values
        const currentTrigger = this.modbusServer.readInputRegister(INPUT_REGISTERS.TRIGGER);
        const currentReset = this.modbusServer.readInputRegister(INPUT_REGISTERS.RESET);
        const currentRecipeId = this.modbusServer.readInputRegister(INPUT_REGISTERS.RECIPE_ID);

        // 1. Process job data signals FIRST (recipeId must be set before trigger)
        if (this.signalsConfig.isInboundEnabled('job', 'recipeId')) {
            if (currentRecipeId !== this.previousInputRegisters[INPUT_REGISTERS.RECIPE_ID]) {
                this.logger.debug(
                    `RecipeId register changed: ${this.previousInputRegisters[INPUT_REGISTERS.RECIPE_ID]} → ${currentRecipeId}`,
                    'ModbusAdapter',
                );
                // Cast numeric register value to string for internal use
                this.emitInboundSignal({
                    path: 'job.recipeId',
                    value: String(currentRecipeId),
                    timestamp: new Date(),
                });
                this.previousInputRegisters[INPUT_REGISTERS.RECIPE_ID] = currentRecipeId;
                this.metrics.messagesReceived++;
            }
        }

        // 2. Process reset signal (clears errors before new trigger)
        if (this.signalsConfig.isInboundEnabled('control', 'reset')) {
            if (currentReset !== this.previousInputRegisters[INPUT_REGISTERS.RESET]) {
                this.logger.debug(
                    `Reset register changed: ${this.previousInputRegisters[INPUT_REGISTERS.RESET]} → ${currentReset}`,
                    'ModbusAdapter',
                );
                this.emitInboundSignal({
                    path: 'control.reset',
                    value: currentReset !== 0,
                    timestamp: new Date(),
                });
                this.previousInputRegisters[INPUT_REGISTERS.RESET] = currentReset;
                this.metrics.messagesReceived++;
            }
        }

        // 3. Process trigger signal LAST (after job data is available)
        if (this.signalsConfig.isInboundEnabled('control', 'trigger')) {
            if (currentTrigger !== this.previousInputRegisters[INPUT_REGISTERS.TRIGGER]) {
                this.logger.debug(
                    `Trigger register changed: ${this.previousInputRegisters[INPUT_REGISTERS.TRIGGER]} → ${currentTrigger}`,
                    'ModbusAdapter',
                );
                this.emitInboundSignal({
                    path: 'control.trigger',
                    value: currentTrigger !== 0,
                    timestamp: new Date(),
                });
                this.previousInputRegisters[INPUT_REGISTERS.TRIGGER] = currentTrigger;
                this.metrics.messagesReceived++;
            }
        }
    }
}
