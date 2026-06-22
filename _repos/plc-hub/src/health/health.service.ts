import { Injectable } from '@nestjs/common';
import { ResultSubscriberService } from '../zeromq/result-subscriber.service';
import { AdapterRegistryService } from '../adapters/adapter-registry.service';

export interface HealthStatus {
    status: 'healthy' | 'degraded' | 'unhealthy';
    timestamp: string;
    uptime: number;
    components: {
        zeromq: { status: string; connected: boolean };
        adapters: { status: string; count: number; connected: number };
    };
}

/**
 * Health check service
 */
@Injectable()
export class HealthService {
    private startTime = Date.now();

    constructor(
        private resultSubscriber: ResultSubscriberService,
        private adapterRegistry: AdapterRegistryService,
    ) {}

    /**
     * Get overall health status
     */
    getHealth(): HealthStatus {
        const zmqStatus = this.resultSubscriber.getStatus();
        const adapterStatuses = this.adapterRegistry.getAdapterStatuses();

        const connectedAdapters = adapterStatuses.filter(a => a.connected).length;
        const totalAdapters = adapterStatuses.length;

        // Determine overall status
        let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
        if (!zmqStatus.connected) {
            status = 'degraded';
        }
        if (totalAdapters > 0 && connectedAdapters === 0) {
            status = 'unhealthy';
        }

        return {
            status,
            timestamp: new Date().toISOString(),
            uptime: Math.floor((Date.now() - this.startTime) / 1000),
            components: {
                zeromq: {
                    status: zmqStatus.connected ? 'connected' : 'disconnected',
                    connected: zmqStatus.connected,
                },
                adapters: {
                    status: `${connectedAdapters}/${totalAdapters} connected`,
                    count: totalAdapters,
                    connected: connectedAdapters,
                },
            },
        };
    }

    /**
     * Readiness check - is the service ready to receive traffic?
     */
    isReady(): boolean {
        const health = this.getHealth();
        return health.status !== 'unhealthy';
    }

    /**
     * Liveness check - is the service alive?
     */
    isAlive(): boolean {
        return true; // If we can respond, we're alive
    }
}
