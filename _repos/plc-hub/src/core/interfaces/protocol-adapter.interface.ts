import { OutboundSignals } from '../types/outbound-signals.type';

/**
 * Supported protocol types
 */
export type ProtocolType = 'modbus' | 'opcua' | 'mqtt' | 'ansl' | 'http';

/**
 * Configuration options passed to adapter during initialization
 */
export interface ProtocolAdapterConfig {
    /** Whether this adapter is enabled */
    enabled: boolean;
    /** Human-readable adapter name */
    name: string;
    /** Protocol type identifier */
    type: ProtocolType;
    /** Protocol-specific configuration */
    options: Record<string, unknown>;
}

/**
 * Adapter performance metrics
 */
export interface AdapterMetrics {
    /** Total messages sent */
    messagesSent: number;
    /** Total messages received */
    messagesReceived: number;
    /** Total errors encountered */
    errorCount: number;
    /** Average write latency in ms */
    avgWriteLatencyMs: number;
}

/**
 * Adapter health status
 */
export interface AdapterStatus {
    /** Adapter name */
    name: string;
    /** Protocol type */
    type: ProtocolType;
    /** Connection state */
    connected: boolean;
    /** Last successful communication timestamp */
    lastCommunication: Date | null;
    /** Current errors */
    errors: string[];
    /** Performance metrics */
    metrics: AdapterMetrics;
}

/**
 * Inbound signal event from PLC/external system
 */
export interface InboundSignalEvent {
    /** Signal path (e.g., 'control.trigger') */
    path: string;
    /** Signal value */
    value: unknown;
    /** Timestamp when signal was received */
    timestamp: Date;
}

/**
 * Callback type for inbound signals
 */
export type InboundSignalCallback = (signal: InboundSignalEvent) => void;

/**
 * Abstract protocol adapter interface
 * All protocol implementations must implement this interface
 *
 * This interface is designed to be protocol-agnostic, allowing future
 * implementations for OPC-UA, MQTT, ANSL, etc.
 */
export interface IProtocolAdapter {
    /** Unique adapter name */
    readonly name: string;

    /** Protocol type */
    readonly type: ProtocolType;

    /** Current connection state */
    readonly isConnected: boolean;

    /**
     * Initialize the adapter with configuration
     * Called once during module initialization
     */
    initialize(config: ProtocolAdapterConfig): Promise<void>;

    /**
     * Establish connection to the target (PLC/Gateway)
     * @returns true if connection successful
     */
    connect(): Promise<boolean>;

    /**
     * Gracefully disconnect from target
     */
    disconnect(): Promise<void>;

    /**
     * Write outbound signals to the target
     * Called when new inspection results arrive
     */
    writeOutboundSignals(signals: OutboundSignals): Promise<boolean>;

    /**
     * Register callback for inbound signals
     * Adapter calls this when it receives data from PLC
     */
    onInboundSignal(callback: InboundSignalCallback): void;

    /**
     * Get current adapter status
     */
    getStatus(): AdapterStatus;
}
