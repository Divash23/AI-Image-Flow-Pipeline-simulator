import { CustomTransportStrategy, Server } from '@nestjs/microservices';
import * as zmq from 'zeromq';
import { Logger } from '@nestjs/common';

export interface ZeroMqTransportOptions {
    socketType: 'rep';
    bindAddress: string;
}

/**
 * Custom ZeroMQ transport for NestJS microservices
 * Implements REP (Request-Reply) socket pattern for force commands
 * Based on post-processor implementation
 */
export class ZeroMqTransport extends Server implements CustomTransportStrategy {
    private server!: zmq.Socket;
    protected readonly logger = new Logger('ZeroMqTransport');

    constructor(private readonly options: ZeroMqTransportOptions) {
        super();
    }

    listen(callback: () => void) {
        this.server = zmq.socket(this.options.socketType);
        this.server.bindSync(this.options.bindAddress);

        // Set up message handler
        this.server.on('message', this.handleMessage.bind(this));

        this.logger.log(`ZeroMQ REP server listening at ${this.options.bindAddress}`);
        callback();
    }

    private handleMessage(message: Buffer, ...data: Buffer[]) {
        try {
            if (!message) {
                this.logger.error('No message provided');
                this.server.send(
                    JSON.stringify({
                        error: 'No message provided',
                        status: 'error',
                    }),
                );
                return;
            }

            // Backend sends entire command as JSON string
            // Extract pattern from command action
            let pattern: string;
            let commandData: Buffer[];

            try {
                const commandJson = JSON.parse(message.toString());
                // Use action as pattern (e.g., "force-signal")
                pattern = commandJson.action || 'force-signal';
                // Pass the entire message as data
                commandData = [message];
            } catch {
                // Fallback: treat first frame as pattern (for compatibility)
                pattern = message.toString();
                commandData = data;
            }

            const handler = this.getHandlerByPattern(pattern);

            if (!handler) {
                this.logger.error(`No handler found for pattern: ${pattern}`);
                this.server.send(
                    JSON.stringify({
                        error: `No handler for pattern: ${pattern}`,
                        status: 'error',
                    }),
                );
                return;
            }

            // Process the message through the handler
            this.transformToObservable(handler(commandData))
                .toPromise()
                .then((result: unknown) => {
                    // Send the actual handler result
                    if (result !== undefined && result !== null) {
                        this.server.send(JSON.stringify(result));
                    } else {
                        this.server.send(JSON.stringify({ status: 'ok' }));
                    }
                })
                .catch((err: unknown) => {
                    this.logger.error(`Error processing request: ${(err as Error).message}`);
                    this.server.send(
                        JSON.stringify({
                            error: (err as Error).message,
                            status: 'error',
                        }),
                    );
                });
        } catch (err) {
            this.logger.error(
                `Error handling message: ${(err as Error).message}`,
                (err as Error).stack,
            );
            this.server.send(
                JSON.stringify({
                    error: (err as Error).message,
                    status: 'error',
                }),
            );
        }
    }

    close() {
        if (this.server) {
            this.server.close();
            this.logger.log('ZeroMQ REP server closed');
        }
    }

    // Implementation of abstract methods required by Server base class
    public on(event: string, callback: (...args: unknown[]) => void): void {
        // no-op for ZeroMQ - we don't need event listeners
        this.logger.debug(`Event listener registered: ${event}`);
        // Suppress unused parameter warning
        void callback;
    }

    public unwrap<T>(): T {
        return this.server as T;
    }
}
