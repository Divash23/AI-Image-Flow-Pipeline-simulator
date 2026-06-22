import { Injectable, Optional } from '@nestjs/common';
import { LoggerService } from '../logger/logger.service';
import { TrafficBufferService } from '../traffic-monitor/traffic-buffer.service';
import { TrafficMonitorGateway } from '../traffic-monitor/traffic-monitor.gateway';

export interface Override {
    path: string;
    value: unknown;
    active: boolean;
}

@Injectable()
export class HubOverrideService {
    private overrides: Map<string, Override> = new Map();

    constructor(
        private readonly logger: LoggerService,
        @Optional() private readonly trafficBuffer?: TrafficBufferService,
        @Optional() private readonly trafficGateway?: TrafficMonitorGateway,
    ) {}

    /**
     * Set or clear an override for an outbound signal
     */
    setOverride(path: string, value: unknown, active: boolean): void {
        if (active) {
            this.overrides.set(path, { path, value, active });
            this.logger.log(`Override set: ${path} = ${JSON.stringify(value)}`, 'HubOverride');

            // Capture forced signal event
            if (this.trafficBuffer && this.trafficGateway) {
                const event = {
                    timestamp: Date.now(),
                    signal: path,
                    value,
                    direction: 'outbound' as const,
                    metadata: { forced: true },
                };
                this.trafficBuffer.addEvent(path, value, 'outbound', { forced: true });
                this.trafficGateway.broadcastEvent(event);
            }
        } else {
            this.overrides.delete(path);
            this.logger.log(`Override cleared: ${path}`, 'HubOverride');
        }
    }

    /**
     * Get override for a specific path
     */
    getOverride(path: string): Override | undefined {
        return this.overrides.get(path);
    }

    /**
     * Check if a path has an active override
     */
    hasOverride(path: string): boolean {
        return this.overrides.has(path);
    }

    /**
     * Get the overridden value for a path, or return the original value
     */
    getValueOrOverride(path: string, originalValue: unknown): unknown {
        const override = this.overrides.get(path);
        return override ? override.value : originalValue;
    }

    /**
     * Get all active overrides
     */
    getAllOverrides(): Override[] {
        return Array.from(this.overrides.values());
    }

    /**
     * Clear all overrides
     */
    clearAll(): void {
        this.overrides.clear();
        this.logger.log('All overrides cleared', 'HubOverride');
    }
}
