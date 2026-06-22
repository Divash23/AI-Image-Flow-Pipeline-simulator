/**
 * OPC UA Node IDs for PLCHub address space
 * Using string identifiers (ns=1;s=...) for readability
 */

export const OPCUA_NAMESPACE_URI = 'urn:PLCHub:OpcUa';
export const OPCUA_NAMESPACE_INDEX = 1;

/**
 * Folder Node IDs (browse names)
 */
export const FOLDER_BROWSE_NAMES = {
    ROOT: 'PLCHub',
    SYSTEM: 'System',
    INSPECTION: 'Inspection',
    RESULT: 'Result',
    CONTROL: 'Control',
    JOB: 'Job',
} as const;

/**
 * Outbound Variable Node IDs (Hub writes, PLC reads)
 * Format: PLCHub.{Folder}.{Variable}
 */
export const OUTBOUND_NODE_IDS = {
    // System signals
    SYSTEM_STATE: 'PLCHub.System.State',
    SYSTEM_HEARTBEAT: 'PLCHub.System.Heartbeat',
    SYSTEM_WARNINGS: 'PLCHub.System.Warnings',

    // Inspection signals
    CAPTURE_COMPLETE: 'PLCHub.Inspection.CaptureComplete',

    // Result signals
    RESULT_COMPONENT_ID: 'PLCHub.Result.ComponentId',
    RESULT_STATE: 'PLCHub.Result.OverallState',
    RESULT_PROCESSING_TIME: 'PLCHub.Result.TotalProcessingTime',
    RESULT_IMAGE_COUNT: 'PLCHub.Result.ImageCount',
    RESULT_DEFECT_COUNT: 'PLCHub.Result.DefectCount',
    RESULT_FEATURES_JSON: 'PLCHub.Result.FeaturesJson',
} as const;

/**
 * Inbound Variable Node IDs (PLC writes, Hub reads)
 */
export const INBOUND_NODE_IDS = {
    CONTROL_TRIGGER: 'PLCHub.Control.Trigger',
    CONTROL_RESET: 'PLCHub.Control.Reset',
    JOB_RECIPE_ID: 'PLCHub.Job.RecipeId',
} as const;

/**
 * Default values for initialization
 */
export const DEFAULT_NODE_VALUES: Record<string, unknown> = {
    [OUTBOUND_NODE_IDS.SYSTEM_STATE]: 0, // INITIALIZING
    [OUTBOUND_NODE_IDS.SYSTEM_HEARTBEAT]: 0,
    [OUTBOUND_NODE_IDS.SYSTEM_WARNINGS]: '[]',
    [OUTBOUND_NODE_IDS.CAPTURE_COMPLETE]: false,
    [OUTBOUND_NODE_IDS.RESULT_COMPONENT_ID]: '',
    [OUTBOUND_NODE_IDS.RESULT_STATE]: 0, // IDLE
    [OUTBOUND_NODE_IDS.RESULT_PROCESSING_TIME]: 0,
    [OUTBOUND_NODE_IDS.RESULT_IMAGE_COUNT]: 0,
    [OUTBOUND_NODE_IDS.RESULT_DEFECT_COUNT]: 0,
    [OUTBOUND_NODE_IDS.RESULT_FEATURES_JSON]: '[]',
    [INBOUND_NODE_IDS.CONTROL_TRIGGER]: false,
    [INBOUND_NODE_IDS.CONTROL_RESET]: false,
    [INBOUND_NODE_IDS.JOB_RECIPE_ID]: '',
};
