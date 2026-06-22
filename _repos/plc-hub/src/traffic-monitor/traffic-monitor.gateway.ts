import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    OnGatewayConnection,
    OnGatewayDisconnect,
    ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { TrafficBufferService } from './traffic-buffer.service';
import { LoggerService } from '../logger/logger.service';
import { SignalEvent } from './dto/signal-event.dto';

/**
 * WebSocket Gateway for streaming signal events to the Logic Analyzer
 * Endpoint: /ws/hub/traffic-monitor
 */
@WebSocketGateway({
    cors: {
        origin: '*', // Allow all origins for local development
        credentials: true,
    },
    namespace: '/hub/traffic',
})
export class TrafficMonitorGateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server!: Server;

    private pausedClients: Set<string> = new Set();

    constructor(
        private trafficBuffer: TrafficBufferService,
        private logger: LoggerService,
    ) {}

    /**
     * Handle client connection
     */
    handleConnection(client: Socket) {
        this.logger.log(`Client connected: ${client.id}`, 'TrafficMonitorGateway');

        // Send buffer history to new client
        const history = this.trafficBuffer.getAllEvents();
        client.emit('history', history);

        this.logger.debug(
            `Sent ${history.length} buffered events to client ${client.id}`,
            'TrafficMonitorGateway',
        );
    }

    /**
     * Handle client disconnection
     */
    handleDisconnect(client: Socket) {
        this.logger.log(`Client disconnected: ${client.id}`, 'TrafficMonitorGateway');
        this.pausedClients.delete(client.id);
    }

    /**
     * Handle subscribe message from client
     */
    @SubscribeMessage('subscribe')
    handleSubscribe(@ConnectedSocket() client: Socket): void {
        this.logger.log(`Client subscribed: ${client.id}`, 'TrafficMonitorGateway');

        // Send current buffer
        const events = this.trafficBuffer.getAllEvents();
        client.emit('history', events);
    }

    /**
     * Handle pause message from client
     */
    @SubscribeMessage('pause')
    handlePause(@ConnectedSocket() client: Socket): void {
        this.pausedClients.add(client.id);
        this.logger.debug(`Client paused: ${client.id}`, 'TrafficMonitorGateway');
        client.emit('paused', true);
    }

    /**
     * Handle resume message from client
     */
    @SubscribeMessage('resume')
    handleResume(@ConnectedSocket() client: Socket): void {
        this.pausedClients.delete(client.id);
        this.logger.debug(`Client resumed: ${client.id}`, 'TrafficMonitorGateway');
        client.emit('paused', false);

        // Send any missed events
        const events = this.trafficBuffer.getAllEvents();
        client.emit('history', events);
    }

    /**
     * Handle clear buffer request from client
     */
    @SubscribeMessage('clear')
    handleClear(@ConnectedSocket() client: Socket): void {
        this.trafficBuffer.clearBuffer();
        this.logger.log(`Buffer cleared by client: ${client.id}`, 'TrafficMonitorGateway');

        // Notify all clients
        this.server.emit('buffer-cleared');
    }

    /**
     * Handle get stats request from client
     */
    @SubscribeMessage('get-stats')
    handleGetStats(@ConnectedSocket() client: Socket): void {
        const stats = this.trafficBuffer.getStats();
        client.emit('stats', stats);
    }

    /**
     * Broadcast a new signal event to all connected clients
     * Called by TrafficBufferService when new events are added
     */
    broadcastEvent(event: SignalEvent): void {
        try {
            // Simple check - if no server, skip
            if (!this.server) {
                return;
            }

            // Emit to all connected clients
            this.server.emit('signal:event', event);

            // Debug log occasionally
            if (event.signal === 'system.heartbeat' && (event.value as number) % 100 === 0) {
                this.logger.debug(`Broadcasted ${event.signal}=${event.value}`);
            }
        } catch (error) {
            this.logger.error(
                `Broadcast error: ${error instanceof Error ? error.message : JSON.stringify(error)}`,
                'TrafficMonitorGateway',
            );
        }
    }

    /**
     * Broadcast multiple events at once
     */
    broadcastEvents(events: SignalEvent[]): void {
        events.forEach(event => this.broadcastEvent(event));
    }
}
