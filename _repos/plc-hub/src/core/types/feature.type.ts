/**
 * Detected defect/feature structure
 * Maps AI Core polygon coordinates to Result.Features list
 * Includes traceability fields to identify source image
 */
export interface Feature {
    /**
     * Component_ID
     * Unique identifier for the inspected component.
     * Together with captureId, uniquely identifies the source image.
     */
    componentId: string;

    /**
     * Capture_ID
     * Unique identifier for the capture/image within the component.
     * Together with componentId, uniquely identifies the source image.
     */
    captureId: string;

    /**
     * Class_ID
     * Defect type identifier
     * Example: 1 = Scratch, 2 = Dent, 3 = Crack
     */
    classId: number;

    /**
     * Class name (human-readable)
     * Example: 'Scratch', 'Dent', 'Crack'
     */
    className: string;

    /**
     * Confidence
     * AI certainty score
     * Range: 0.0 - 1.0
     * NOTE: Available via HTTP /debug/signals only, not written to Modbus
     */
    confidence: number;

    /**
     * Location
     * Raw polygon coordinates from AI inference (pixel coordinates)
     * Format: [type, x1, y1, x2, y2, ..., xn, yn]
     * First element is polygon type, followed by x,y coordinate pairs
     * Stored as-is from result-router without transformation
     */
    location: number[];

    /**
     * Camera_Source
     * ID of camera that detected this defect
     * NOTE: Nullable for initial implementation
     */
    cameraSource: number | string | null;
}
