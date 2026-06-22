import { Injectable, OnModuleInit } from '@nestjs/common';
import { readFileSync, existsSync } from 'fs';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';

/**
 * Signal configuration from standard_signals.json
 */
export interface SignalConfig {
    enabled: boolean;
    description: string;
    dataType: string;
    source?: string;
    target?: string;
}

export interface SignalsConfiguration {
    version: string;
    signals: {
        inbound: Record<string, Record<string, SignalConfig>>;
        outbound: Record<string, Record<string, SignalConfig>>;
    };
}

/**
 * Service to load and manage signal enable/disable configuration
 */
@Injectable()
export class SignalsConfigService implements OnModuleInit {
    private config: SignalsConfiguration | null = null;

    constructor(
        private configService: ConfigService,
        private logger: LoggerService,
    ) {}

    onModuleInit() {
        this.loadConfig();
    }

    /**
     * Load signals configuration from JSON file
     */
    private loadConfig(): void {
        const configPath = this.configService.signalsConfigPath;

        if (!existsSync(configPath)) {
            this.logger.warn(
                `Signals config not found at ${configPath}, using defaults`,
                'SignalsConfig',
            );
            this.config = this.getDefaultConfig();
            return;
        }

        try {
            const content = readFileSync(configPath, 'utf-8');
            this.config = JSON.parse(content);
            this.logger.log(
                `Loaded signals config v${this.config?.version} from ${configPath}`,
                'SignalsConfig',
            );
        } catch (error) {
            this.logger.error(
                `Failed to load signals config: ${error}`,
                undefined,
                'SignalsConfig',
            );
            this.config = this.getDefaultConfig();
        }
    }

    /**
     * Check if an outbound signal is enabled
     * @param group Signal group (e.g., 'system', 'result')
     * @param signal Signal name (e.g., 'heartbeat', 'overallState')
     */
    isOutboundEnabled(group: string, signal: string): boolean {
        return this.config?.signals?.outbound?.[group]?.[signal]?.enabled ?? true;
    }

    /**
     * Check if an inbound signal is enabled
     * @param group Signal group (e.g., 'control', 'job')
     * @param signal Signal name (e.g., 'trigger', 'recipeId')
     */
    isInboundEnabled(group: string, signal: string): boolean {
        return this.config?.signals?.inbound?.[group]?.[signal]?.enabled ?? false;
    }

    /**
     * Get all enabled outbound signals
     */
    getEnabledOutboundSignals(): string[] {
        const enabled: string[] = [];
        const outbound = this.config?.signals?.outbound;
        if (outbound) {
            for (const [group, signals] of Object.entries(outbound)) {
                for (const [signal, config] of Object.entries(signals)) {
                    if (config.enabled) {
                        enabled.push(`${group}.${signal}`);
                    }
                }
            }
        }
        return enabled;
    }

    /**
     * Get default configuration (all core signals enabled)
     */
    private getDefaultConfig(): SignalsConfiguration {
        return {
            version: '1.0.0',
            signals: {
                inbound: {
                    control: {
                        trigger: { enabled: true, description: 'Start signal', dataType: 'bool' },
                        reset: {
                            enabled: true,
                            description: 'Reset acknowledge',
                            dataType: 'bool',
                        },
                    },
                    job: {
                        recipeId: {
                            enabled: true,
                            description: 'Recipe selection ID',
                            dataType: 'uint16',
                        },
                    },
                },
                outbound: {
                    system: {
                        state: { enabled: true, description: 'System state', dataType: 'enum' },
                        heartbeat: {
                            enabled: true,
                            description: 'Heartbeat counter',
                            dataType: 'uint8',
                        },
                        warnings: {
                            enabled: false,
                            description: 'Warnings array',
                            dataType: 'array',
                        },
                    },
                    inspection: {
                        captureComplete: {
                            enabled: true,
                            description: 'Capture complete flag',
                            dataType: 'bool',
                        },
                    },
                    result: {
                        overallState: {
                            enabled: true,
                            description: 'Final verdict',
                            dataType: 'enum',
                        },
                        totalProcessingTime: {
                            enabled: true,
                            description: 'Processing time',
                            dataType: 'uint16',
                        },
                        imageCount: {
                            enabled: true,
                            description: 'Image count',
                            dataType: 'uint8',
                        },
                        defectCount: {
                            enabled: true,
                            description: 'Defect count',
                            dataType: 'uint8',
                        },
                        features: {
                            enabled: true,
                            description: 'Detected features',
                            dataType: 'array',
                        },
                    },
                },
            },
        };
    }

    /**
     * Reload configuration (for hot-reload support)
     */
    reload(): void {
        this.loadConfig();
    }
}
