import { Subject } from 'rxjs';
import { ImageSaverEventDto, MetaDataDto, PngBuffer } from 'src/dto';
import { Socket, socket } from 'zeromq';

import { Logger } from '../logger';

export class ZeroMQResultRouterSource {
    private static instance: ZeroMQResultRouterSource | undefined;
    private socket: Socket | undefined;

    readonly events$ = new Subject<ImageSaverEventDto>();

    static init(imsZmqInput: string): ZeroMQResultRouterSource {
        try {
            Logger.getInstance().info(`Init ZeroMQResultRouterSource with ${imsZmqInput}`);
            this.instance = new ZeroMQResultRouterSource();

            this.instance.socket = this.instance.connect(imsZmqInput);
            Logger.getInstance().info(`Successfully connected to zmq on ${imsZmqInput}`);
            return this.instance;
        } catch (e) {
            Logger.getInstance().error(`Exception occurred connecting to ZeroMQResultRouterSource
         ${e}`);
            throw e;
        }
    }

    private connect(address: string) {
        const sock = socket('rep');
        try {
            sock.bindSync(address);
        } catch (error) {
            const errorMessage = (error as Error).message;
            Logger.getInstance().error(`Failed to bind to address ${address}: ${errorMessage}`);
            return;
        }

        sock.on('message', async (_message: string, image: PngBuffer, _metaData: Buffer) => {
            try {
                const metaData: MetaDataDto = JSON.parse(_metaData.toString());

                Logger.getInstance().info(`Received message: ${metaData.filename}`);

                this.events$.next({ image, metaData } as ImageSaverEventDto);

                sock.send(JSON.stringify({ Result: 'OK' }));
            } catch (error) {
                const errorMessage = (error as Error).message;
                Logger.getInstance().error(`Failed to process received message: ${errorMessage}`);
                sock.send(errorMessage);
            }
        });
        return sock;
    }

    static disconnect(): void {
        this.instance?.socket?.close();
    }

    static getInstance(): ZeroMQResultRouterSource {
        if (!this.instance) {
            throw new Error('ZeroMQResultRouterSource not initialized. Please call init first!');
        }
        return this.instance;
    }
}
