import { Subject } from 'rxjs';
import { MetaDataDto, PngBuffer, ResultRouterEventDto } from 'src/dto';
import { Socket, socket } from 'zeromq';

import { Logger } from '../logger';

export class ZeroMQSource {
    private static instance: ZeroMQSource | undefined;
    private socket: Socket | undefined;

    readonly events$ = new Subject<ResultRouterEventDto>();

    static init(rrZmqInput: string): ZeroMQSource {
        try {
            Logger.getInstance().info(`Init ZeroMQSource with ${rrZmqInput}`);
            this.instance = new ZeroMQSource();

            this.instance.socket = this.instance.connect(rrZmqInput);
            Logger.getInstance().info(`Successfully connected to zmq on ${rrZmqInput}`);
            return this.instance;
        } catch (e) {
            Logger.getInstance().error(`Exception occurred connecting to ZeroMQSource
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

        sock.on('message', async (_message: string, image: PngBuffer, imageMeta: Buffer) => {
            try {
                const metaData: MetaDataDto = JSON.parse(imageMeta.toString());
                this.events$.next({ image, metaData } as ResultRouterEventDto);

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

    static getInstance(): ZeroMQSource {
        if (!this.instance) {
            throw new Error('ZeroMQSource not initialized. Please call init first!');
        }
        return this.instance;
    }
}
