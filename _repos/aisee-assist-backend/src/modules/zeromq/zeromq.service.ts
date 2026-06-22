import { Injectable, Logger } from '@nestjs/common';
import { Socket, socket } from 'zeromq';

@Injectable()
export class ZeroMqService {
    private readonly logger = new Logger(ZeroMqService.name);

    createSocket(type: 'req' | 'rep' | 'pub' | 'sub'): Socket {
        try {
            return socket(type);
        } catch (error) {
            this.logger.error(
                `Failed to create ZeroMQ socket of type ${type}:`,
                error,
            );
            throw error;
        }
    }

    connectSocket(sock: Socket, address: string): void {
        try {
            sock.connect(address);
            this.logger.log(`Connected to ZeroMQ endpoint: ${address}`);
        } catch (error) {
            this.logger.error(
                `Failed to connect to ZeroMQ endpoint ${address}:`,
                error,
            );
            throw error;
        }
    }

    bindSocket(sock: Socket, address: string): void {
        try {
            sock.bindSync(address);
            this.logger.log(`Bound to ZeroMQ endpoint: ${address}`);
        } catch (error) {
            this.logger.error(
                `Failed to bind to ZeroMQ endpoint ${address}:`,
                error,
            );
            throw error;
        }
    }

    async sendMessage(
        sock: Socket,
        message: string | Buffer | Array<string | Buffer>,
    ): Promise<void> {
        try {
            if (Array.isArray(message)) {
                await sock.send(message);
            } else {
                await sock.send([message]);
            }
        } catch (error) {
            this.logger.error('Failed to send ZeroMQ message:', error);
            throw error;
        }
    }

    closeSocket(sock: Socket): void {
        try {
            sock.close();
            this.logger.log('ZeroMQ socket closed');
        } catch (error) {
            this.logger.error('Failed to close ZeroMQ socket:', error);
            throw error;
        }
    }
}
