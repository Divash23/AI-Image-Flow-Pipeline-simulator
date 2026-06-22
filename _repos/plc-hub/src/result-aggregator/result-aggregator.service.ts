import { Injectable, OnModuleInit } from '@nestjs/common';
import { Subject } from 'rxjs';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';
import { InspectionResult } from '../core/interfaces/inspection-result.interface';
import { ResultState } from '../core/enums/result-state.enum';
import { Feature } from '../core/types/feature.type';

/**
 * Tracks aggregation state for a single component
 */
interface ComponentAggregation {
    componentId: string;
    receivedCount: number;
    expectedCount: number;
    results: ResultState[];
    features: Feature[];
    /** Timestamp from first capture metadata (image creation time) */
    firstTimestamp: number;
    /** When the last result arrived at plc-hub (Date.now()) */
    lastArrivalTime: number;
    /** Whether aggregation is complete (to track extra images) */
    isComplete: boolean;
}

/**
 * Aggregated result emitted when all captures are received
 */
export interface AggregatedResult {
    componentId: string;
    overallState: ResultState;
    features: Feature[];
    totalProcessingTimeMs: number;
    captureCount: number;
    /** Active warnings (e.g., 'AGGREGATION_TIMEOUT') */
    warnings: string[];
}

/**
 * Service to aggregate multiple capture results per component into final Overall_State
 */
@Injectable()
export class ResultAggregatorService implements OnModuleInit {
    /** Observable stream of aggregated results */
    readonly aggregatedResults$ = new Subject<AggregatedResult>();

    /** Active component aggregations */
    private aggregations: Map<string, ComponentAggregation> = new Map();

    /** Cleanup interval reference */
    private cleanupInterval: NodeJS.Timeout | null = null;

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
    ) {}

    onModuleInit() {
        // Start cleanup timer for stale aggregations
        this.cleanupInterval = setInterval(() => this.cleanupStaleAggregations(), 10000);
    }

    /**
     * Add a capture result to the aggregation
     * @returns true if this was the final result (aggregation complete)
     */
    addResult(result: InspectionResult): boolean {
        const expectedCount = this.config.aggregation.expectedCaptureCount;

        let aggregation = this.aggregations.get(result.componentId);

        // Check if we already completed this component and are receiving extra images
        if (aggregation?.isComplete) {
            this.logger.warn(
                `Received extra image for completed component ${result.componentId} ` +
                    `(capture ${result.captureId}), skipping`,
                'ResultAggregator',
            );
            return false;
        }

        if (!aggregation) {
            // Start new aggregation for this component
            aggregation = {
                componentId: result.componentId,
                receivedCount: 0,
                expectedCount,
                results: [],
                features: [],
                firstTimestamp: result.timestamp,
                lastArrivalTime: Date.now(),
                isComplete: false,
            };
            this.aggregations.set(result.componentId, aggregation);
            this.logger.debug(
                `Started aggregation for component ${result.componentId}, expecting ${expectedCount} results`,
                'ResultAggregator',
            );
        }

        // Add this result
        aggregation.receivedCount++;
        aggregation.results.push(result.result);
        aggregation.features.push(...result.features);
        aggregation.lastArrivalTime = Date.now();

        this.logger.debug(
            `Component ${result.componentId}: ${aggregation.receivedCount}/${expectedCount} results`,
            'ResultAggregator',
        );

        // Check if aggregation is complete
        if (aggregation.receivedCount >= aggregation.expectedCount) {
            aggregation.isComplete = true;
            this.emitAggregatedResult(aggregation);
            // Keep the aggregation briefly to detect extra images, cleanup will remove it
            return true;
        }

        return false;
    }

    /**
     * Calculate and emit the aggregated result
     * Aggregation logic:
     * - Any ERROR → ERROR (not applicable in v1, only OK/NOK)
     * - Any NOK → NOK
     * - All OK → OK
     *
     * @param aggregation The component aggregation data
     * @param warnings Optional warnings to include (e.g., 'AGGREGATION_TIMEOUT')
     */
    private emitAggregatedResult(aggregation: ComponentAggregation, warnings: string[] = []): void {
        const overallState = this.calculateOverallState(aggregation.results);
        // Processing time: from first capture creation to last result arrival
        const processingTime = aggregation.lastArrivalTime - aggregation.firstTimestamp;

        const result: AggregatedResult = {
            componentId: aggregation.componentId,
            overallState,
            features: aggregation.features,
            totalProcessingTimeMs: processingTime,
            captureCount: aggregation.receivedCount,
            warnings,
        };

        this.logger.log(
            `Aggregation complete for ${aggregation.componentId}: ${ResultState[overallState]} ` +
                `(${aggregation.receivedCount} captures, ${result.features.length} features)` +
                (warnings.length > 0 ? ` [warnings: ${warnings.join(', ')}]` : ''),
            'ResultAggregator',
        );

        this.aggregatedResults$.next(result);
    }

    /**
     * Calculate overall state from individual results
     */
    private calculateOverallState(results: ResultState[]): ResultState {
        // Any NOK means overall NOK
        if (results.includes(ResultState.NOK)) {
            return ResultState.NOK;
        }
        // All OK means overall OK
        if (results.every(r => r === ResultState.OK)) {
            return ResultState.OK;
        }
        // Fallback (shouldn't happen in v1)
        return ResultState.NOK;
    }

    /**
     * Clean up stale aggregations that have timed out
     */
    private cleanupStaleAggregations(): void {
        const now = Date.now();
        const timeoutMs = this.config.aggregation.timeoutMs;

        for (const [componentId, aggregation] of this.aggregations) {
            if (now - aggregation.lastArrivalTime > timeoutMs) {
                if (aggregation.isComplete) {
                    // Completed aggregation, just clean up
                    this.aggregations.delete(componentId);
                } else {
                    // Incomplete aggregation timed out
                    this.logger.warn(
                        `Aggregation timeout for ${componentId}: received ${aggregation.receivedCount}/${aggregation.expectedCount}`,
                        'ResultAggregator',
                    );
                    // Emit partial result as NOK with AGGREGATION_TIMEOUT warning
                    this.emitAggregatedResult(aggregation, ['AGGREGATION_TIMEOUT']);
                    this.aggregations.delete(componentId);
                }
            }
        }
    }

    /**
     * Get current aggregation status (for debugging)
     */
    getStatus(): { activeAggregations: number; componentIds: string[] } {
        return {
            activeAggregations: this.aggregations.size,
            componentIds: Array.from(this.aggregations.keys()),
        };
    }

    /**
     * Force complete an aggregation (for testing/reset)
     */
    forceComplete(componentId: string): void {
        const aggregation = this.aggregations.get(componentId);
        if (aggregation) {
            this.emitAggregatedResult(aggregation, ['FORCE_COMPLETE']);
            this.aggregations.delete(componentId);
        }
    }
}
