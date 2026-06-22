import { CustomTransportStrategy, Server } from '@nestjs/microservices';
import * as zmq from 'zeromq';
import { Logger } from '@nestjs/common';

export interface ZeroMqTransportOptions {
  socketType: 'rep';
  bindAddress: string;
}

export class AppTransport extends Server implements CustomTransportStrategy {
  private server: zmq.Socket;
  protected readonly logger = new Logger('AppTransport');

  constructor(private readonly options: ZeroMqTransportOptions) {
    super();
  }

  listen(callback: () => void) {
    this.server = zmq.socket(this.options.socketType);
    this.server.bindSync(this.options.bindAddress);

    // Set up message handler
    this.server.on('message', this.handleMessage.bind(this));

    this.logger.log(`ZeroMQ server listening at ${this.options.bindAddress}`);
    callback();
  }

  private handleMessage(message: Buffer, ...data: Buffer[]) {
    try {
      if (!message) {
        this.logger.error('No message type provided in the message');
        this.server.send(
          JSON.stringify({
            error: 'No message type provided',
            status: 'error',
          }),
        );
        return;
      }

      const pattern = message.toString();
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

      // Reply immediately with JSON to unblock the requester, then run the handler async.
      this.server.send(JSON.stringify({ status: 'ok' }));
      this.transformToObservable(handler(data))
        .toPromise()
        .catch((err) => {
          this.logger.error(
            `Error processing request: ${(err as Error).message}`,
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
      this.logger.log('ZeroMQ server closed');
    }
  }

  // Implementation of abstract methods required by Server base class
  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  public on(event: string, _callback: Function): void {
    // no-op for ZeroMQ - we don't need event listeners
    this.logger.debug(`Event listener registered: ${event}`);
  }

  public unwrap<T>(): T {
    return this.server as T;
  }
}
