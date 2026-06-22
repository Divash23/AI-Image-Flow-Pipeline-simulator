import * as Joi from 'joi';

/**
 * Joi validation schema for environment configuration
 */
export const configValidationSchema = Joi.object({
    // Server
    NODE_ENV: Joi.string().valid('development', 'staging', 'production').default('development'),
    HUB_HTTP_PORT: Joi.number().default(5010),
    HUB_LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'debug', 'verbose').default('info'),

    // ZeroMQ
    HUB_ZMQ_ADDRESS: Joi.string().default('tcp://*:5560'),
    HUB_ZMQ_RECONNECT_INTERVAL_MS: Joi.number().default(5000),
    // ZeroMQ Diagnostics (PLC Diagnostics UI)
    PLC_HUB_ZMQ_COMMAND_ADDRESS: Joi.string().default('tcp://*:5556'),
    PLC_HUB_ZMQ_STATE_ADDRESS: Joi.string().default('tcp://*:5557'),
    PLC_HUB_PUBLISH_INTERVAL: Joi.number().default(100),

    // Heartbeat
    HUB_HEARTBEAT_INTERVAL_MS: Joi.number().default(500),

    // Result Aggregation
    HUB_AGGREGATION_EXPECTED_COUNT: Joi.number().min(1).default(1),
    HUB_AGGREGATION_TIMEOUT_MS: Joi.number().default(60000),

    // Signal Configuration Paths
    HUB_SIGNALS_CONFIG_PATH: Joi.string().default('/app/config/standard_signals.json'),
    HUB_MODBUS_REGISTER_MAP_PATH: Joi.string().default('/app/config/modbus_register_map.json'),

    // Modbus Adapter
    HUB_ADAPTER_MODBUS_ENABLED: Joi.boolean().default(true),
    MODBUS_PORT: Joi.number().default(502),
    MODBUS_POLLING_INTERVAL_MS: Joi.number().default(100),

    // OPC-UA Adapter
    HUB_ADAPTER_OPCUA_ENABLED: Joi.boolean().default(false),
    HUB_OPCUA_PORT: Joi.number().default(4840),

    // HTTP Adapter
    HUB_ADAPTER_HTTP_ENABLED: Joi.boolean().default(false),
    HUB_HTTP_ADAPTER_BASE_PATH: Joi.string().default('/api/http'),

    // Redis
    HUB_REDIS_HOST: Joi.string().default('redis'),
    HUB_REDIS_PORT: Joi.number().default(6379),
    HUB_REDIS_PASSWORD: Joi.string().optional().allow(''),

    // Post-Processor (Recipe Requests)
    HUB_PP_RECIPE_ENDPOINT: Joi.string().default('tcp://post-processor:5560'),
    HUB_PP_RECIPE_TIMEOUT_MS: Joi.number().default(5000),
});
