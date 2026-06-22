import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Socket } from 'zeromq';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';
import { ZeromqService } from '../zeromq/zeromq.service';

/**
 * Request payload for recipe loading
 */
export interface RecipeLoadRequest {
    recipeId: string;
    triggerUid: string;
}

/**
 * Response from Post-Processor for recipe loading
 */
export interface RecipeLoadResponse {
    status: 'ok' | 'error';
    sequenceName?: string;
    triggerUid?: string;
    error?: string;
}

/**
 * ZMQ REQ client for recipe requests to Post-Processor
 * Sends recipe load requests and waits for confirmation before triggering cameras
 */
@Injectable()
export class RecipeClientService implements OnModuleInit, OnModuleDestroy {
    private socket!: Socket;
    private isConnected = false;

    constructor(
        private readonly configService: ConfigService,
        private readonly logger: LoggerService,
        private readonly zeromqService: ZeromqService,
    ) {}

    async onModuleInit() {
        const endpoint = this.configService.postProcessor.recipeEndpoint;

        this.socket = this.zeromqService.createSocket('req');
        this.zeromqService.connectSocket(this.socket, endpoint);
        this.zeromqService.registerSocket('recipe-client', this.socket);

        this.isConnected = true;
        this.logger.log(
            `Recipe client connected to Post-Processor at ${endpoint}`,
            'RecipeClientService',
        );
    }

    async onModuleDestroy() {
        if (this.socket) {
            this.zeromqService.closeSocket(this.socket);
            this.isConnected = false;
            this.logger.log('Recipe client socket closed', 'RecipeClientService');
        }
    }

    /**
     * Load a recipe in the Post-Processor
     * Sends ZMQ REQ and waits for REP with timeout
     *
     * @param recipeId - The recipe ID to load
     * @param triggerUid - Unique identifier for this trigger
     * @returns Promise resolving to the response from Post-Processor
     */
    async loadRecipe(recipeId: string, triggerUid: string): Promise<RecipeLoadResponse> {
        if (!this.isConnected) {
            return {
                status: 'error',
                error: 'Recipe client not connected',
            };
        }

        const request: RecipeLoadRequest = { recipeId, triggerUid };
        const timeoutMs = this.configService.postProcessor.timeoutMs;

        this.logger.debug(
            `Sending recipe request: recipeId=${recipeId}, triggerUid=${triggerUid}`,
            'RecipeClientService',
        );

        return new Promise(resolve => {
            const timeout = setTimeout(() => {
                this.logger.error(
                    `Recipe request timeout after ${timeoutMs}ms: recipeId=${recipeId}`,
                    undefined,
                    'RecipeClientService',
                );
                resolve({
                    status: 'error',
                    error: `Recipe request timeout after ${timeoutMs}ms`,
                });
            }, timeoutMs);

            // Set up one-time message handler
            this.socket.once('message', (data: Buffer) => {
                clearTimeout(timeout);

                try {
                    const response = JSON.parse(data.toString()) as RecipeLoadResponse;
                    this.logger.debug(
                        `Recipe response received: status=${response.status}, sequenceName=${response.sequenceName}`,
                        'RecipeClientService',
                    );
                    resolve(response);
                } catch (error) {
                    this.logger.error(
                        `Invalid response from Post-Processor: ${error}`,
                        undefined,
                        'RecipeClientService',
                    );
                    resolve({
                        status: 'error',
                        error: 'Invalid response from Post-Processor',
                    });
                }
            });

            // Send the request: ['recipe', JSON.stringify(request)]
            this.socket.send(['recipe', JSON.stringify(request)]);
        });
    }

    /**
     * Check if the client is connected
     */
    isReady(): boolean {
        return this.isConnected;
    }
}
