import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import {
    ZmqConfig,
    HeartbeatConfig,
    AggregationConfig,
    AdaptersConfig,
    RedisConfig,
    PostProcessorConfig,
} from './interfaces/config.interface';

/**
 * Typed configuration service for PLC Hub
 * Provides strongly-typed access to environment configuration
 */
@Injectable()
export class ConfigService {
    constructor(private nestConfig: NestConfigService) {}

    // ============================================
    // Server Configuration
    // ============================================

    get httpPort(): number {
        return this.nestConfig.get<number>('HUB_HTTP_PORT', 5010);
    }

    get nodeEnv(): string {
        return this.nestConfig.get<string>('NODE_ENV', 'development');
    }

    get logLevel(): string {
        return this.nestConfig.get<string>('HUB_LOG_LEVEL', 'debug');
    }

    get isDevelopment(): boolean {
        return this.nodeEnv === 'development';
    }

    get isProduction(): boolean {
        return this.nodeEnv === 'production';
    }

    // ============================================
    // ZeroMQ Configuration
    // ============================================

    get zmq(): ZmqConfig {
        return {
            address: this.nestConfig.get<string>('HUB_ZMQ_ADDRESS', 'tcp://*:5560'),
            reconnectIntervalMs: this.nestConfig.get<number>('HUB_ZMQ_RECONNECT_INTERVAL_MS', 5000),
            commandAddress: this.nestConfig.get<string>(
                'PLC_HUB_ZMQ_COMMAND_ADDRESS',
                'tcp://*:5556',
            ),
            stateAddress: this.nestConfig.get<string>('PLC_HUB_ZMQ_STATE_ADDRESS', 'tcp://*:5557'),
            publishIntervalMs: this.nestConfig.get<number>('PLC_HUB_PUBLISH_INTERVAL', 100),
        };
    }

    // ============================================
    // Heartbeat Configuration
    // ============================================

    get heartbeat(): HeartbeatConfig {
        return {
            intervalMs: this.nestConfig.get<number>('HUB_HEARTBEAT_INTERVAL_MS', 500),
        };
    }

    // ============================================
    // Result Aggregation Configuration
    // ============================================

    get aggregation(): AggregationConfig {
        return {
            expectedCaptureCount: this.nestConfig.get<number>('HUB_AGGREGATION_EXPECTED_COUNT', 1),
            timeoutMs: this.nestConfig.get<number>('HUB_AGGREGATION_TIMEOUT_MS', 60000),
        };
    }

    // ============================================
    // Signal Configuration Paths
    // ============================================

    get signalsConfigPath(): string {
        return this.nestConfig.get<string>(
            'HUB_SIGNALS_CONFIG_PATH',
            '/app/config/standard_signals.json',
        );
    }

    get modbusRegisterMapPath(): string {
        return this.nestConfig.get<string>(
            'HUB_MODBUS_REGISTER_MAP_PATH',
            '/app/config/modbus_register_map.json',
        );
    }

    // ============================================
    // Adapters Configuration
    // ============================================

    get adapters(): AdaptersConfig {
        return {
            modbus: {
                enabled: this.nestConfig.get<boolean>('HUB_ADAPTER_MODBUS_ENABLED', true),
                port: this.nestConfig.get<number>('MODBUS_PORT', 502),
                pollingIntervalMs: this.nestConfig.get<number>('MODBUS_POLLING_INTERVAL_MS', 100),
            },
            opcua: {
                enabled: this.nestConfig.get<boolean>('HUB_ADAPTER_OPCUA_ENABLED', false),
                port: this.nestConfig.get<number>('HUB_OPCUA_PORT', 4840),
            },
            http: {
                enabled: this.nestConfig.get<boolean>('HUB_ADAPTER_HTTP_ENABLED', false),
                basePath: this.nestConfig.get<string>('HUB_HTTP_ADAPTER_BASE_PATH', '/api/http'),
            },
        };
    }

    // ============================================
    // Redis Configuration
    // ============================================

    get redis(): RedisConfig {
        return {
            host: this.nestConfig.get<string>('HUB_REDIS_HOST', 'redis'),
            port: this.nestConfig.get<number>('HUB_REDIS_PORT', 6379),
            password: this.nestConfig.get<string>('HUB_REDIS_PASSWORD', ''),
        };
    }

    // ============================================
    // Post-Processor Configuration (Recipe Requests)
    // ============================================

    get postProcessor(): PostProcessorConfig {
        return {
            recipeEndpoint: this.nestConfig.get<string>(
                'HUB_PP_RECIPE_ENDPOINT',
                'tcp://post-processor:5560',
            ),
            timeoutMs: this.nestConfig.get<number>('HUB_PP_RECIPE_TIMEOUT_MS', 5000),
        };
    }

    // ============================================
    // Recipe / Trigger Configuration
    // ============================================

    /**
     * Default recipe ID to use when PLC does not provide one
     * Used for testing, automation, or single-recipe deployments
     * If empty, trigger will fail when no recipeId is provided
     */
    get defaultRecipeId(): string | undefined {
        const value = this.nestConfig.get<string>('HUB_DEFAULT_RECIPE_ID', '');
        return value || undefined;
    }
}
