/**
 * Represents a signal event in the traffic buffer
 */
export interface SignalEvent {
    /** Unix timestamp in milliseconds */
    timestamp: number;

    /** Signal name (e.g., 'control.trigger', 'system.state') */
    signal: string;

    /** Signal value at this timestamp */
    value: any;

    /** Direction of signal flow */
    direction: 'inbound' | 'outbound';

    /** Optional metadata */
    metadata?: {
        /** Whether this signal was forced (override) */
        forced?: boolean;
        /** Additional context */
        [key: string]: any;
    };
}
