import * as fs from 'fs';
import { Subject } from 'rxjs';
import { Socket, socket } from 'zeromq';

import { ILabelEvent, ManualAnnotationsDto, MetaDataDto, PngBuffer } from '../dto';
import { Logger } from '../logger';
import { ImageSaver } from './image-saver';
import { LocalStorageService } from './local-storage.service';
import { IMAGE_SAVED_CHANNEL, RedisService } from './redis.service';

export class ZeroMQBackendSource {
    private static instance: ZeroMQBackendSource | undefined;
    private socket: Socket | undefined;

    private imsPathStoreLocal: string;
    private imsStoreOriginalFilename: boolean;
    private localStorageService: LocalStorageService;
    readonly UPLevents$ = new Subject<string>();

    private constructor(
        imsZmqBck: string,
        imsPathStoreLocal: string,
        imsStoreOriginalFilename: boolean,
        localStorageService: LocalStorageService,
    ) {
        this.imsPathStoreLocal = imsPathStoreLocal;
        this.imsStoreOriginalFilename = imsStoreOriginalFilename;
        this.localStorageService = localStorageService;

        this.socket = this.connect(imsZmqBck);
        Logger.getInstance().info(`Successfully connected to zmq on ${imsZmqBck}`);
    }

    static async init(
        imsZmqBck: string,
        imsPathStoreLocal: string,
        imsStoreOriginalFilename: boolean,
        localStorageService: LocalStorageService,
    ): Promise<ZeroMQBackendSource> {
        try {
            Logger.getInstance().info(`Initializing ZeroMQBackendSource with ${imsZmqBck}`);
            this.instance = new ZeroMQBackendSource(
                imsZmqBck,
                imsPathStoreLocal,
                imsStoreOriginalFilename,
                localStorageService,
            );

            Logger.getInstance().info('ZeroMQBackendSource initialization completed');

            return this.instance;
        } catch (e) {
            Logger.getInstance().error(
                `Exception occurred connecting to ZeroMQBackendSource: ${e}`,
            );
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

        sock.on('message', async (...frames: Buffer[]) => {
            const logger = Logger.getInstance();
            const messageType = frames[0].toString();
            logger.info(`Received message of type: ${messageType}`);

            try {
                switch (messageType) {
                    case 'ANNOTATION_WITH_IMAGE': {
                        const imageBuffer = frames[1];
                        const parsedPayload = JSON.parse(frames[2].toString());

                        await this.saveImageFromBuffer(
                            imageBuffer,
                            parsedPayload as ManualAnnotationsDto,
                        );
                        await this.handleManualAnnotation(
                            sock,
                            parsedPayload as ManualAnnotationsDto,
                        );
                        break;
                    }
                    case 'ANNOTATION_ONLY': {
                        const parsedPayload = JSON.parse(frames[1].toString());
                        await this.handleManualAnnotation(
                            sock,
                            parsedPayload as ManualAnnotationsDto,
                        );
                        break;
                    }
                    default:
                        throw new Error(`Invalid message type: ${messageType}`);
                }
            } catch (error) {
                const errorMessage = (error as Error).message;
                logger.error(`Failed to parse or process message: ${errorMessage}`);
                await sock.send([
                    '',
                    JSON.stringify({
                        success: false,
                        error: `Failed to process message: ${errorMessage}`,
                    }),
                ]);
            }
        });
        return sock;
    }

    moveImage(manualAnnotationsDto: ManualAnnotationsDto): string {
        const logger = Logger.getInstance();
        logger.info('Starting moveImage function', {
            componentId: manualAnnotationsDto.componentId,
            captureId: manualAnnotationsDto.captureId,
        });

        const filename = this.imsStoreOriginalFilename
            ? manualAnnotationsDto.filename
            : manualAnnotationsDto.storageFilename;
        logger.debug('Determined filename', {
            filename,
            imsStoreOriginalFilename: this.imsStoreOriginalFilename,
        });

        const filePath = this.imsPathStoreLocal;
        logger.debug('File path', { filePath });

        const filenames = this.findFileByFilename(`${filePath}/images`, filename);
        logger.debug('Found filenames', { filenames });

        if (filenames.length !== 1) {
            const errorType = filenames.length > 1 ? 'single copy' : 'not found';
            const errorMessage = `Image with componentId ${manualAnnotationsDto.componentId} and captureId ${manualAnnotationsDto.captureId} must be in a ${errorType}.`;
            logger.error(errorMessage, { filenamesCount: filenames.length });
            throw new Error(errorMessage);
        }

        const extPosition = filename.lastIndexOf('.');
        const baseName = filename.slice(0, extPosition);
        const extension = filename.slice(extPosition);
        logger.debug('Parsed filename', { baseName, extension });

        // Remove the last part of the baseName if it matches the inspection_result
        const inspectionResultSuffix = `_${manualAnnotationsDto.inspection_result}`;
        const newBaseName = baseName.endsWith(inspectionResultSuffix)
            ? baseName.slice(0, -inspectionResultSuffix.length)
            : baseName;
        logger.debug('New base name', { newBaseName });

        // Append the manualInspectionResult
        const manualInspectionResult = manualAnnotationsDto.manualInspectionResult.includes('Ok')
            ? 'MOK'
            : 'MNOK';
        logger.debug('Manual inspection result', { manualInspectionResult });

        const newFilename = `${newBaseName}_${manualInspectionResult}${extension}`;
        logger.info('New filename', { newFilename });

        const imagesDir = `${filePath}/images`;
        const newPath = `${imagesDir}/${newFilename}`;
        logger.info('New file path', { newPath });

        try {
            if (filenames[0] === newPath) {
                // do nothing if source and destination are identical
                logger.info('Source and destination are identical. No action needed.');
            } else {
                fs.renameSync(filenames[0], newPath);
                fs.chmodSync(newPath, '0777');
                logger.debug('File permissions set');
                logger.info(`Image ${newFilename} saved successfully in ${imagesDir}`);
            }

            return newPath;
        } catch (error) {
            logger.error('Error during file operations', {
                error: (error as Error).message,
                stack: (error as Error).stack,
            });
            throw error;
        }
    }

    private findFileByFilename(dir: string, filename: string) {
        const matchFiles = [];
        const files = fs.readdirSync(dir);

        const baseFilename = filename.slice(0, filename.lastIndexOf('_'));

        for (const file of files) {
            if (file.startsWith(baseFilename)) {
                matchFiles.push(`${dir}/${file}`);
            }
        }

        return matchFiles;
    }

    static disconnect(): void {
        this.instance?.socket?.close();
    }

    static getInstance(): ZeroMQBackendSource {
        if (!this.instance) {
            throw new Error('ZeroMQBackendSource not initialized. Please call init first!');
        }
        return this.instance;
    }

    private async handleManualAnnotation(
        sock: Socket,
        manualInspectionResult: ManualAnnotationsDto,
    ): Promise<void> {
        const logger = Logger.getInstance();
        logger.info(`Received Manual Inspection: ${JSON.stringify(manualInspectionResult)}`);

        const labelsMapping = ImageSaver.getInstance().getLabelsMapping();
        const nameToId = Object.fromEntries(
            Object.entries(labelsMapping).map(([id, name]) => [name, Number(id)]),
        );

        const payload: ILabelEvent = {
            isPin: manualInspectionResult.isPin,
            componentId: manualInspectionResult.componentId,
            captureId: manualInspectionResult.captureId,
            labels: (manualInspectionResult.labels || []).map(label => {
                const looked = nameToId[label.defectClass];
                const defectClassId = looked !== undefined && !isNaN(looked) ? looked : undefined;
                return defectClassId !== undefined ? { ...label, defectClassId } : { ...label };
            }),
        };

        logger.debug(`Sending UPL event: ${JSON.stringify(payload)}`);

        this.UPLevents$.next(JSON.stringify(payload));
        await sock.send(['', JSON.stringify({ Result: 'OK' })]);
    }

    /**
     * Saves an image buffer to local storage (for deferred mode).
     * This is called when Backend sends image + labels together.
     */
    private async saveImageFromBuffer(
        imageBuffer: PngBuffer,
        payload: ManualAnnotationsDto,
    ): Promise<void> {
        const logger = Logger.getInstance();
        logger.info(`Saving image from buffer for ${payload.componentId}/${payload.captureId}`);

        // Build metadata in the format expected by LocalStorageService
        const metaData: MetaDataDto = {
            componentId: payload.componentId,
            captureId: payload.captureId,
            filename: payload.filename,
            storageFilename: payload.storageFilename,
            inspection_result: payload.inspection_result,
            timestamp: Date.now(),
            image_type: payload.filename.split('.').pop() || 'png',
            width: 0,
            height: 0,
            channels: 3,
            confidence: 1,
            confidenceThreshold: 0,
            detectedDefectClasses: [],
            inspectionJson: { labels: {} },
        };

        const { filename } = await this.localStorageService.store(imageBuffer, metaData);
        logger.info(`Image saved successfully for ${payload.componentId}/${payload.captureId}`);

        // Publish image:saved event so Backend knows the image is ready
        const filepath = this.localStorageService.getFilePath(filename);
        await RedisService.getInstance().publish(
            IMAGE_SAVED_CHANNEL,
            JSON.stringify({
                componentId: payload.componentId,
                captureId: payload.captureId,
                filepath,
                storageLocation: 'local',
            }),
        );
        logger.debug(`Published image:saved for captureId=${payload.captureId}`);

        // Trigger Uploader notification for manual annotation (deferred mode)
        // This ensures the image is uploaded to cloud after manual annotation
        const UploaderNotificationDto = {
            captureId: payload.captureId,
            componentId: payload.componentId,
            createdAt: metaData.timestamp,
            isManualAnnotation: true, // Bypass upload mode check
        };
        ImageSaver.getInstance().UPLEvents$.next(UploaderNotificationDto);
        logger.info(
            `Triggered Uploader notification for manual annotation: ${payload.componentId}/${payload.captureId}`,
        );
    }
}
