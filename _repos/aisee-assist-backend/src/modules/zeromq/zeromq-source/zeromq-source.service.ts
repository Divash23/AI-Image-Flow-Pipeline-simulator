import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as zmq from 'zeromq';

export interface BackendEventDto {
    image: string;
    metadata: {
        filename: string;
        [key: string]: any;
    };
}

@Injectable()
export class ZeroMqSourceService implements OnModuleDestroy {
    private readonly logger = new Logger(ZeroMqSourceService.name);
    private subscriptions: Map<
        string,
        { socket: zmq.Socket; callback: (payload: BackendEventDto) => void }
    > = new Map();

    async subscribe(
        address: string,
        callback: (payload: BackendEventDto) => void,
        topic = '',
    ): Promise<void> {
        const key = `${address}${topic ? `:${topic}` : ''}`;

        if (this.subscriptions.has(key)) {
            throw new Error(
                `Subscription already exists for address: ${address} and topic: ${topic}`,
            );
        }

        try {
            const socket = zmq.socket('rep');
            socket.bindSync(address);

            socket.on(
                'message',
                (_message: Buffer, image: Buffer, metadata: Buffer) => {
                    try {
                        const metadataObj = JSON.parse(metadata.toString());
                        const payload: BackendEventDto = {
                            image: image.toString(),
                            metadata: metadataObj,
                        };

                        this.logger.log(
                            `Received image: ${metadataObj.filename}`,
                        );
                        callback(payload);

                        // Send acknowledgment back
                        socket.send(JSON.stringify({ Result: 'OK' }));
                    } catch (error) {
                        this.logger.error(
                            `Error processing message: ${(error as Error).message}`,
                            (error as Error).stack,
                        );
                        // Send error response back
                        socket.send((error as Error).message);
                    }
                },
            );

            this.subscriptions.set(key, { socket, callback });

            this.logger.log(
                `Successfully bound to ${address}${
                    topic ? ` with topic: ${topic}` : ''
                }`,
            );
        } catch (error) {
            this.logger.error(
                `Failed to bind to ${address}${
                    topic ? ` with topic: ${topic}` : ''
                }: ${(error as Error).message}`,
                (error as Error).stack,
            );
            throw error;
        }
    }

    async unsubscribe(address: string, topic = ''): Promise<void> {
        const subscriptionKey = `${address}${topic ? `:${topic}` : ''}`;
        const subscription = this.subscriptions.get(subscriptionKey);

        if (subscription) {
            try {
                subscription.socket.close();
                this.subscriptions.delete(subscriptionKey);
                this.logger.log(
                    `Unsubscribed from ${address}${topic ? ` with topic: ${topic}` : ''}`,
                );
            } catch (error) {
                this.logger.error(
                    `Failed to unsubscribe from ${address}:`,
                    error,
                );
                throw error;
            }
        }
    }

    async onModuleDestroy() {
        // Close all sockets when the module is destroyed
        for (const [address, _subscription] of this.subscriptions.entries()) {
            await this.unsubscribe(address);
        }
    }
}
