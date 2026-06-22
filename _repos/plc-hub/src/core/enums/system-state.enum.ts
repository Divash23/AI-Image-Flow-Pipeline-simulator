/**
 * System state values
 * Used in System.State signal
 */
export enum SystemState {
    /** System is starting up */
    INITIALIZING = 'INITIALIZING',
    /** System is ready for new inspection */
    READY = 'READY',
    /** Inspection in progress */
    BUSY = 'BUSY',
    /** System error occurred */
    ERROR = 'ERROR',
}

/**
 * Numeric values for Modbus registers
 */
export const SystemStateNumeric: Record<SystemState, number> = {
    [SystemState.INITIALIZING]: 0,
    [SystemState.READY]: 1,
    [SystemState.BUSY]: 2,
    [SystemState.ERROR]: 99,
};
