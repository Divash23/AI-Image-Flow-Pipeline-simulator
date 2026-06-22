import { SystemState } from '../enums/system-state.enum';
import { ResultState } from '../enums/result-state.enum';
import { Feature } from './feature.type';

/**
 * Complete outbound signal structure
 * Based on PLC-hub-task.md "Outbound Signals (Hub to PLC/UI)"
 */
export interface OutboundSignals {
    /** System status signals */
    system: SystemSignals;

    /** Inspection status signals */
    inspection: InspectionSignals;

    /** Result signals */
    result: ResultSignals;
}

/**
 * System status signals
 */
export interface SystemSignals {
    /**
     * System.State
     * Current system state
     * Values: INITIALIZING | READY | BUSY | ERROR
     */
    state: SystemState;

    /**
     * System.Heartbeat
     * Rolling counter for watchdog monitoring
     * Range: 0-255, increments every 500ms
     */
    heartbeat: number;

    /**
     * System.Warnings
     * Array of active warning codes
     * Examples: 'DISK_SPACE_LOW', 'CAMERA_DISCONNECTED', 'AGGREGATION_TIMEOUT'
     * NOTE: Empty array for initial implementation
     */
    warnings: string[];

    /**
     * System.ErrorCode
     * Trigger/Recipe error code from TriggerCoordinator
     * Values: 0=NONE, 1=RECIPE_NOT_FOUND, 2=POST_PROCESSOR_TIMEOUT,
     *         3=POST_PROCESSOR_ERROR, 4=MISSING_RECIPE_ID, 5=REDIS_PUBLISH_FAILED
     */
    errorCode: number;
}

/**
 * Inspection status signals
 */
export interface InspectionSignals {
    /**
     * Inspection.Capture_Complete
     * Indicates all images for current inspection are captured
     * Time-critical signal for part movement
     *
     * NOTE: This value is derived from the final inspection result.
     * When an InspectionResult arrives, captureComplete is set to true.
     * There is no separate early "capture complete" message from the backend.
     */
    captureComplete: boolean;
}

/**
 * Result signals
 */
export interface ResultSignals {
    /**
     * Result.Component_Id
     * Identifier for the component that was inspected.
     * Available in OPC UA adapter; Modbus uses reserved register (structure TBD).
     */
    componentId: string;

    /**
     * Result.Overall_State
     * Final inspection verdict
     * Values: IDLE (0) | OK (2) | NOK (3) | ERROR (4)
     */
    overallState: ResultState;

    /**
     * Result.Total_Processing_Time
     * Total time from first capture to final aggregated result in milliseconds.
     * Measured as: lastCaptureTimestamp - firstCaptureTimestamp
     * This reflects the full inspection cycle duration for multi-capture inspections.
     */
    totalProcessingTime: number;

    /**
     * Result.Image_Count
     * Number of images/captures processed in this inspection cycle.
     * Maps from AggregatedResult.captureCount.
     */
    imageCount: number;

    /**
     * Result.Defect_Count
     * Number of defects found across all images.
     * Equivalent to features.length, provided explicitly for convenience.
     */
    defectCount: number;

    /**
     * Result.Features
     * Array of detected defects/features with full traceability.
     * Each feature includes componentId/captureId to identify source image.
     * Empty array = OK, non-empty = NOK
     */
    features: Feature[];
}

/**
 * Factory function to create default outbound signals
 */
export function createDefaultOutboundSignals(): OutboundSignals {
    return {
        system: {
            state: SystemState.INITIALIZING,
            heartbeat: 0,
            warnings: [],
            errorCode: 0,
        },
        inspection: {
            captureComplete: false,
        },
        result: {
            componentId: '',
            overallState: ResultState.IDLE,
            totalProcessingTime: 0,
            imageCount: 0,
            defectCount: 0,
            features: [],
        },
    };
}
