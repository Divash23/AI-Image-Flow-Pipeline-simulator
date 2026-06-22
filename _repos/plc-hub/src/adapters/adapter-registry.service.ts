import { Injectable, OnModuleInit, OnModuleDestroy, OnApplicationBootstrap } from '@nestjs/common';
import { LoggerService } from '../logger/logger.service';
import { ConfigService } from '../config/config.service';
import { SignalMapperService } from '../signal-mapper/signal-mapper.service';
import { ModbusAdapterService } from './modbus/modbus-adapter.service';
import { OpcuaAdapterService } from './opcua/opcua-adapter.service';
import { HttpAdapterService } from './http/http-adapter.service';
import {
    IProtocolAdapter,
    AdapterStatus,
    InboundSignalCallback,
    InboundSignalEvent,
} from '../core/interfaces/protocol-adapter.interface';
import { OutboundSignals } from '../core/types/outbound-signals.type';

/** Adapter connection state for health tracking */
export interface AdapterHealthState {
    name: string;
    enabled: boolean;
    connected: boolean;
    registered: boolean;
    lastError: string | null;
    retryCount: number;
    lastRetryAt: Date | null;
    nextRetryAt: Date | null;
}

/** Default retry configuration */
const DEFAULT_RETRY_CONFIG = {
    initialIntervalMs: 5000, // 5 seconds
    maxIntervalMs: 60000, // 1 minute max
    backoffMultiplier: 2,
    healthCheckIntervalMs: 10000, // Check health every 10 seconds
};

/**
 * Service to manage protocol adapters and broadcast signals
 * Note: Only one adapter can be active at a time
 *
 * Features:
 * - Automatic retry with exponential backoff on connection failure
 * - Health monitoring for registered adapters
 * - Auto-recovery when devices come back online
 */
@Injectable()
export class AdapterRegistryService
    implements OnModuleInit, OnModuleDestroy, OnApplicationBootstrap
{
    private adapters: Map<string, IProtocolAdapter> = new Map();
    private inboundCallbacks: InboundSignalCallback[] = [];

    /** Health state for each adapter type */
    private healthStates: Map<string, AdapterHealthState> = new Map();

    /** Health check interval reference */
    private healthCheckInterval: NodeJS.Timeout | null = null;

    /** Track which adapters need retry */
    private pendingRetries: Map<string, NodeJS.Timeout> = new Map();

    constructor(
        private config: ConfigService,
        private signalMapper: SignalMapperService,
        private logger: LoggerService,
        private modbusAdapter: ModbusAdapterService,
        private opcuaAdapter: OpcuaAdapterService,
        private httpAdapter: HttpAdapterService,
        // Future adapters will be injected here:
        // private mqttAdapter: MqttAdapterService,
    ) {}

    onModuleInit() {
        // Subscribe to outbound signals from signal mapper
        this.signalMapper.outboundSignals$.subscribe(signals => {
            this.broadcastOutboundSignals(signals);
        });
    }

    /**
     * Called after all modules are initialized and all onModuleInit hooks have completed.
     * This ensures adapters have had a chance to connect before registration.
     */
    onApplicationBootstrap() {
        this.initializeAdapterHealth();
        this.registerEnabledAdapters();
        this.startHealthMonitoring();
    }

    onModuleDestroy() {
        this.stopHealthMonitoring();
        this.clearAllRetries();
    }

    /**
     * Initialize health state tracking for all adapter types
     */
    private initializeAdapterHealth(): void {
        // Initialize Modbus health state
        if (this.config.adapters.modbus.enabled) {
            this.healthStates.set('modbus', {
                name: 'modbus',
                enabled: true,
                connected: false,
                registered: false,
                lastError: null,
                retryCount: 0,
                lastRetryAt: null,
                nextRetryAt: null,
            });
        }

        // Initialize OPC-UA health state
        if (this.config.adapters.opcua.enabled) {
            this.healthStates.set('opcua', {
                name: 'opcua',
                enabled: true,
                connected: false,
                registered: false,
                lastError: null,
                retryCount: 0,
                lastRetryAt: null,
                nextRetryAt: null,
            });
        }

        // Initialize HTTP health state
        if (this.config.adapters.http.enabled) {
            this.healthStates.set('http', {
                name: 'http',
                enabled: true,
                connected: false,
                registered: false,
                lastError: null,
                retryCount: 0,
                lastRetryAt: null,
                nextRetryAt: null,
            });
        }
    }

    /**
     * Register adapters based on configuration
     * Only one adapter should be enabled at a time
     */
    private registerEnabledAdapters(): void {
        const enabledAdapters: string[] = [];

        // Check and register Modbus adapter
        if (this.config.adapters.modbus.enabled) {
            enabledAdapters.push('modbus');
            this.tryRegisterAdapter('modbus', this.modbusAdapter);
        }

        // Check and register OPC-UA adapter
        if (this.config.adapters.opcua.enabled) {
            enabledAdapters.push('opcua');
            this.tryRegisterAdapter('opcua', this.opcuaAdapter);
        }

        // Check and register HTTP adapter
        if (this.config.adapters.http.enabled) {
            enabledAdapters.push('http');
            this.tryRegisterAdapter('http', this.httpAdapter);
        }

        // Warn if multiple adapters are enabled
        if (enabledAdapters.length > 1) {
            this.logger.warn(
                `Multiple adapters enabled (${enabledAdapters.join(', ')}). Only one adapter should be active.`,
                'AdapterRegistry',
            );
        }

        if (enabledAdapters.length === 0) {
            this.logger.warn('No protocol adapters enabled', 'AdapterRegistry');
        }
    }

    /**
     * Try to register an adapter, schedule retry if it fails
     */
    private tryRegisterAdapter(name: string, adapter: IProtocolAdapter): boolean {
        const healthState = this.healthStates.get(name);
        if (!healthState) return false;

        if (adapter.isConnected) {
            // Adapter is connected, register it
            this.registerAdapter(adapter);
            healthState.connected = true;
            healthState.registered = true;
            healthState.lastError = null;
            healthState.retryCount = 0;
            healthState.nextRetryAt = null;
            this.logger.log(
                `Adapter ${name} connected and registered successfully`,
                'AdapterRegistry',
            );
            return true;
        } else {
            // Adapter not connected, schedule retry
            healthState.connected = false;
            healthState.registered = false;
            healthState.lastError = 'Adapter not connected';
            this.logger.error(
                `Adapter ${name} is enabled but not connected. Scheduling retry...`,
                undefined,
                'AdapterRegistry',
            );
            this.scheduleRetry(name, adapter);
            return false;
        }
    }

    /**
     * Schedule a retry attempt for an adapter with exponential backoff
     */
    private scheduleRetry(name: string, adapter: IProtocolAdapter): void {
        const healthState = this.healthStates.get(name);
        if (!healthState) return;

        // Clear any existing retry for this adapter
        this.clearRetry(name);

        // Calculate backoff interval
        const interval = Math.min(
            DEFAULT_RETRY_CONFIG.initialIntervalMs *
                Math.pow(DEFAULT_RETRY_CONFIG.backoffMultiplier, healthState.retryCount),
            DEFAULT_RETRY_CONFIG.maxIntervalMs,
        );

        healthState.retryCount++;
        healthState.lastRetryAt = new Date();
        healthState.nextRetryAt = new Date(Date.now() + interval);

        this.logger.log(
            `Scheduling retry #${healthState.retryCount} for ${name} in ${interval}ms`,
            'AdapterRegistry',
        );

        const timeoutId = setTimeout(async () => {
            this.pendingRetries.delete(name);
            await this.retryAdapterConnection(name, adapter);
        }, interval);

        this.pendingRetries.set(name, timeoutId);
    }

    /**
     * Attempt to reconnect an adapter
     */
    private async retryAdapterConnection(name: string, adapter: IProtocolAdapter): Promise<void> {
        const healthState = this.healthStates.get(name);
        if (!healthState || !healthState.enabled) return;

        this.logger.log(`Attempting to reconnect adapter ${name}...`, 'AdapterRegistry');

        try {
            // Try to connect the adapter
            const connected = await adapter.connect();

            if (connected && adapter.isConnected) {
                // Success! Register the adapter
                if (!healthState.registered) {
                    this.registerAdapter(adapter);
                }
                healthState.connected = true;
                healthState.registered = true;
                healthState.lastError = null;
                healthState.retryCount = 0;
                healthState.nextRetryAt = null;
                this.logger.log(`Adapter ${name} reconnected successfully`, 'AdapterRegistry');
            } else {
                // Still not connected, schedule another retry
                healthState.lastError = 'Connection attempt failed';
                this.logger.warn(
                    `Adapter ${name} reconnection failed, scheduling retry...`,
                    'AdapterRegistry',
                );
                this.scheduleRetry(name, adapter);
            }
        } catch (error) {
            healthState.lastError = `Connection error: ${error}`;
            this.logger.error(
                `Adapter ${name} reconnection error: ${error}`,
                undefined,
                'AdapterRegistry',
            );
            this.scheduleRetry(name, adapter);
        }
    }

    /**
     * Start periodic health monitoring
     */
    private startHealthMonitoring(): void {
        this.healthCheckInterval = setInterval(() => {
            this.checkAdapterHealth();
        }, DEFAULT_RETRY_CONFIG.healthCheckIntervalMs);

        this.logger.log(
            `Started adapter health monitoring (interval: ${DEFAULT_RETRY_CONFIG.healthCheckIntervalMs}ms)`,
            'AdapterRegistry',
        );
    }

    /**
     * Stop health monitoring
     */
    private stopHealthMonitoring(): void {
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
            this.healthCheckInterval = null;
        }
    }

    /**
     * Check health of all registered adapters
     * Detect disconnections and trigger reconnection
     */
    private checkAdapterHealth(): void {
        // Check Modbus adapter
        if (this.config.adapters.modbus.enabled) {
            this.checkSingleAdapterHealth('modbus', this.modbusAdapter);
        }

        // Check OPC-UA adapter
        if (this.config.adapters.opcua.enabled) {
            this.checkSingleAdapterHealth('opcua', this.opcuaAdapter);
        }

        // Check HTTP adapter
        if (this.config.adapters.http.enabled) {
            this.checkSingleAdapterHealth('http', this.httpAdapter);
        }
    }

    /**
     * Check health of a single adapter
     */
    private checkSingleAdapterHealth(name: string, adapter: IProtocolAdapter): void {
        const healthState = this.healthStates.get(name);
        if (!healthState) return;

        const wasConnected = healthState.connected;
        const isNowConnected = adapter.isConnected;

        if (wasConnected && !isNowConnected) {
            // Adapter disconnected! Unregister and schedule retry
            this.logger.error(
                `Adapter ${name} disconnected! Initiating reconnection...`,
                undefined,
                'AdapterRegistry',
            );
            healthState.connected = false;
            healthState.registered = false;
            healthState.lastError = 'Connection lost';
            this.adapters.delete(name);
            this.scheduleRetry(name, adapter);
        } else if (!wasConnected && isNowConnected && !healthState.registered) {
            // Adapter reconnected externally, register it
            this.logger.log(
                `Adapter ${name} connection restored, registering...`,
                'AdapterRegistry',
            );
            this.clearRetry(name);
            this.registerAdapter(adapter);
            healthState.connected = true;
            healthState.registered = true;
            healthState.lastError = null;
            healthState.retryCount = 0;
            healthState.nextRetryAt = null;
        }

        // Update connection state
        healthState.connected = isNowConnected;
    }

    /**
     * Clear pending retry for an adapter
     */
    private clearRetry(name: string): void {
        const timeoutId = this.pendingRetries.get(name);
        if (timeoutId) {
            clearTimeout(timeoutId);
            this.pendingRetries.delete(name);
        }
    }

    /**
     * Clear all pending retries
     */
    private clearAllRetries(): void {
        for (const timeoutId of this.pendingRetries.values()) {
            clearTimeout(timeoutId);
        }
        this.pendingRetries.clear();
    }

    /**
     * Register a protocol adapter
     */
    registerAdapter(adapter: IProtocolAdapter): void {
        if (this.adapters.has(adapter.name)) {
            this.logger.debug(
                `Adapter ${adapter.name} already registered, skipping`,
                'AdapterRegistry',
            );
            return;
        }

        this.adapters.set(adapter.name, adapter);
        this.logger.log(`Registered adapter: ${adapter.name} (${adapter.type})`, 'AdapterRegistry');

        // Register inbound signal handler
        adapter.onInboundSignal((signal: InboundSignalEvent) => {
            this.handleInboundSignal(signal);
        });
    }

    /**
     * Unregister a protocol adapter
     */
    unregisterAdapter(name: string): void {
        const adapter = this.adapters.get(name);
        if (adapter) {
            adapter.disconnect();
            this.adapters.delete(name);
            this.logger.log(`Unregistered adapter: ${name}`, 'AdapterRegistry');

            // Update health state
            const healthState = this.healthStates.get(name);
            if (healthState) {
                healthState.registered = false;
            }
        }
    }

    /**
     * Broadcast outbound signals to all connected adapters
     */
    private async broadcastOutboundSignals(signals: OutboundSignals): Promise<void> {
        const promises: Promise<boolean>[] = [];

        for (const [name, adapter] of this.adapters) {
            if (adapter.isConnected) {
                promises.push(
                    adapter.writeOutboundSignals(signals).catch(error => {
                        this.logger.error(
                            `Failed to write signals to ${name}: ${error}`,
                            undefined,
                            'AdapterRegistry',
                        );
                        return false;
                    }),
                );
            }
        }

        await Promise.all(promises);
    }

    /**
     * Handle inbound signal from any adapter
     * NOTE: v1 only logs these signals
     */
    private handleInboundSignal(signal: InboundSignalEvent): void {
        this.logger.debug(
            `Inbound signal: ${signal.path} = ${JSON.stringify(signal.value)}`,
            'AdapterRegistry',
        );

        // Notify all registered callbacks
        for (const callback of this.inboundCallbacks) {
            try {
                callback(signal);
            } catch (error) {
                this.logger.error(
                    `Error in inbound signal callback: ${error}`,
                    undefined,
                    'AdapterRegistry',
                );
            }
        }
    }

    /**
     * Inject an inbound signal (from commissioning UI or external tools).
     * Feeds the signal through the same callback chain as real adapter signals.
     */
    injectInboundSignal(signal: InboundSignalEvent): void {
        this.handleInboundSignal(signal);
    }

    /**
     * Register callback for inbound signals
     */
    onInboundSignal(callback: InboundSignalCallback): void {
        this.inboundCallbacks.push(callback);
    }

    /**
     * Get all adapter statuses
     */
    getAdapterStatuses(): AdapterStatus[] {
        const statuses: AdapterStatus[] = [];
        for (const adapter of this.adapters.values()) {
            statuses.push(adapter.getStatus());
        }
        return statuses;
    }

    /**
     * Get adapter by name
     */
    getAdapter(name: string): IProtocolAdapter | undefined {
        return this.adapters.get(name);
    }

    /**
     * Get all registered adapter names
     */
    getAdapterNames(): string[] {
        return Array.from(this.adapters.keys());
    }

    /**
     * Get health state for all adapters (for health check endpoint)
     */
    getHealthStates(): AdapterHealthState[] {
        return Array.from(this.healthStates.values());
    }

    /**
     * Check if all enabled adapters are healthy
     */
    isHealthy(): boolean {
        for (const state of this.healthStates.values()) {
            if (state.enabled && !state.connected) {
                return false;
            }
        }
        return true;
    }

    /**
     * Get summary of adapter health for health check
     */
    getHealthSummary(): { healthy: boolean; adapters: Record<string, boolean> } {
        const adapters: Record<string, boolean> = {};
        for (const [name, state] of this.healthStates) {
            adapters[name] = state.connected && state.registered;
        }
        return {
            healthy: this.isHealthy(),
            adapters,
        };
    }
}
