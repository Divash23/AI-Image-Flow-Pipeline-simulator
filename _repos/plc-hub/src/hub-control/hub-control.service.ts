import { Injectable, Optional } from '@nestjs/common';
import { AdapterRegistryService } from '../adapters/adapter-registry.service';
import { InboundSignalEvent } from '../core/interfaces/protocol-adapter.interface';
import { LoggerService } from '../logger/logger.service';
import { TrafficBufferService } from '../traffic-monitor/traffic-buffer.service';
import { TrafficMonitorGateway } from '../traffic-monitor/traffic-monitor.gateway';

@Injectable()
export class HubControlService {
    constructor(
        private readonly adapterRegistry: AdapterRegistryService,
        private readonly logger: LoggerService,
        @Optional() private readonly trafficBuffer?: TrafficBufferService,
        @Optional() private readonly trafficGateway?: TrafficMonitorGateway,
    ) {}

    /**
     * Inject an inbound signal as if it came from a PLC adapter.
     */
    injectSignal(path: string, value: unknown): void {
        const signal: InboundSignalEvent = {
            path,
            value,
            timestamp: new Date(),
        };

        this.logger.log(`Injecting signal: ${path} = ${JSON.stringify(value)}`, 'HubControl');

        // Capture inbound signal event
        if (this.trafficBuffer && this.trafficGateway) {
            const event = {
                timestamp: Date.now(),
                signal: path,
                value,
                direction: 'inbound' as const,
            };
            this.trafficBuffer.addEvent(path, value, 'inbound');
            this.trafficGateway.broadcastEvent(event);
        }

        this.adapterRegistry.injectInboundSignal(signal);
    }
}
