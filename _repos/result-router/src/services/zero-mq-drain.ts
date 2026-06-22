import { Subject } from 'rxjs';
import { Socket, socket } from 'zeromq';

import { PngBuffer } from '../dto';
import { Logger } from '../logger';

export type SocketType = 'req' | 'push';

export class ZeroMQDrain<T> {
    private socket: Socket | undefined;
    private socketType: SocketType;

    constructor(address: string, events: Subject<T>, socketType: SocketType = 'req') {
        this.socketType = socketType;
        this.socket = this.connect(address, socketType);
        Logger.getInstance().info(`Successfully connected to zmq (${socketType}) on ${address}`);

        events.subscribe(payload => this.processEvent(payload));
    }

    private connect(address: string, socketType: SocketType): Socket {
        try {
            const sock = socket(socketType);
            sock.connect(address);
            return sock;
        } catch (e) {
            Logger.getInstance().error(`Exception occurred connecting '${address}' to zmq: ${e}`);
            throw e;
        }
    }

    private processEvent(payload: T) {
        this.sendMessage(payload);
    }

    private sendMessage(payload: T) {
        if (Array.isArray(payload)) {
            const tag = payload[0];
            switch (tag) {
                case 'IMS': // send to Image Saver
                    this.socket?.send([
                        'message',
                        payload[1] as PngBuffer, // image
                        JSON.stringify(payload[2]), // metaData
                    ]);
                    break;

                case 'BCK': // send to AI.SEE Assist Backend
                    this.socket?.send([
                        'message',
                        payload[1].toString('base64'), // image
                        JSON.stringify(payload[2]), // metaData
                    ]);
                    Logger.getInstance().debug(`Sent ${payload[2].componentId} to BCK`);
                    break;

                case 'TRP': // send to TCP Result Pusher
                    this.socket?.send([
                        'message',
                        JSON.stringify(payload[1]), // metaData
                    ]);
                    break;

                case 'HUB': // send to PLC Hub (PUSH socket, metadata only)
                    this.socket?.send([
                        'message',
                        JSON.stringify(payload[1]), // metaData
                    ]);
                    Logger.getInstance().debug(`Sent result to HUB`);
                    break;

                default:
                    break;
            }
        }
    }

    disconnect(): void {
        this.socket?.close();
    }
}
