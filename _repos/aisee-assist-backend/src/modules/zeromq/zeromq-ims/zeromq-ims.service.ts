import {
    Injectable,
    Logger,
    OnModuleDestroy,
    OnModuleInit,
} from '@nestjs/common';
import { Socket } from 'zeromq';
import { ConfigService } from '../../config/config.service';
import { ZeroMqService } from '../zeromq.service';
import { ManualAnnotationsDto } from '../../manual-inspection/dto/manual-annotations.dto';

// ZeroMQ configuration message interfaces
export interface ZeroMQConfigRequest {
    action: 'GET' | 'SET';
    key: string;
    value?: boolean;
}

export interface ZeroMQConfigResponse {
    success: boolean;
    key: string;
    value: boolean;
    error?: string;
}

@Injectable()
export class ZeroMqImsService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(ZeroMqImsService.name);
    private socket: Socket | undefined;

    constructor(
        private readonly configService: ConfigService,
        private readonly zeromqService: ZeroMqService,
    ) {}

    async onModuleInit() {
        const imsAddress = this.configService.BCK_ZMQ_IMS;
        if (!imsAddress) {
            throw new Error('ZeroMQ IMS address not configured (BCK_ZMQ_IMS)');
        }

        try {
            this.socket = this.zeromqService.createSocket('req');
            this.zeromqService.connectSocket(this.socket, imsAddress);
            this.logger.log(`Successfully connected to IMS on ${imsAddress}`);
        } catch (error) {
            this.logger.error(`Failed to connect to IMS: ${error}`);
            throw error;
        }
    }

    onModuleDestroy() {
        this.disconnect();
    }

    async sendToIms(payload: ManualAnnotationsDto): Promise<void> {
        if (!this.socket) {
            throw new Error('ZeroMQ socket not initialized');
        }

        try {
            this.logger.log(
                `Sending Manual Inspection to IMS: ${JSON.stringify(payload)}`,
            );
            await this.zeromqService.sendMessage(this.socket, [
                'ANNOTATION_ONLY',
                JSON.stringify(payload),
            ]);
            this.logger.log('Message successfully sent to IMS!');
        } catch (error) {
            this.logger.error('Failed to send message to IMS:', error);
            throw error;
        }
    }

    /**
     * Sends image buffer + labels to IMS (for deferred upload mode).
     * Uses 3-frame message: ['ANNOTATION_WITH_IMAGE', imageBuffer, metadataJSON]
     */
    async sendImageAndLabelsToIms(
        imageBuffer: Buffer,
        payload: ManualAnnotationsDto,
    ): Promise<void> {
        if (!this.socket) {
            throw new Error('ZeroMQ socket not initialized');
        }

        try {
            this.logger.log(
                `Sending image + labels to IMS for ${payload.componentId}/${payload.captureId}`,
            );
            await this.zeromqService.sendMessage(this.socket, [
                'ANNOTATION_WITH_IMAGE',
                imageBuffer,
                JSON.stringify(payload),
            ]);
            this.logger.log('Image + labels successfully sent to IMS!');
        } catch (error) {
            this.logger.error('Failed to send image + labels to IMS:', error);
            throw error;
        }
    }

    /**
     * Send a configuration message to image-saver and wait for response
     */
    async sendConfigToIms(
        request: ZeroMQConfigRequest,
    ): Promise<ZeroMQConfigResponse> {
        if (!this.socket) {
            throw new Error('ZeroMQ socket not initialized');
        }

        try {
            const payload = {
                action: request.action,
                key: request.key,
                ...(request.value !== undefined && { value: request.value }),
            };

            this.logger.debug(
                `Sending config message to IMS: ${JSON.stringify(payload)}`,
            );

            // Send the configuration message
            await this.zeromqService.sendMessage(this.socket, [
                '',
                JSON.stringify(payload),
            ]);

            // Wait for response using event listeners (REQ-REP pattern)
            const response = await Promise.race([
                new Promise<ZeroMQConfigResponse>((resolve, reject) => {
                    const messageHandler = (...frames: Buffer[]) => {
                        try {
                            // Remove the listener to prevent memory leaks
                            this.socket!.off('message', messageHandler);
                            this.socket!.off('error', errorHandler);

                            // Debug logging for received frames
                            this.logger.debug(
                                `Received ${frames.length} frames`,
                            );
                            frames.forEach((frame: Buffer, index: number) => {
                                this.logger.debug(
                                    `Frame ${index}: ${frame?.toString() || 'undefined'}`,
                                );
                            });

                            // Parse the response (expecting JSON in the second frame or first frame)
                            const responseMessage =
                                frames[1]?.toString() || frames[0]?.toString();
                            this.logger.debug(
                                `Received response from IMS: ${responseMessage}`,
                            );

                            if (!responseMessage) {
                                reject(
                                    new Error(
                                        'Received empty response from IMS',
                                    ),
                                );
                                return;
                            }

                            const parsedResponse: ZeroMQConfigResponse =
                                JSON.parse(responseMessage);
                            resolve(parsedResponse);
                        } catch (error) {
                            reject(
                                new Error(
                                    `Failed to parse IMS response: ${error}`,
                                ),
                            );
                        }
                    };

                    const errorHandler = (error: Error) => {
                        // Remove the listener to prevent memory leaks
                        this.socket!.off('message', messageHandler);
                        this.socket!.off('error', errorHandler);
                        reject(error);
                    };

                    // Use once to ensure we only handle one response
                    this.socket!.once('message', messageHandler);
                    this.socket!.once('error', errorHandler);
                }),
                new Promise<never>((_, reject) =>
                    setTimeout(
                        () =>
                            reject(
                                new Error(
                                    'Configuration request timeout after 5s',
                                ),
                            ),
                        5000,
                    ),
                ),
            ]);

            return response;
        } catch (error) {
            this.logger.error('Failed to send config message to IMS:', error);
            throw error;
        }
    }

    private disconnect(): void {
        if (this.socket) {
            this.zeromqService.closeSocket(this.socket);
            this.socket = undefined;
            this.logger.log('Disconnected from IMS');
        }
    }
}
