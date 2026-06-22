import { Socket, SocketTypes } from 'zeromq';

import { ImageToDrainEventDto } from '../dto';
import { Logger } from '../logger';
import { EngineZmqConnectorService } from './engine-zmq-connector-service';
import { ZeroMQService } from './zero-mq-service';

export class DrainZmqService {
    private static instance: DrainZmqService | undefined;
    private socket: Socket | undefined;

    constructor() {
        EngineZmqConnectorService.getInstance().events$.subscribe((payload: ImageToDrainEventDto) =>
            this.processEvent(payload),
        );
    }

    static init(evcZmqOutput: string, bind: boolean, socketType: keyof SocketTypes): void {
        this.instance = new DrainZmqService();
        Logger.getInstance().info(
            `Init DrainZmqService with ${evcZmqOutput} ${bind} ${socketType}`,
        );
        this.instance.socket = ZeroMQService.init(evcZmqOutput, bind, socketType);
        Logger.getInstance().info(
            `DrainZmqService successfully connected to zmq on ${evcZmqOutput}`,
        );
    }

    private processEvent(payload: ImageToDrainEventDto) {
        this.sendMessageToDrain(payload);
    }

    private sendMessageToDrain(payload: ImageToDrainEventDto) {
        this.socket?.send(['tile', ...payload]);
        Logger.getInstance().info('Sent successfully to drain!\n');
    }

    static getInstance(): DrainZmqService {
        if (!this.instance) {
            throw new Error('DrainZmqService not initialized. Please call init first!');
        }
        return this.instance;
    }

    static disconnect(): void {
        this.instance?.socket?.close();
    }
}
