import { Injectable, OnModuleInit, OnModuleDestroy, Inject, forwardRef } from '@nestjs/common';
import { Socket } from 'zeromq';
import { ZeromqService } from './zeromq.service';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';
import { ForceCommandHandlerService } from './force-command-handler.service';
import { SignalMapperService } from '../signal-mapper/signal-mapper.service';
import { SystemState, SystemStateNumeric } from '../core/enums/system-state.enum';
import { ResultState } from '../core/enums/result-state.enum';
import { OutboundSignals } from '../core/types/outbound-signals.type';

interface SignalState {
    signalName: string;
    value: boolean | number | string;
}

/**
 * Service to publish signal state updates to backend
 * Uses PUB socket pattern - Hub binds, backend connects with SUB
 */
@Injectable()
export class SignalStatePublisherService implements OnModuleInit, OnModuleDestroy {
    private socket: Socket | null = null;
    private isRunning = false;
    private publishInterval: NodeJS.Timeout | null = null;
    private lastPublishedStates: Map<string, boolean | number | string> = new Map();
    private latestOutboundSignals: OutboundSignals | null = null;

    constructor(
        private zeromqService: ZeromqService,
        private config: ConfigService,
        private logger: LoggerService,
        @Inject(forwardRef(() => ForceCommandHandlerService))
        private forceCommandHandler: ForceCommandHandlerService,
        @Inject(forwardRef(() => SignalMapperService))
        private signalMapper: SignalMapperService,
    ) {}

    async onModuleInit() {
        await this.start();
    }

    async onModuleDestroy() {
        await this.stop();
    }

    /**
     * Start the signal state publisher
     * Binds PUB socket to publish signal state updates
     */
    private async start(): Promise<void> {
        if (this.isRunning) {
            this.logger.log('Signal state publisher already running', 'SignalStatePublisher');
            return;
        }

        try {
            // Get state address and publish interval from config
            const stateAddress = this.config.zmq.stateAddress;
            const publishIntervalMs = this.config.zmq.publishIntervalMs;

            this.logger.log(
                `Binding PUB socket for signal states at ${stateAddress}`,
                'SignalStatePublisher',
            );

            this.socket = this.zeromqService.createSocket('pub');
            this.zeromqService.bindSocket(this.socket, stateAddress);
            this.zeromqService.registerSocket('signal-state-publisher', this.socket);

            // Subscribe to outbound signals so we can publish actual (non-forced) states too
            this.signalMapper.outboundSignals$.subscribe(signals => {
                this.latestOutboundSignals = signals;
            });

            // Start periodic publishing
            this.startStatePublishing(publishIntervalMs);

            this.isRunning = true;
            this.logger.log('Signal state publisher started successfully', 'SignalStatePublisher');
        } catch (error) {
            this.logger.error(
                `Failed to start signal state publisher: ${error}`,
                undefined,
                'SignalStatePublisher',
            );
        }
    }

    /**
     * Start periodic state publishing
     */
    private startStatePublishing(intervalMs: number): void {
        this.publishInterval = setInterval(() => {
            this.publishAllStates();
        }, intervalMs);
    }

    /**
     * Publish all current signal states
     */
    private publishAllStates(): void {
        if (!this.socket) {
            return;
        }

        // Get forced signal states from force command handler
        const forcedStates = this.forceCommandHandler.getSignalStates();

        // Publish forced states + derived outbound states from inspection results.
        // Forced states override derived states (same signalName).
        const allStates = new Map<string, boolean | number | string>();

        // Add derived outbound states (if available)
        const derived = this.deriveStatesFromOutboundSignals(this.latestOutboundSignals);
        derived.forEach((value, signalName) => {
            allStates.set(signalName, value);
        });

        // Add forced states
        forcedStates.forEach((value, signalName) => {
            allStates.set(signalName, value);
        });

        // Publish all states (only if changed to reduce traffic)
        allStates.forEach((value, signalName) => {
            const lastValue = this.lastPublishedStates.get(signalName);
            if (lastValue !== value) {
                this.publishSignalState(signalName, value);
                this.lastPublishedStates.set(signalName, value);
            }
        });
    }

    /**
     * Derive "PLC Diagnostics" signal names from the Hub's OutboundSignals structure.
     * Maps all signals to match Modbus register table and customer_signals.json.
     *
     * Modbus Register Mapping (Hub → PLC):
     * - Address 0: Heartbeat (UINT16, 0-255)
     * - Address 1: System State (UINT16, 0=INIT, 1=READY, 2=BUSY, 99=ERROR)
     * - Address 2: Result State (UINT16, 0=IDLE, 2=OK, 3=NOK, 4=ERROR)
     * - Address 3: Processing Time Low (UINT16, low word)
     * - Address 4: Processing Time High (UINT16, high word)
     * - Address 5: Image Count (UINT16)
     * - Address 6: Defect Count (UINT16)
     * - Address 7: Capture Complete (UINT16, 0=In Progress, 1=Complete)
     * - Address 8: Component ID (reserved, outputs 0 in Modbus, but available as string signal)
     */
    private deriveStatesFromOutboundSignals(
        signals: OutboundSignals | null,
    ): Map<string, boolean | number | string> {
        const map = new Map<string, boolean | number | string>();
        if (!signals) {
            return map;
        }

        // === Modbus Register Signals (matching register table) ===

        // Address 0: Heartbeat (0-255, rolling counter)
        map.set('Heartbeat', signals.system.heartbeat);

        // Address 1: System State (0=INIT, 1=READY, 2=BUSY, 99=ERROR)
        map.set('SystemState', SystemStateNumeric[signals.system.state] ?? 0);

        // Address 2: Result State (0=IDLE, 2=OK, 3=NOK, 4=ERROR)
        map.set('ResultState', signals.result.overallState);

        // Address 3-4: Processing Time (split into Low/High words for UINT32 → 2x UINT16)
        const processingTime = signals.result.totalProcessingTime;
        map.set('ProcessingTimeLow', processingTime & 0xffff); // Low 16 bits
        map.set('ProcessingTimeHigh', (processingTime >> 16) & 0xffff); // High 16 bits

        // Address 5: Image Count
        map.set('ImageCount', signals.result.imageCount);

        // Address 6: Defect Count
        map.set('DefectCount', signals.result.defectCount);

        // Address 7: Capture Complete (0=In Progress, 1=Complete)
        map.set('CaptureComplete', signals.inspection.captureComplete ? 1 : 0);

        // Address 8: Component ID (as string, Modbus adapter may map differently)
        map.set('ComponentId', signals.result.componentId || '');

        // === Legacy/Compatibility Signals (for customer_signals.json) ===

        // SystemReady: READY => true, otherwise false
        map.set('SystemReady', signals.system.state === SystemState.READY);

        // Result OK/NOK: based on overallState
        map.set('ResultOK', signals.result.overallState === ResultState.OK);
        map.set('ResultNOK', signals.result.overallState === ResultState.NOK);

        // ErrorCode
        map.set('ErrorCode', signals.system.errorCode ?? 0);

        // Warnings (as comma-separated string, if needed)
        if (signals.system.warnings.length > 0) {
            map.set('Warnings', signals.system.warnings.join(', '));
        }

        return map;
    }

    /**
     * Publish a single signal state update
     */
    publishSignalState(signalName: string, value: boolean | number | string): void {
        if (!this.socket) {
            return;
        }

        const stateUpdate: SignalState = {
            signalName,
            value,
        };

        try {
            this.socket.send(JSON.stringify(stateUpdate));
            this.lastPublishedStates.set(signalName, value);
        } catch (error) {
            this.logger.error(
                `Error publishing signal state: ${error}`,
                undefined,
                'SignalStatePublisher',
            );
        }
    }

    /**
     * Stop the signal state publisher
     */
    private async stop(): Promise<void> {
        if (!this.isRunning) {
            return;
        }

        this.logger.log('Stopping signal state publisher...', 'SignalStatePublisher');

        if (this.publishInterval) {
            clearInterval(this.publishInterval);
            this.publishInterval = null;
        }

        if (this.socket) {
            this.zeromqService.closeSocket(this.socket);
            this.socket = null;
        }

        this.isRunning = false;
        this.logger.log('Signal state publisher stopped', 'SignalStatePublisher');
    }
}
