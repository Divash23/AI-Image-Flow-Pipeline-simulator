import { Injectable, OnModuleInit } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { LoggerService } from '../logger/logger.service';
import { ConfigService } from '../config/config.service';
import { AdapterRegistryService } from '../adapters/adapter-registry.service';
import { RedisService } from '../redis/redis.service';
import { RecipeClientService } from '../recipe-client/recipe-client.service';
import { InboundSignalEvent } from '../core/interfaces/protocol-adapter.interface';
import { SignalMapperService } from '../signal-mapper/signal-mapper.service';
import {
    TriggerErrorStateService,
    TriggerErrorCode,
} from '../trigger-error-state/trigger-error-state.service';

/**
 * Trigger message published to Redis for Camera Orchestrator
 */
export interface TriggerMessage {
    triggerUid: string;
    recipeId: string;
    sequenceName: string;
    traceabilityId?: string;
    batchId?: string;
    timestamp: number;
}

/**
 * Trigger coordinator state
 */
interface TriggerState {
    /** Previous trigger value for edge detection */
    lastTriggerValue: boolean;
    /** Current active trigger (if any) */
    activeTriggerUid: string | null;
    /** Last error code (0 = no error) */
    lastErrorCode: number;
    /** Recipe ID from last successful trigger */
    lastRecipeId: string | null;
}

// TriggerErrorCode is imported from trigger-error-state.service.ts
// Re-export for backwards compatibility
export { TriggerErrorCode } from '../trigger-error-state/trigger-error-state.service';

/**
 * TriggerCoordinatorService
 *
 * Coordinates trigger signals from PLC to orchestrate recipe loading and camera triggering.
 *
 * Flow:
 * 1. PLC sets control.trigger HIGH with job.recipeId
 * 2. Coordinator generates unique triggerUid
 * 3. ZMQ REQ to Post-Processor to load recipe (sets active trigger state)
 * 4. On success: Redis PUBLISH sequence:trigger for Camera Orchestrator
 * 5. On error: Set error code in outbound signals (Register 2)
 */
@Injectable()
export class TriggerCoordinatorService implements OnModuleInit {
    /** Internal state tracking */
    private state: TriggerState = {
        lastTriggerValue: false,
        activeTriggerUid: null,
        lastErrorCode: TriggerErrorCode.NONE,
        lastRecipeId: null,
    };

    /** Current job data (from inbound signals) */
    private currentJobData: {
        recipeId?: string;
        traceabilityId?: string;
        batchId?: string;
    } = {};

    /** Redis channel for Camera Orchestrator */
    private readonly SEQUENCE_TRIGGER_CHANNEL = 'sequence:trigger';

    constructor(
        private readonly logger: LoggerService,
        private readonly config: ConfigService,
        private readonly adapterRegistry: AdapterRegistryService,
        private readonly redisService: RedisService,
        private readonly recipeClient: RecipeClientService,
        private readonly signalMapper: SignalMapperService,
        private readonly triggerErrorState: TriggerErrorStateService,
    ) {}

    onModuleInit() {
        // Subscribe to inbound signals from adapters
        this.adapterRegistry.onInboundSignal((signal: InboundSignalEvent) => {
            this.handleInboundSignal(signal);
        });

        this.logger.log('TriggerCoordinatorService initialized', 'TriggerCoordinator');
    }

    /**
     * Handle inbound signal from PLC
     */
    private handleInboundSignal(signal: InboundSignalEvent): void {
        const { path, value } = signal;

        // Track job data signals
        if (path === 'job.recipeId') {
            this.currentJobData.recipeId = String(value);
            this.logger.debug(
                `Recipe ID updated: ${this.currentJobData.recipeId}`,
                'TriggerCoordinator',
            );
        } else if (path === 'job.traceabilityId') {
            this.currentJobData.traceabilityId = String(value);
        } else if (path === 'job.batchId') {
            this.currentJobData.batchId = String(value);
        }

        // Handle trigger signal (edge detection)
        if (path === 'control.trigger') {
            const currentValue = Boolean(value);
            const wasLow = !this.state.lastTriggerValue;
            const isHigh = currentValue;

            // Rising edge detection (LOW → HIGH transition)
            if (wasLow && isHigh) {
                this.handleTriggerRisingEdge();
            }

            this.state.lastTriggerValue = currentValue;
        }

        // Handle reset signal (clears error code on rising edge)
        if (path === 'control.reset' && Boolean(value)) {
            if (this.triggerErrorState.getErrorCode() !== TriggerErrorCode.NONE) {
                this.logger.log('Error code cleared by reset signal', 'TriggerCoordinator');
                this.triggerErrorState.clearErrorCode();
                this.state.lastErrorCode = TriggerErrorCode.NONE;
            }
        }
    }

    /**
     * Handle trigger rising edge - start inspection cycle
     */
    private async handleTriggerRisingEdge(): Promise<void> {
        this.logger.log('Trigger rising edge detected', 'TriggerCoordinator');

        // Set system state to BUSY immediately (inspection in progress)
        this.signalMapper.setSystemBusy();

        // Clear previous error on new trigger
        this.state.lastErrorCode = TriggerErrorCode.NONE;
        this.triggerErrorState.clearErrorCode();

        // Get recipe ID (from current job data or default)
        const recipeId = this.currentJobData.recipeId || this.config.defaultRecipeId;

        if (!recipeId) {
            this.logger.error(
                'Trigger received but no recipeId provided and no default configured',
                undefined,
                'TriggerCoordinator',
            );
            this.setErrorCode(TriggerErrorCode.MISSING_RECIPE_ID);
            this.signalMapper.setSystemReady();
            return;
        }

        // Generate unique trigger UID
        const triggerUid = this.generateTriggerUid();
        this.state.activeTriggerUid = triggerUid;

        this.logger.log(
            `Starting trigger coordination: triggerUid=${triggerUid}, recipeId=${recipeId}`,
            'TriggerCoordinator',
        );

        try {
            // Step 1: Request recipe loading from Post-Processor
            const recipeResponse = await this.recipeClient.loadRecipe(recipeId, triggerUid);

            if (recipeResponse.status !== 'ok') {
                this.logger.error(
                    `Recipe load failed: ${recipeResponse.error}`,
                    undefined,
                    'TriggerCoordinator',
                );
                const errorCode = recipeResponse.error?.includes('not found')
                    ? TriggerErrorCode.RECIPE_NOT_FOUND
                    : TriggerErrorCode.POST_PROCESSOR_ERROR;
                this.setErrorCode(errorCode);
                this.signalMapper.setSystemReady();
                return;
            }

            this.logger.log(
                `Recipe loaded successfully: sequenceName=${recipeResponse.sequenceName}`,
                'TriggerCoordinator',
            );

            // Step 2: Publish trigger to Redis for Camera Orchestrator
            const triggerMessage: TriggerMessage = {
                triggerUid,
                recipeId,
                sequenceName: recipeResponse.sequenceName || recipeId,
                traceabilityId: this.currentJobData.traceabilityId,
                batchId: this.currentJobData.batchId,
                timestamp: Date.now(),
            };

            const published = await this.publishTrigger(triggerMessage);
            if (!published) {
                this.logger.error(
                    'Failed to publish trigger to Redis',
                    undefined,
                    'TriggerCoordinator',
                );
                this.setErrorCode(TriggerErrorCode.REDIS_PUBLISH_FAILED);
                this.signalMapper.setSystemReady();
                return;
            }

            // Success!
            this.state.lastRecipeId = recipeId;
            this.logger.log(
                `Trigger coordination complete: triggerUid=${triggerUid}`,
                'TriggerCoordinator',
            );
        } catch (error) {
            this.logger.error(
                `Trigger coordination failed: ${error}`,
                undefined,
                'TriggerCoordinator',
            );
            this.setErrorCode(TriggerErrorCode.POST_PROCESSOR_ERROR);
            this.signalMapper.setSystemReady();
        }
    }

    /**
     * Helper to set error code in both internal state and shared service
     */
    private setErrorCode(code: TriggerErrorCode): void {
        this.state.lastErrorCode = code;
        this.triggerErrorState.setErrorCode(code);
    }

    /**
     * Generate unique trigger UID
     */
    private generateTriggerUid(): string {
        return `${Date.now()}-${uuidv4().substring(0, 8)}`;
    }

    /**
     * Publish trigger message to Redis
     */
    private async publishTrigger(message: TriggerMessage): Promise<boolean> {
        try {
            await this.redisService.publish(this.SEQUENCE_TRIGGER_CHANNEL, JSON.stringify(message));
            this.logger.debug(
                `Published trigger to ${this.SEQUENCE_TRIGGER_CHANNEL}: ${JSON.stringify(message)}`,
                'TriggerCoordinator',
            );
            return true;
        } catch (error) {
            this.logger.error(
                `Failed to publish trigger: ${error}`,
                undefined,
                'TriggerCoordinator',
            );
            return false;
        }
    }

    /**
     * Get current trigger state
     */
    getCurrentState(): {
        activeTriggerUid: string | null;
        lastErrorCode: TriggerErrorCode;
        lastRecipeId: string | null;
    } {
        return {
            activeTriggerUid: this.state.activeTriggerUid,
            lastErrorCode: this.state.lastErrorCode,
            lastRecipeId: this.state.lastRecipeId,
        };
    }

    /**
     * Get last error code (for outbound signals)
     */
    getLastErrorCode(): TriggerErrorCode {
        return this.state.lastErrorCode;
    }
}
