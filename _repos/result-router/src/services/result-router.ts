import { hrtime } from 'process';
import { Subject } from 'rxjs';

import {
    BackendEventDto,
    BinaryBuffer,
    ImageSaverEventDto,
    MetaDataDto,
    PLCHubEventDto,
    PngBuffer,
    ResultRouterEventDto,
    TCPResultPusherEventDto,
} from '../dto';
import { Logger } from '../logger';
import { SocketType, ZeroMQDrain } from './zero-mq-drain';
import { ZeroMQSource } from './zero-mq-source';

import sharp = require('sharp');

export class ResultRouter {
    private static instance: ResultRouter | undefined;
    private rrRescaleFactor = 1;
    private rrPngQuality = 80;
    private rrPngPalette = true;
    private rrImageType = 'png';
    private rrCaptureIdsMapping: Record<string, string> = {};

    readonly BCKEvents$ = new Subject<BackendEventDto>();
    readonly IMSEvents$ = new Subject<ImageSaverEventDto>();
    readonly TRPEvents$ = new Subject<TCPResultPusherEventDto>();
    readonly HUBEvents$ = new Subject<PLCHubEventDto>();

    private constructor() {
        ZeroMQSource.getInstance().events$.subscribe((payload: ResultRouterEventDto) => {
            this.processEvent(payload);
        });
    }

    static init(
        rrSharpThreads: number,
        rrRescaleFactor: number,
        rrPngQuality: number,
        rrPngPalette: boolean,
        rrImageType: string,
        rrCaptureIdsMapping: Record<string, string> = {},
    ): void {
        if (!this.instance) {
            this.instance = new ResultRouter();
            this.instance.rrRescaleFactor = rrRescaleFactor;
            this.instance.rrPngQuality = rrPngQuality;
            this.instance.rrPngPalette = rrPngPalette;
            this.instance.rrImageType = rrImageType;
            this.instance.rrCaptureIdsMapping = rrCaptureIdsMapping;

            sharp.concurrency(rrSharpThreads);

            Logger.getInstance().info('ResultRouter successfully initialized.');
            return;
        } else {
            Logger.getInstance().warn(
                'ResultRouter is already initialized. Kept instance but reset operation mode.',
            );
        }
    }

    addSubscriber<T>(
        address: string,
        subject: Subject<T>,
        socketType: SocketType = 'req',
    ): ZeroMQDrain<T> {
        return new ZeroMQDrain<T>(address, subject, socketType);
    }

    async encodeImage(
        image: BinaryBuffer,
        metaData: MetaDataDto,
        resizeFactor = 1.0,
    ): Promise<PngBuffer> {
        let sharpImage = sharp(image, {
            raw: {
                width: metaData.width,
                height: metaData.height,
                channels: metaData.channels,
            },
        });
        metaData.originalWidth = metaData.width;
        metaData.originalHeight = metaData.height;

        if (resizeFactor !== 1) {
            const resizedWidth = Math.floor(this.rrRescaleFactor * metaData.width);
            sharpImage = sharpImage.resize(resizedWidth);
            Logger.getInstance().debug(
                `Rescaled ${metaData.componentId} to width ${resizedWidth} from ${metaData.width} with factor ${resizeFactor}`,
            );
            metaData.width = resizedWidth;
            metaData.height = Math.floor(metaData.height * this.rrRescaleFactor);
        }
        // RR_PNG_QUALITY: 100 = full quality (no compression), 0 = fully compressed
        const pngCompressionLevel = Math.round(((100 - this.rrPngQuality) * 9) / 100);
        switch (this.rrImageType) {
            case 'png': {
                const pngOptions: sharp.PngOptions = {
                    compressionLevel: pngCompressionLevel,
                    palette: this.rrPngPalette,
                };
                if (this.rrPngPalette) {
                    pngOptions.quality = this.rrPngQuality;
                }
                return await sharpImage.png(pngOptions).toBuffer();
            }
            case 'jpeg':
                return await sharpImage.jpeg({ quality: this.rrPngQuality }).toBuffer();
            default: {
                const pngOptions: sharp.PngOptions = {
                    compressionLevel: pngCompressionLevel,
                    palette: this.rrPngPalette,
                };
                if (this.rrPngPalette) {
                    pngOptions.quality = this.rrPngQuality;
                }
                return await sharpImage.png(pngOptions).toBuffer();
            }
        }
    }

    async processEvent(payload: ResultRouterEventDto): Promise<void> {
        const image: BinaryBuffer = payload.image;
        const metaData: MetaDataDto = payload.metaData;
        metaData.image_type = this.rrImageType;

        // Map captureId if it exists in the mapping
        if (metaData.captureId && this.rrCaptureIdsMapping[metaData.captureId]) {
            const originalCaptureId = metaData.captureId;
            metaData.captureId = this.rrCaptureIdsMapping[originalCaptureId];
            Logger.getInstance().debug(
                `Mapped captureId from ${originalCaptureId} to ${metaData.captureId}`,
            );
        }

        const metaDataResized = metaData;
        let start = hrtime();

        const imageBuffer: PngBuffer = await this.encodeImage(image, metaData);

        let t = hrtime(start);
        t[1] = t[1] / 1000000;

        Logger.getInstance().debug(`Rescale took ${t[0] * 1000 + t[1]} ms`);
        let imageBufferResized;
        if (this.rrRescaleFactor !== 1) {
            start = hrtime();

            imageBufferResized = await this.encodeImage(image, metaData, this.rrRescaleFactor);

            t = hrtime(start);
            t[1] = t[1] / 1000000;
            Logger.getInstance().debug(`Rescale took ${t[0] * 1000 + t[1]} ms`);

            if (metaDataResized.inspectionJson?.labels) {
                Object.keys(metaDataResized!.inspectionJson!.labels!).forEach(key => {
                    let counter = 0;

                    metaDataResized.inspectionJson.labels![key].xy =
                        metaDataResized.inspectionJson.labels![key].xy.map((value: number) => {
                            if (counter > 0) {
                                return value * this.rrRescaleFactor;
                            }
                            counter++;
                            return value;
                        });
                });
            }
        } else {
            imageBufferResized = imageBuffer;
        }
        this.BCKEvents$.next(['BCK', imageBufferResized, metaDataResized]);
        this.IMSEvents$.next(['IMS', imageBuffer, metaData]);
        this.TRPEvents$.next(['TRP', metaData]);
        this.HUBEvents$.next(['HUB', metaData]);
    }

    static getInstance(): ResultRouter {
        if (!this.instance) {
            throw new Error('ResultRouter not initialized. Please call init first!');
        }
        return this.instance;
    }
}
