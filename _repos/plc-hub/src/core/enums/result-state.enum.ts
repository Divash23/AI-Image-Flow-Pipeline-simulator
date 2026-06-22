/**
 * Inspection result state values
 * Used in Result.Overall_State signal
 *
 * NOTE: Value 1 is reserved (not used in v1)
 * NOTE: ERROR state is defined but not actively set in v1 (only OK/NOK from result-router)
 */
export enum ResultState {
    /** No inspection active / Ready for new */
    IDLE = 0,
    /** Inspection passed - no defects */
    OK = 2,
    /** Inspection failed - defects found */
    NOK = 3,
    /** Technical error during inspection */
    ERROR = 4,
}
