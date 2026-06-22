import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Socket, socket } from 'zeromq';
import { LoggerService } from '../logger/logger.service';

/**
 * Base ZeroMQ service for socket management
 */
@Injectable()
export class ZeromqService implements OnModuleInit, OnModuleDestroy {
    private sockets: Map<string, Socket> = new Map();

    constructor(private logger: LoggerService) {}

    async onModuleInit() {
        this.logger.log('ZeroMQ service initializing...', 'ZeromqService');
    }

    async onModuleDestroy() {
        for (const [name, sock] of this.sockets) {
            this.logger.log(`Closing socket: ${name}`, 'ZeromqService');
            sock.close();
        }
        this.sockets.clear();
    }

    /**
     * Create a ZeroMQ socket
     */
    createSocket(type: 'req' | 'rep' | 'pub' | 'sub' | 'push' | 'pull'): Socket {
        return socket(type);
    }

    /**
     * Connect socket to address (client mode)
     */
    connectSocket(sock: Socket, address: string): void {
        sock.connect(address);
        this.logger.log(`Socket connected to ${address}`, 'ZeromqService');
    }

    /**
     * Bind socket to address (server mode)
     */
    bindSocket(sock: Socket, address: string): void {
        sock.bindSync(address);
        this.logger.log(`Socket bound to ${address}`, 'ZeromqService');
    }

    /**
     * Close socket
     */
    closeSocket(sock: Socket): void {
        sock.close();
    }

    /**
     * Register socket for cleanup
     */
    registerSocket(name: string, sock: Socket): void {
        this.sockets.set(name, sock);
    }
}
