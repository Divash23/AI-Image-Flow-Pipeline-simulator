import { Injectable, OnModuleInit, OnModuleDestroy, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';
import { SignalStatePublisherService } from './signal-state-publisher.service';

interface ForceCommand {
    action: string;
    signalName: string;
    value: boolean | number | string;
}

/**
 * Service to handle force commands from PLC Diagnostics UI
 * Uses REP socket pattern - Hub binds, backend connects with REQ
 */
@Injectable()
export class ForceCommandHandlerService implements OnModuleInit, OnModuleDestroy {
    private signalStates: Map<string, boolean | number | string> = new Map();

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
        @Inject(forwardRef(() => SignalStatePublisherService))
        private signalStatePublisher?: SignalStatePublisherService,
    ) {}

    async onModuleInit() {
        // Note: Socket management is now handled by ZeroMqTransport (NestJS microservice pattern)
        // This service only handles the business logic
        this.logger.log('Force command handler service initialized', 'ForceCommandHandler');
    }

    async onModuleDestroy() {
        // Cleanup if needed
    }

    /**
     * Handle incoming force command
     * Called from controller (NestJS microservice pattern)
     */
    async handleForceCommand(command: ForceCommand): Promise<void> {
        if (command.action !== 'force-signal') {
            throw new Error(`Unknown action: ${command.action}`);
        }

        // Update signal state
        this.signalStates.set(command.signalName, command.value);
        this.logger.log(
            `Force command received: ${command.signalName} = ${command.value}`,
            'ForceCommandHandler',
        );

        // Note: Force mode is for diagnostics/testing only
        // The forced value is stored and published via SignalStatePublisherService
        // For actual PLC control, adapters would need to be updated separately

        // Trigger immediate state publish
        if (this.signalStatePublisher) {
            this.signalStatePublisher.publishSignalState(command.signalName, command.value);
        }
    }

    /**
     * Get current signal states
     */
    getSignalStates(): Map<string, boolean | number | string> {
        return new Map(this.signalStates);
    }

    /**
     * Get a specific signal state
     */
    getSignalState(signalName: string): boolean | number | string | undefined {
        return this.signalStates.get(signalName);
    }

    /**
     * Clear all forced signal states (called when force mode is disabled)
     */
    clearAllForcedStates(): void {
        this.signalStates.clear();
        this.logger.log('All forced signal states cleared', 'ForceCommandHandler');
    }

    /**
     * Clear a specific forced signal state
     */
    clearForcedState(signalName: string): void {
        this.signalStates.delete(signalName);
        this.logger.log(`Cleared forced state for ${signalName}`, 'ForceCommandHandler');
    }
}
