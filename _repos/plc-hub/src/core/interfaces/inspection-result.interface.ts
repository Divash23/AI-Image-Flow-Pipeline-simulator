import { ResultState } from '../enums/result-state.enum';
import { Feature } from '../types/feature.type';

/**
 * Inspection result received from backend via ZeroMQ
 */
export interface InspectionResult {
    /** Unique component identifier */
    componentId: string;

    /** Capture/image identifier */
    captureId: string;

    /** Inspection result */
    result: ResultState;

    /** Detected features/defects */
    features: Feature[];

    /** Processing time in milliseconds */
    processingTimeMs: number;

    /** Whether image capture is complete */
    captureComplete: boolean;

    /** Timestamp of the result */
    timestamp: number;
}

/**
 * Label data structure from result-router
 * Maps to result-router's actual LabelInterface format
 */
export interface LabelData {
    /** Visual ID (used as key) */
    vid: string;
    /** Defect class name (e.g., 'Scratch', 'Dent') */
    name?: string;
    /**
     * Polygon coordinates in pixels
     * Format: [type, x1, y1, x2, y2, ..., xn, yn]
     * First element is polygon type, followed by x,y coordinate pairs
     */
    xy: number[];
    /** Attribute values - av['1'] contains the defect class ID */
    av: {
        '1': string; // defect label id (parse as number)
    };
    /** AI confidence score (0-1) */
    confidence?: number;
    /** Grid flag */
    is_grid?: boolean;
    /** Additional flags */
    flg?: number;
}

/**
 * Labels collection from result-router
 */
export interface LabelsData {
    [key: string]: LabelData;
}

/**
 * Raw ZeroMQ message metadata format
 * As received from ResultRouter
 */
export interface ZmqResultMetadata {
    filename: string;
    componentId: string;
    captureId: string;
    /** NOTE: Only OK | NOK in v1. ERROR state not supported by result-router. */
    inspection_result: 'OK' | 'NOK';
    inspectionJson?: {
        version?: number;
        labels?: LabelsData;
    };
    timestamp: number;
    confidence: number;
    confidenceThreshold: number;
    height: number;
    width: number;
    image_type: string;
    channels: 1 | 2 | 3 | 4;
    originalWidth?: number;
    originalHeight?: number;
}
