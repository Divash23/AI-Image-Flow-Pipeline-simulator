import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { ZeroMqService } from '../zeromq/zeromq.service';
import { Socket } from 'zeromq';
import { InputEngineVisionConnectorMessage } from './interfaces/input-engine-vision-connector.interface';
import { UploadImageDto } from './dto/upload-image.dto';
import * as sharp from 'sharp';

@Injectable()
export class ImageService implements OnModuleInit {
    private readonly logger = new Logger(ImageService.name);
    private reqSocket!: Socket;

    constructor(
        private readonly configService: ConfigService,
        private readonly zeroMqService: ZeroMqService,
    ) {}

    onModuleInit(): void {
        this.initializeZeroMqSocket();
    }

    private initializeZeroMqSocket(): void {
        const address = this.configService.zeromq.evcInput;
        this.logger.log(
            `Initializing ZeroMQ PUB socket for EVC, address: "${address}"`,
        );
        try {
            this.reqSocket = this.zeroMqService.createSocket('pub');
            this.zeroMqService.connectSocket(this.reqSocket, address);
            this.logger.log(`ZeroMQ PUB socket connected to EVC at ${address}`);
        } catch (error) {
            this.logger.error('Failed to initialize ZeroMQ socket:', error);
        }
    }

    private generateRandomString(length: number): string {
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += characters.charAt(
                Math.floor(Math.random() * characters.length),
            );
        }
        return result;
    }

    private getFileExtension(filename: string): string {
        const parts = filename.split('.');
        if (parts.length > 1) {
            const extension = parts.pop();
            return extension ? extension.toLowerCase() : 'jpg';
        }
        return 'jpg';
    }

    async sendImageToZeroMq(
        file: Express.Multer.File,
        uploadDto?: UploadImageDto,
    ): Promise<void> {
        this.logger.log('Processing uploaded image for ZeroMQ transmission');

        try {
            // Generate required data - use provided values or generate defaults
            const componentId = uploadDto?.componentId || Date.now().toString();
            const captureId =
                uploadDto?.captureId || this.generateRandomString(6);
            const timestamp = Date.now();
            const componentType =
                uploadDto?.componentType || this.generateRandomString(6);
            const ext = this.getFileExtension(file.originalname);

            // Create filename
            const filename = `${componentId}_${captureId}_${timestamp}_${componentType}.${ext}`;

            this.logger.debug(
                `Using metadata: componentId=${componentId}, captureId=${captureId}, componentType=${componentType}`,
            );

            // Create metadata
            const metadata: InputEngineVisionConnectorMessage = {
                tilePos: [0, 0],
                filename,
                rows: 0, // Will be updated with actual image height
                cols: 0, // Will be updated with actual image width
                channels: 3,
                componentId,
                captureId,
                timestamp,
                componentType,
            };

            let sharpInstance: sharp.Sharp;

            // Check if this is a BMP file that needs special handling
            const isBmp =
                ext.toLowerCase() === 'bmp' &&
                file.buffer.length >= 2 &&
                file.buffer.toString('ascii', 0, 2) === 'BM';

            if (isBmp) {
                this.logger.debug('Processing BMP file with special handling');
                try {
                    const result = this.handleBmpFile(file.buffer);
                    sharpInstance = result.sharpInstance;

                    // Update metadata with dimensions from BMP processing
                    metadata.cols = result.width;
                    metadata.rows = result.height;
                    metadata.channels = result.channels as 3 | 1 | 2 | 4;

                    this.logger.debug(
                        `BMP image dimensions: ${metadata.cols}x${metadata.rows}`,
                    );
                } catch (bmpError) {
                    this.logger.error(
                        'Error processing BMP:',
                        (bmpError as Error).stack,
                    );
                    throw new Error(
                        `Failed to process BMP image: ${(bmpError as Error).message}`,
                    );
                }
            } else {
                // Normal processing for non-BMP images
                sharpInstance = sharp(file.buffer);

                // Get image dimensions
                const imageMetadata = await sharpInstance.metadata();

                if (!imageMetadata.width || !imageMetadata.height) {
                    throw new Error('Failed to extract image dimensions');
                }

                metadata.cols = imageMetadata.width;
                metadata.rows = imageMetadata.height;

                // If we have channels information from Sharp, use it
                if (imageMetadata.channels) {
                    // Make sure it's within our allowed values (1, 2, 3, 4)
                    const channels = imageMetadata.channels as 1 | 2 | 3 | 4;
                    if (channels >= 1 && channels <= 4) {
                        metadata.channels = channels;
                    }
                }
            }

            this.logger.debug(
                `Image dimensions: ${metadata.cols}x${metadata.rows}, channels: ${metadata.channels}`,
            );

            // Convert image to raw pixel data (use existing sharpInstance if we created it for BMP)
            const rawPixelData = await (
                isBmp ? sharpInstance : sharp(file.buffer)
            )
                .raw() // Convert to raw pixel data
                .removeAlpha()
                .toColorspace('srgb') // Convert to RGB format
                .toBuffer({ resolveWithObject: true }); // Get the raw pixel buffer with metadata

            // Ensure metadata is updated with the actual channels from the conversion
            metadata.channels = rawPixelData.info.channels;

            // Create message array with raw pixel data
            const message = [
                rawPixelData.data, // Raw uncompressed image pixels
                JSON.stringify(metadata), // Metadata as JSON string
            ];

            // Send message to ZeroMQ
            await this.zeroMqService.sendMessage(this.reqSocket, message);

            this.logger.debug(`Image sent to ZeroMQ: ${filename}`);
        } catch (error) {
            this.logger.error(
                'Error processing or sending image to ZeroMQ:',
                (error as Error).stack,
            );
            throw new Error(
                `Failed to process or send image: ${(error as Error).message}`,
            );
        }
    }

    /**
     * Handles BMP files by extracting raw data and creating a Sharp instance
     * This is needed because Sharp doesn't natively support some BMP formats
     * @param buffer The buffer containing the BMP file data
     * @returns Object containing Sharp instance and image dimensions
     */
    private handleBmpFile(buffer: Buffer): {
        sharpInstance: sharp.Sharp;
        width: number;
        height: number;
        channels: number;
    } {
        // Create DataView to access bitmap header properties
        const dv = new DataView(
            buffer.buffer,
            buffer.byteOffset,
            buffer.byteLength,
        );

        // Basic BMP validation
        if (dv.getUint16(0, false) !== 0x424d) {
            // 'BM' in ASCII
            throw new Error('Invalid BMP file format');
        }

        // Get bitmap dimensions from header
        const pixelOffset = dv.getUint32(10, true);
        const width = dv.getUint32(18, true);
        const height = dv.getUint32(22, true);

        // Determine color depth and channels
        const bitsPerPixel = dv.getUint16(28, true);
        let channels: number;

        // Determine channels based on bit depth
        if (bitsPerPixel <= 8) {
            // 1, 4, or 8 bits per pixel is typically grayscale
            channels = 1;
            this.logger.debug(
                `Detected grayscale BMP with ${bitsPerPixel} bits per pixel`,
            );
        } else if (bitsPerPixel === 16) {
            // 16-bit images could be RGB555 or RGB565
            channels = 3;
            this.logger.debug('Detected 16-bit BMP, treating as RGB');
        } else if (bitsPerPixel === 24) {
            // Standard RGB
            channels = 3;
            this.logger.debug('Detected standard 24-bit RGB BMP');
        } else if (bitsPerPixel === 32) {
            // RGBA
            channels = 4;
            this.logger.debug('Detected 32-bit RGBA BMP');
        } else {
            // Default to RGB for unknown formats
            channels = 3;
            this.logger.debug(
                `Unrecognized bit depth ${bitsPerPixel}, defaulting to RGB`,
            );
        }

        // Extract raw pixel data
        const pixelData = new Uint8Array(
            buffer.buffer,
            buffer.byteOffset + pixelOffset,
            buffer.length - pixelOffset,
        )
            .reverse()
            .slice(0); // Reverse to fix row order and make a copy

        // Create sharp instance from raw data
        const sharpInstance = sharp(Buffer.from(pixelData), {
            raw: {
                width,
                height,
                channels: channels as 1 | 2 | 3 | 4,
            },
        }).flop();

        // Only add alpha for RGB images
        if (channels === 3) {
            sharpInstance.ensureAlpha();
        }

        return {
            sharpInstance,
            width,
            height,
            channels,
        };
    }
}
