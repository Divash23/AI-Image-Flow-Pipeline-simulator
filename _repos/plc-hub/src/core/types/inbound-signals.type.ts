/**
 * Inbound signal structure
 * Signals received from external systems (PLC, etc.)
 *
 * NOTE: v1 only logs these signals. Future versions may forward to backend.
 * Structure is generic to support various deployment configurations.
 */
export interface InboundSignals {
    /** Control signals (trigger, reset, etc.) */
    control: ControlSignals;

    /** Job-related data (optional, deployment-specific) */
    job?: JobSignals;

    /** Custom parameters (deployment-specific) */
    custom?: Record<string, unknown>;
}

/**
 * Control signals from external system
 * These are the minimum required control signals.
 */
export interface ControlSignals {
    /** Standard start/trigger signal (edge-triggered) */
    trigger: boolean;

    /** Acknowledge/reset signal */
    reset: boolean;
}

/**
 * Job data signals (optional)
 * Enable/configure via standard_signals.json
 */
export interface JobSignals {
    /**
     * Recipe selection ID (required for trigger)
     * Modbus: Numeric register value cast to string (e.g., 42 → "42")
     * OPC-UA: Can be string directly (e.g., "maxion-black-v1")
     */
    recipeId?: string;

    /** Traceability ID (barcode, serial, etc.) */
    traceabilityId?: string;

    /** Batch identifier */
    batchId?: string;
}

/**
 * Factory function to create default inbound signals
 */
export function createDefaultInboundSignals(): InboundSignals {
    return {
        control: {
            trigger: false,
            reset: false,
        },
    };
}
