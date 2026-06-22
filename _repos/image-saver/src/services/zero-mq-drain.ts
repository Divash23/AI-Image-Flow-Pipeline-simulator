import * as fs from 'fs';
import { dirname } from 'path';
import { Socket, socket } from 'zeromq';

import { ILabelEvent, UploaderNotificationDto } from '../dto';
import { Logger } from '../logger';
import { ImageSaver } from './image-saver';
import { RedisService } from './redis.service';
import { ZeroMQBackendSource } from './zero-mq-backend-source';

const REDIS_KEY_UPLOAD_MODE = 'mst:settings:upload-mode';
const REDIS_CHANNEL_UPLOAD_MODE = 'mst:config:upload-mode';

type UploadMode = 'instant' | 'deferred';

export class ZeroMQDrain {
    private static instance: ZeroMQDrain | undefined;
    private socket: Socket | undefined;
    private uploadMode: UploadMode = 'instant';
    private imsPathStoreUpl!: string;

    constructor() {
        ImageSaver.getInstance().UPLEvents$.subscribe((payload: UploaderNotificationDto) =>
            this.notifyUploader(payload),
        );
        ZeroMQBackendSource.getInstance().UPLevents$.subscribe((payload: string) =>
            this.processManualAnnotationEvent(payload),
        );
        ImageSaver.getInstance().UPLLabelEvents$.subscribe((payload: ILabelEvent) =>
            this.sendLabelToUploader(payload),
        );

        this.setupUploadMode();
    }

    private async setupUploadMode(): Promise<void> {
        try {
            const redisService = RedisService.getInstance();

            // Get initial upload mode from Redis
            const savedMode = await redisService.get(REDIS_KEY_UPLOAD_MODE);
            if (savedMode) {
                this.uploadMode = savedMode as UploadMode;
                Logger.getInstance().info(`[ZeroMQDrain] Upload mode loaded: ${this.uploadMode}`);
            }

            // Subscribe to upload mode changes
            await redisService.subscribe(REDIS_CHANNEL_UPLOAD_MODE, async (message: string) => {
                this.uploadMode = message as UploadMode;
                Logger.getInstance().info(`[ZeroMQDrain] Upload mode updated to: ${message}`);
            });
        } catch (error) {
            Logger.getInstance().error('[ZeroMQDrain] Error setting up upload mode', error);
        }
    }

    static init(imsZmqUpl: string, imsPathStoreUpl: string): void {
        if (!this.instance) {
            this.instance = new ZeroMQDrain();
            this.instance.socket = this.instance.connect(imsZmqUpl);
            this.instance.imsPathStoreUpl = imsPathStoreUpl;
            Logger.getInstance().info(`ZeroMQDrain successfully connected to UPL on ${imsZmqUpl}`);
        } else {
            Logger.getInstance().warn(
                `ZeroMQDrain is already initialized. Ignored attempt to connect to UPL on ${imsZmqUpl}.`,
            );
        }
    }

    private connect(address: string): Socket {
        try {
            const sock = socket('pub');
            sock.connect(address);
            return sock;
        } catch (e) {
            Logger.getInstance().error(`Exception occurred connecting '${address}' to zmq: ${e}`);
            throw e;
        }
    }

    private getLabelDirectory(componentId: string): string {
        return `${this.imsPathStoreUpl}/labels/${componentId}`;
    }

    private async writeLabelJson(payload: ILabelEvent): Promise<void> {
        try {
            const dir = this.getLabelDirectory(payload.componentId);

            // Determine label type and use appropriate filename
            const labelType = payload.labels[0]?.type === 1 ? 'manual' : 'ai';
            const jsonPath = `${dir}/${payload.captureId}_labels_${labelType}.json`;

            // Ensure directory exists
            fs.mkdirSync(dirname(jsonPath), { recursive: true });

            // Write JSON
            fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2));
            fs.chmodSync(jsonPath, '0777');

            Logger.getInstance().info(`Label JSON written: ${jsonPath} (${labelType})`);
        } catch (error) {
            // Log error but don't throw - ZMQ should still work (dual-mode safety)
            Logger.getInstance().error(
                `Failed to write label JSON for ${payload.captureId}:`,
                error,
            );
        }
    }

    private async sendLabelToUploader(payload: ILabelEvent): Promise<void> {
        // Write JSON sidecar file - will be picked up by uploader's filesystem watcher
        await this.writeLabelJson(payload);
        Logger.getInstance().info(`Label JSON written for filesystem watcher pickup`);
    }

    private async notifyUploader(payload: UploaderNotificationDto): Promise<void> {
        // In deferred mode, skip automatic upload to Uploader
        // But always allow manual annotation uploads (isManualAnnotation flag)
        if (this.uploadMode === 'deferred' && !payload.isManualAnnotation) {
            Logger.getInstance().debug(
                `[ZeroMQDrain] Skipping Uploader notification (upload mode: deferred) for ${payload.componentId}/${payload.captureId}`,
            );
            return;
        }

        // Send via ZMQ
        this.socket?.send(['image', JSON.stringify(payload)]); // payload: { captureId, componentId, createdAt }
        Logger.getInstance().info(`Message successfully sent to Uploader!`);
    }

    private async processManualAnnotationEvent(data: string): Promise<void> {
        // Parse and write JSON sidecar file - will be picked up by uploader's filesystem watcher
        try {
            const payload: ILabelEvent = JSON.parse(data);
            await this.writeLabelJson(payload);
            Logger.getInstance().info(
                `Manual annotation JSON written for filesystem watcher pickup`,
            );
        } catch (error) {
            Logger.getInstance().error(`Failed to parse manual annotation event:`, error);
        }
    }

    static getInstance(): ZeroMQDrain {
        if (!this.instance) {
            throw new Error('ZeroMQDrain not initialized. Please call init first!');
        }
        return this.instance;
    }

    static disconnect(): void {
        this.instance?.socket?.close();
    }
}
