import * as bmp from '@vingle/bmp-js';
import { Sema } from 'async-sema';
import * as fs from 'fs';
import * as path from 'path';
import * as sharp from 'sharp';
import { Socket, socket } from 'zeromq/v5-compat';

import { ComponentDataDto, FileWatcherMessage, InputZmqMessage } from '../dto';
import { Logger } from '../logger';
import { castVariableType, createParsingConfig, ParsingConfig } from '../utils/filename-parser';
import { FileProcessor } from './file-processor';

const BUF_BMP = Buffer.from([0x42, 0x4d]); // "BM" file signature

export class ZeroMQService {
    private static instance: ZeroMQService | undefined;
    private socket: Socket | undefined;
    private flwFilesColorMode = '';
    private flwFilesDeleteProcessedEnabled = false;
    private flwFilesStaticCaptureId: string | undefined;
    private flwFilesStaticCaptureIdEnabled = false;
    private flwFilesNameSchemeEnabled = false;
    private flwScaleFactor = 1.0;
    private flwDateFormat: string | undefined;
    private parsingConfig: ParsingConfig = {
        customRegex: /^$/,
        filenameSequence: [],
        typeSequence: [],
    };

    private semaphore = new Sema(1); // Initialize the semaphore with 1 permit

    constructor() {
        FileProcessor.getInstance().events$.subscribe((componentData: ComponentDataDto) => {
            this.processEvent(componentData);
            if (global.gc) {
                // Force garbage collection
                global.gc();
            }
        });
    }

    static init(
        flwZmqOutput: string,
        flwFilesColorMode: string,
        flwFilesDeleteProcessedEnabled: boolean,
        flwFilesNameSchemeEnabled: boolean,
        flwFilesNameScheme: string,
        flwFilesStaticCaptureIdEnabled: boolean,
        flwFilesStaticCaptureId?: string,
        flwScaleFactor = 1.0,
        flwDateFormat = 'yyyymmdd',
    ): ZeroMQService {
        Logger.getInstance().info('Initializing ZMQ service...');
        try {
            this.instance = new ZeroMQService();
            this.instance.socket = this.instance.connect(flwZmqOutput);

            this.instance.flwFilesColorMode = flwFilesColorMode;
            this.instance.flwFilesDeleteProcessedEnabled = flwFilesDeleteProcessedEnabled;
            this.instance.flwFilesNameSchemeEnabled = flwFilesNameSchemeEnabled;
            this.instance.flwScaleFactor = flwScaleFactor;
            this.instance.flwDateFormat = flwDateFormat;
            this.instance.flwFilesStaticCaptureId = flwFilesStaticCaptureId;
            this.instance.flwFilesStaticCaptureIdEnabled = flwFilesStaticCaptureIdEnabled;
            this.instance.parsingConfig = createParsingConfig(flwFilesNameScheme);

            return this.instance;
        } catch (e) {
            Logger.getInstance().error(`Exception occurred connecting to zmq ${e}`);
            throw e;
        }
    }

    private connect(flwZmqOutput: string) {
        const sock = socket('pub');
        try {
            sock.connect(flwZmqOutput);
            Logger.getInstance().info(`Successfully connected to socket on ${flwZmqOutput}`);
        } catch (error) {
            Logger.getInstance().error(
                `Error trying to connect to socket "${flwZmqOutput}", closing socket: ${error}`,
            );
            sock.close();
            throw error;
        }

        return sock;
    }

    private async processEvent(componentData: ComponentDataDto) {
        try {
            this.sendImage(componentData);
        } catch (error) {
            Logger.getInstance().error(`Error processing event: ${error}`);
        }
    }

    private async sendSocketMessage(
        data: Buffer,
        fileWatcherDto: FileWatcherMessage,
    ): Promise<void> {
        try {
            await this.socket?.send([data, JSON.stringify(fileWatcherDto)]);
            Logger.getInstance().info(
                `Published image and metadata to ZMQ: ${JSON.stringify(fileWatcherDto)}`,
            );
        } catch (error) {
            Logger.getInstance().error(`Failed to publish message over ZMQ: ${error}`);
            throw error;
        }
    }

    /**
     * Checks if a file is ready to be processed by ensuring it's fully written to disk.
     * Uses a retry mechanism with exponential backoff.
     * @param filePath Path to the file to check
     * @param maxRetries Maximum number of retries before giving up
     * @param initialDelay Initial delay in ms before first retry
     * @returns Promise that resolves when the file is ready or rejects after max retries
     */
    private async waitForFileReady(
        filePath: string,
        maxRetries = 5,
        initialDelay = 100,
    ): Promise<void> {
        let retries = 0;
        let lastSize = -1;
        let currentSize = 0;
        let delay = initialDelay;

        return new Promise((resolve, reject) => {
            const checkFile = async () => {
                try {
                    // Get file stats
                    const stats = await fs.promises.stat(filePath);
                    currentSize = stats.size;

                    // If file size hasn't changed since last check, it's likely fully written
                    if (lastSize === currentSize && currentSize > 0) {
                        Logger.getInstance().debug(
                            `File ${filePath} is ready for processing (size: ${currentSize} bytes)`,
                        );
                        resolve();
                        return;
                    }

                    // Update last size and check again after delay
                    lastSize = currentSize;

                    if (retries >= maxRetries) {
                        reject(new Error(`File ${filePath} not ready after ${maxRetries} retries`));
                        return;
                    }

                    retries++;
                    delay *= 1.5; // Exponential backoff
                    Logger.getInstance().debug(
                        `File ${filePath} still being written (size: ${currentSize} bytes). Retry ${retries}/${maxRetries} in ${delay}ms`,
                    );
                    setTimeout(checkFile, delay);
                } catch (err) {
                    if (retries >= maxRetries) {
                        reject(new Error(`Error checking file ${filePath}: ${err}`));
                    } else {
                        retries++;
                        delay *= 1.5; // Exponential backoff
                        Logger.getInstance().debug(
                            `Error checking file ${filePath}: ${err}. Retry ${retries}/${maxRetries} in ${delay}ms`,
                        );
                        setTimeout(checkFile, delay);
                    }
                }
            };

            // Start checking
            checkFile();
        });
    }

    private async sendImage(componentData: ComponentDataDto) {
        // Füge eine auffällige Log-Nachricht hinzu
        Logger.getInstance().info(
            '=== LOKALE ENTWICKLUNGSUMGEBUNG AKTIV - DATEI WIRD VERARBEITET ===',
        );

        let imageBuffer: Buffer;
        if (!componentData.imagePath) {
            Logger.getInstance().error('No image path provided!');
            return;
        }

        try {
            // Wait for the file to be fully written before processing
            await this.waitForFileReady(componentData.imagePath);

            // Now read the file after ensuring it's ready
            imageBuffer = fs.readFileSync(componentData.imagePath);
        } catch (error) {
            Logger.getInstance().error(`Error reading file ${componentData.imagePath}: ${error}`);
            return;
        }

        try {
            // sharp doesn't support bitmap,
            // it checks if the file is a bitmap, and if so, the file converted to png
            if (this.isBitmap(imageBuffer)) {
                const begin = Date.now();
                imageBuffer = await this.transformBMPToPNG(imageBuffer);
                Logger.getInstance().debug(
                    `Transforming for '${componentData.imagePath}' BMP to PNG took: ${
                        (Date.now() - begin) / 1000
                    }s`,
                );
            }

            let image = sharp(imageBuffer, { limitInputPixels: 0, unlimited: true });

            if (this.flwFilesColorMode === 'IMAGE_GREY') {
                const begin = Date.now();
                await image.greyscale().toBuffer();
                Logger.getInstance().debug(
                    `Transforming '${componentData.imagePath}' to greyscale took: ${
                        (Date.now() - begin) / 1000
                    }s`,
                );
            }
            if (this.flwScaleFactor !== 1.0) {
                image = await image
                    .metadata()
                    .then(({ width }) =>
                        image.resize(Math.round((width ?? 1) * this.flwScaleFactor)),
                    );
            }

            const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });

            const filename = componentData.imagePath.substring(
                componentData.imagePath.lastIndexOf('/') + 1,
            );

            let metaInformation: InputZmqMessage = {
                componentId: Math.floor(Date.now() / 1000).toString(),
                captureId: 'EMPTY',
                timestamp: Math.floor(Date.now() / 1000),
                componentType: 'EMPTY',
            };

            if (this.flwFilesStaticCaptureIdEnabled && this.flwFilesStaticCaptureId) {
                metaInformation.captureId = this.flwFilesStaticCaptureId;
            }

            if (this.flwFilesNameSchemeEnabled) {
                metaInformation = this.parseMetaFromFilename(filename);
            }

            if (componentData.componentId) {
                metaInformation.componentId = componentData.componentId;
            }
            if (componentData.componentType) {
                metaInformation.componentType = componentData.componentType;
            }

            const fileWatcherDto: FileWatcherMessage = {
                filename,
                cols: info.width,
                rows: info.height,
                channels: info.channels,
                ...metaInformation,
            };
            const sendImageBeginTime = Date.now();
            Logger.getInstance().info(`Sending image '${JSON.stringify(fileWatcherDto)}`);

            await this.semaphore.acquire(); // Acquire the semaphore

            try {
                await this.sendSocketMessage(data, fileWatcherDto);
            } catch (error) {
                Logger.getInstance().error(`Image '${componentData.imagePath}' not sent! ${error}`);
            } finally {
                this.semaphore.release(); // Release the semaphore
            }

            const end = Date.now();
            const timeSpent = (end - sendImageBeginTime) / 1000;

            Logger.getInstance().info(
                `${componentData.imagePath} sent successfully! Overall process time: ${timeSpent}s`,
            );

            if (this.flwFilesDeleteProcessedEnabled && componentData.imagePath) {
                try {
                    fs.unlinkSync(componentData.imagePath);
                } catch (err) {
                    Logger.getInstance().error(
                        `Error deleting file ${componentData.imagePath}: ${err}`,
                    );
                }
            }
        } catch (error) {
            Logger.getInstance().error(
                `Error processing image ${componentData.imagePath}: ${error}`,
            );
        }
    }

    isBitmap(buf: Buffer): boolean {
        // Check buffer length first
        if (buf.length < 2) return false;
        // Compare the first two bytes with BUF_BMP values directly
        return buf[0] === BUF_BMP[0] && buf[1] === BUF_BMP[1];
    }

    async transformBMPToPNG(imageBuffer: Buffer): Promise<Buffer> {
        const sharpInstance = (() => {
            const bitmap = bmp.decode(imageBuffer, true);
            return sharp(bitmap.data, {
                raw: {
                    width: bitmap.width,
                    height: bitmap.height,
                    channels: 4,
                },
                unlimited: true,
                limitInputPixels: 0,
            });
        })();

        return await sharpInstance.png().toBuffer();
    }

    static getInstance(): ZeroMQService {
        if (!this.instance) {
            throw new Error('ZeroMQService not initialized. Please call init first!');
        }
        return this.instance;
    }

    static disconnect(): void {
        this.instance?.socket?.close();
    }

    private parseMetaFromFilename(filename: string): InputZmqMessage {
        const component: InputZmqMessage = {
            componentId: 'EMPTY',
            captureId: 'EMPTY',
            componentType: 'EMPTY',
            timestamp: 0,
        };

        const onlyfilename = path.basename(filename);

        const match = onlyfilename.match(this.parsingConfig.customRegex);

        if (!match) {
            throw new Error(
                `The filename "${filename}" does not match the expected format for extracting metadata!`,
            );
        }

        if (this.flwFilesStaticCaptureIdEnabled && this.flwFilesStaticCaptureId) {
            component['captureId'] = this.flwFilesStaticCaptureId;
        } else if (!this.flwFilesStaticCaptureIdEnabled) {
            component['captureId'] = castVariableType(
                match[this.parsingConfig.filenameSequence.indexOf('captureId') + 1],
                this.parsingConfig.typeSequence[
                    this.parsingConfig.filenameSequence.indexOf('captureId')
                ],
            ) as string | number;
        } else {
            Logger.getInstance().error(JSON.stringify(component));
            throw new Error(`Capture id doesn't exist.`);
        }
        if (this.parsingConfig.filenameSequence.indexOf('componentId') === -1) {
            Logger.getInstance().error("Component id doesn't exist.");
            component['componentId'] = 'EMPTY';
        } else {
            component['componentId'] =
                match[this.parsingConfig.filenameSequence.indexOf('componentId') + 1];
        }

        const timestampLocation = this.parsingConfig.filenameSequence.indexOf('timestamp');
        component['timestamp'] =
            // eslint-disable-next-line ban/ban
            timestampLocation !== -1 ? parseInt(match[timestampLocation + 1], 10) : Date.now();

        // Iterate over filenameSequence and add each part to component
        for (const part of this.parsingConfig.filenameSequence) {
            if (!(part in component) || component[part] === 'EMPTY') {
                // Avoid overwriting existing properties
                const partIndex = this.parsingConfig.filenameSequence.indexOf(part);
                component[part] = castVariableType(
                    match[partIndex + 1],
                    this.parsingConfig.typeSequence[partIndex],
                );
            }
        }

        Logger.getInstance().info(`Parsed metadata from filename: ${JSON.stringify(component)}`);

        return component;
    }

    private stringToDate(date: string) {
        const formatItems = this.flwDateFormat!.toLowerCase();
        const monthIndex = formatItems.indexOf('mm');
        const dayIndex = formatItems.indexOf('dd');
        const yearIndex = formatItems.indexOf('yyyy');
        let month = +date.slice(monthIndex, monthIndex + 2);
        month -= 1;

        return Date.UTC(
            +date.slice(yearIndex, yearIndex + 4),
            month,
            +date.slice(dayIndex, dayIndex + 2),
        );
    }
}
