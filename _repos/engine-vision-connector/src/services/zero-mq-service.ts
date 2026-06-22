import { Socket, socket, SocketTypes } from 'zeromq';

import { Logger } from '../logger';

export class ZeroMQService {
    private static instance: ZeroMQService | undefined;
    private static socket: Socket | undefined;

    static init(address: string, bind: boolean, socketType: keyof SocketTypes): Socket {
        try {
            this.instance = new ZeroMQService();
            this.socket = this.instance.connect(address, bind, socketType);
            Logger.getInstance().info(`Successfully connected to zmq on ${address}`);
            return this.socket;
        } catch (e) {
            Logger.getInstance().error(`Exception occurred connecting '${address}' to zmq ${e}`);
            throw e;
        }
    }

    private connect(address: string, bind: boolean, socketType: keyof SocketTypes) {
        const sock = socket(socketType);
        if (bind) {
            sock.bindSync(address);
        } else {
            sock.connect(address);
        }

        // For SUB sockets, subscribe to all messages (empty string means all topics)
        if (socketType === 'sub') {
            Logger.getInstance().info(`SUB socket subscribing to all topics on ${address}`);
            sock.subscribe('');
        }

        return sock;
    }

    static disconnect(): void {
        this.socket?.close();
    }
}
