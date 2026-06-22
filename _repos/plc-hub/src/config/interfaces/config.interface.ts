/**
 * ZeroMQ configuration
 */
export interface ZmqConfig {
    /** Address where Hub binds PULL socket (e.g., tcp://*:5560) */
    address: string;
    /** Reconnect interval in milliseconds */
    reconnectIntervalMs: number;
    /** REP socket address for force commands (diagnostics) */
    commandAddress: string;
    /** PUB socket address for signal state updates (diagnostics) */
    stateAddress: string;
    /** Signal state publish interval in milliseconds */
    publishIntervalMs: number;
}

/**
 * Heartbeat configuration
 */
export interface HeartbeatConfig {
    /** Heartbeat interval in milliseconds */
    intervalMs: number;
}

/**
 * Result aggregation configuration
 */
export interface AggregationConfig {
    /** Expected number of capture results per component */
    expectedCaptureCount: number;
    /** Timeout for incomplete aggregations in milliseconds */
    timeoutMs: number;
}

/**
 * Modbus adapter configuration
 */
export interface ModbusAdapterConfig {
    /** Whether Modbus adapter is enabled */
    enabled: boolean;
    /** Modbus TCP server port */
    port: number;
    /** Polling interval for input registers in milliseconds */
    pollingIntervalMs: number;
}

/**
 * OPC-UA adapter configuration
 */
export interface OpcuaAdapterConfig {
    /** Whether OPC-UA adapter is enabled */
    enabled: boolean;
    /** OPC-UA server port */
    port: number;
}

/**
 * HTTP adapter configuration
 */
export interface HttpAdapterConfig {
    /** Whether HTTP adapter is enabled */
    enabled: boolean;
    /** Base path for HTTP adapter endpoints (default: '/api/http') */
    basePath?: string;
}

/**
 * All adapters configuration
 */
export interface AdaptersConfig {
    modbus: ModbusAdapterConfig;
    opcua: OpcuaAdapterConfig;
    http: HttpAdapterConfig;
}

/**
 * Redis configuration
 */
export interface RedisConfig {
    /** Redis server host */
    host: string;
    /** Redis server port */
    port: number;
    /** Redis password (optional) */
    password?: string;
}

/**
 * Post-Processor ZMQ configuration for recipe requests
 */
export interface PostProcessorConfig {
    /** ZMQ endpoint for recipe requests (e.g., tcp://post-processor:5560) */
    recipeEndpoint: string;
    /** Request timeout in milliseconds */
    timeoutMs: number;
}
