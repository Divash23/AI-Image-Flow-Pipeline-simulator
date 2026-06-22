/**
 * Modbus holding register addresses (Hub writes, PLC reads)
 */
export const HOLDING_REGISTERS = {
    /** Heartbeat counter (0-255) */
    HEARTBEAT: 0,
    /** System state (0=INIT, 1=READY, 2=BUSY, 99=ERROR) */
    SYSTEM_STATE: 1,
    /** Inspection result (0=IDLE, 2=OK, 3=NOK, 4=ERROR) */
    RESULT_STATE: 2,
    /** Processing time in milliseconds (low word) */
    PROCESSING_TIME_LOW: 3,
    /** Processing time in milliseconds (high word) */
    PROCESSING_TIME_HIGH: 4,
    /** Image/capture count */
    IMAGE_COUNT: 5,
    /** Defect count */
    DEFECT_COUNT: 6,
    /** Capture complete flag */
    CAPTURE_COMPLETE: 7,
    /** Component ID - Reserved, outputs 0 (structure TBD) */
    COMPONENT_ID: 8,
    /**
     * Trigger/Recipe error code
     * Values: 0=NONE, 1=RECIPE_NOT_FOUND, 2=POST_PROCESSOR_TIMEOUT,
     *         3=POST_PROCESSOR_ERROR, 4=MISSING_RECIPE_ID, 5=REDIS_PUBLISH_FAILED
     */
    ERROR_CODE: 9,
} as const;

/**
 * Modbus input register addresses (PLC writes, Hub reads)
 */
export const INPUT_REGISTERS = {
    /** Trigger signal */
    TRIGGER: 0,
    /** Reset/acknowledge signal */
    RESET: 1,
    /** Recipe ID (numeric, cast to string internally) */
    RECIPE_ID: 2,
} as const;

/**
 * Default register values
 */
export const DEFAULT_REGISTER_VALUES = {
    [HOLDING_REGISTERS.HEARTBEAT]: 0,
    [HOLDING_REGISTERS.SYSTEM_STATE]: 0, // INITIALIZING
    [HOLDING_REGISTERS.RESULT_STATE]: 0, // IDLE
    [HOLDING_REGISTERS.PROCESSING_TIME_LOW]: 0,
    [HOLDING_REGISTERS.PROCESSING_TIME_HIGH]: 0,
    [HOLDING_REGISTERS.IMAGE_COUNT]: 0,
    [HOLDING_REGISTERS.DEFECT_COUNT]: 0,
    [HOLDING_REGISTERS.CAPTURE_COMPLETE]: 0,
    [HOLDING_REGISTERS.COMPONENT_ID]: 0, // Reserved - structure TBD
    [HOLDING_REGISTERS.ERROR_CODE]: 0, // 0 = no error
} as const;
