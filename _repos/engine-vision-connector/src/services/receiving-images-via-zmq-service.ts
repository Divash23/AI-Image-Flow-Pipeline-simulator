import { Subject } from 'rxjs';
import { Socket, SocketTypes } from 'zeromq';

import { BinaryBuffer, ImageToEngineEventDto, InputFileWatcherMessage } from '../dto';
import { Logger } from '../logger';
import { ZeroMQService } from './zero-mq-service';

export class ReceivingImagesViaZmqService {
    private static instance: ReceivingImagesViaZmqService | undefined;
    readonly events$ = new Subject<ImageToEngineEventDto>();
    private socket: Socket | undefined;
    private location = '';

    static init(
        evcZmqInput: string,
        location: string,
        bind: boolean,
        socketType: keyof SocketTypes,
    ): ReceivingImagesViaZmqService {
        this.instance = new ReceivingImagesViaZmqService();
        Logger.getInstance().info(
            `Init ReceivingImagesViaZmqService with ${evcZmqInput} ${location} ${bind} ${socketType}`,
        );
        this.instance.socket = ZeroMQService.init(evcZmqInput, bind, socketType);
        this.instance.location = location;

        Logger.getInstance().info(
            `ReceivingImagesViaZmqService successfully connected to zmq on ${evcZmqInput}`,
        );

        this.instance.receiveMessage(this.instance.socket);

        return this.instance;
    }

    private receiveMessage(socket: Socket) {
        socket.on('message', async (image: BinaryBuffer, metaJson: Buffer) => {
            Logger.getInstance().info(`Received message: ${metaJson.toString()}"`);
            try {
                const metaData: InputFileWatcherMessage = JSON.parse(metaJson.toString());

                this.events$.next({
                    image,
                    fileWatcherMessage: metaData,
                });

                socket.send(JSON.stringify({ Result: 'OK' }));
            } catch (error) {
                const errorMessage = (error as Error).message;
                Logger.getInstance().error(
                    `Failed to process a message in Receiver: ${errorMessage}`,
                );
                socket.send(errorMessage);
            }
        });
        return socket;
    }

    static getInstance(): ReceivingImagesViaZmqService {
        if (!this.instance) {
            throw new Error(
                'ReceivingImagesViaZmqService not initialized. Please call init first!',
            );
        }
        return this.instance;
    }

    static disconnect(): void {
        this.instance?.socket?.close();
    }
}
