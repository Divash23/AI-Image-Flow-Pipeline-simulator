import {
    WebSocketGateway,
    WebSocketServer,
    OnGatewayConnection,
    OnGatewayDisconnect,
    SubscribeMessage,
    MessageBody,
    ConnectedSocket,
} from '@nestjs/websockets';
import { Logger, Inject, forwardRef } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { PlcDiagnosticsService } from './plc-diagnostics.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { TrafficEventDto } from './dto/plc-config.dto';

@WebSocketGateway({
    namespace: '/ws/hub',
    cors: {
        origin: '*',
    },
})
export class PlcDiagnosticsTrafficGateway
    implements OnGatewayConnection, OnGatewayDisconnect
{
    @WebSocketServer()
    server!: Server;

    private readonly logger = new Logger(PlcDiagnosticsTrafficGateway.name);
    private connectedClients: Set<string> = new Set();

    constructor(
        @Inject(forwardRef(() => PlcDiagnosticsService))
        private readonly plcDiagnosticsService: PlcDiagnosticsService,
        private readonly featureFlagsService: FeatureFlagsService,
    ) {}

    handleConnection(client: Socket) {
        // Check if feature is enabled
        if (!this.featureFlagsService.isPlcDiagnosticsEnabled()) {
            this.logger.warn(
                `Client ${client.id} attempted to connect but feature is disabled`,
            );
            client.disconnect();
            return;
        }

        this.connectedClients.add(client.id);
        this.logger.log(`PLC Traffic Monitor client connected: ${client.id}`);

        // Send initial signal states
        const states = this.plcDiagnosticsService.getSignalStates();
        client.emit('signal-states', Object.fromEntries(states));
    }

    handleDisconnect(client: Socket) {
        this.connectedClients.delete(client.id);
        this.logger.log(
            `PLC Traffic Monitor client disconnected: ${client.id}`,
        );
    }

    /**
     * Emit a traffic event to all connected clients
     */
    emitTrafficEvent(event: TrafficEventDto): void {
        if (this.connectedClients.size > 0) {
            this.server.emit('traffic-event', event);
        }
    }

    /**
     * Emit signal state update
     */
    emitSignalStateUpdate(
        signalName: string,
        value: boolean | number | string,
    ): void {
        if (this.connectedClients.size > 0) {
            this.server.emit('signal-update', {
                signalName,
                value,
                timestamp: new Date().toISOString(),
            });
        }
    }

    @SubscribeMessage('subscribe-traffic')
    handleSubscribeTraffic(@ConnectedSocket() client: Socket) {
        this.logger.debug(
            `Client ${client.id} subscribed to traffic monitoring`,
        );
        return { status: 'subscribed' };
    }

    @SubscribeMessage('pause-stream')
    handlePauseStream(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { paused: boolean },
    ) {
        this.logger.debug(
            `Client ${client.id} ${data.paused ? 'paused' : 'resumed'} stream`,
        );
        return { status: data.paused ? 'paused' : 'resumed' };
    }
}
