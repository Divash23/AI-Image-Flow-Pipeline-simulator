import * as fs from 'fs';
import * as path from 'path';
import { Subject } from 'rxjs';
import { Socket, SocketTypes } from 'zeromq';

import { getConfiguration } from '../configuration';
import { ImageToDrainEventDto, ImageToEngineEventDto, LabelsInterface } from '../dto';
import { Logger } from '../logger';
import { ZeroMQService } from './zero-mq-service';

export class EngineZmqConnectorService {
    private static instance: EngineZmqConnectorService | undefined;
    readonly events$ = new Subject<ImageToDrainEventDto>();
    private socket: Socket | undefined;
    // Map to correlate message IDs with their callbacks for dealer/router pattern
    private pendingResponses: Map<string, (result: Buffer) => void> = new Map();

    constructor(events: Array<Subject<ImageToEngineEventDto>>) {
        events.map(event =>
            event.subscribe((payload: ImageToEngineEventDto) => this.processEvent(payload)),
        );
    }

    /**
     * Sets up the global message handler for dealer/router mode
     * This should be called after socket initialization
     */
    private setupGlobalMessageHandler() {
        const connectionType = getConfiguration().evcZmqEngineConnectionType || 'req';
        if (connectionType === 'dealer' && this.socket) {
            // Remove any existing message listeners to avoid duplicates
            this.socket.removeAllListeners('message');

            // Set up a single global message handler for all responses
            this.socket.on('message', (...frames: Buffer[]) => {
                try {
                    // Frames: [correlationId, payload]
                    if (frames.length < 2) {
                        Logger.getInstance().error(
                            `Invalid message format: expected at least 2 frames, got ${frames.length}`,
                        );
                        return;
                    }

                    const correlationIdFrame = frames[0];
                    const resultFrame = frames[1];

                    const correlationId = correlationIdFrame.toString();
                    Logger.getInstance().info(
                        `Received message with correlation ID: ${correlationId}`,
                    );

                    // Find the corresponding callback for this correlation ID
                    const callback = this.pendingResponses.get(correlationId);
                    if (callback) {
                        // Call the callback with the result
                        callback(resultFrame);
                        // Remove the callback from the map
                        this.pendingResponses.delete(correlationId);
                    } else {
                        Logger.getInstance().warn(
                            `Received message with unknown correlation ID: ${correlationId}`,
                        );
                    }
                } catch (e) {
                    Logger.getInstance().error(
                        `Error in global message handler: ${(e as Error).message}`,
                    );
                }
            });

            Logger.getInstance().info('Global message handler for dealer socket set up');
        }
    }

    static init(
        evcZmqEngine: string,
        bind: boolean,
        socketType: keyof SocketTypes,
        events: Array<Subject<ImageToEngineEventDto>>,
    ): void {
        this.instance = new EngineZmqConnectorService(events);
        const connectionType = getConfiguration().evcZmqEngineConnectionType || 'req';

        // Use dealer socket for non-blocking batch mode if configured
        const actualSocketType = connectionType === 'dealer' ? 'dealer' : socketType;

        Logger.getInstance().info(
            `Init EngineZmqConnectorService with ${evcZmqEngine} ${bind} ${actualSocketType} (connection type: ${connectionType})`,
        );
        this.instance.socket = ZeroMQService.init(evcZmqEngine, bind, actualSocketType);

        // Setup global message handler for dealer mode
        if (connectionType === 'dealer') {
            this.instance.setupGlobalMessageHandler();
        }

        Logger.getInstance().info(
            `EngineZmqConnectorService successfully connected to zmq on ${evcZmqEngine}`,
        );
    }

    private processEvent(payload: ImageToEngineEventDto) {
        this.sendMessageToEngine(payload);
    }
    private async sendMessageToEngine(payload: ImageToEngineEventDto) {
        let engineInspectionJson: { labels: LabelsInterface } = { labels: {} };

        // The mock was moved before sending to the engine, because the engine simulator produced errors, which breaks the process
        if (getConfiguration().evcEnableMockEngineJson) {
            const existingJson = this.readEngineInspectionJson(payload);
            if (existingJson) {
                Logger.getInstance().info(`JSON mock loaded`);
                engineInspectionJson = existingJson;

                this.events$.next([
                    payload.image,
                    JSON.stringify({
                        ...payload.fileWatcherMessage,
                        inspectionJson: engineInspectionJson,
                        width: payload.fileWatcherMessage.cols,
                        height: payload.fileWatcherMessage.rows,
                    }),
                ]);
                return;
            }
        }

        // Get connection type to determine message handling strategy
        const connectionType = getConfiguration().evcZmqEngineConnectionType || 'req';
        const isDealer = connectionType === 'dealer';

        Logger.getInstance().info(
            `Sending image to engine (connection type: ${connectionType})...`,
        );

        // If using DEALER socket, we need to handle message correlation manually
        if (isDealer) {
            // Generate a correlation ID for this message
            const correlationId = Math.random().toString(36).substring(2, 15);

            // Create a Promise to handle the async response
            const responsePromise = new Promise<Buffer>((resolve, reject) => {
                // Set a timeout to prevent hanging forever
                const timeoutId = setTimeout(() => {
                    if (this.pendingResponses.has(correlationId)) {
                        this.pendingResponses.delete(correlationId);
                        reject(
                            new Error(
                                `Timeout waiting for response with correlation ID: ${correlationId}`,
                            ),
                        );
                    }
                }, 120000);

                // Wrap resolve to clear timeout
                const wrappedResolve = (buf: Buffer) => {
                    clearTimeout(timeoutId);
                    resolve(buf);
                    // remove entry to free memory
                    this.pendingResponses.delete(correlationId);
                };
                this.pendingResponses.set(correlationId, wrappedResolve);

                // Send message with correlation ID
                const messagePayload = [
                    payload.image,
                    Buffer.from(
                        JSON.stringify({
                            ...payload.fileWatcherMessage,
                            correlationId, // Include the correlation ID in the metadata for the engine
                        }),
                        'utf-8',
                    ),
                ];

                this.socket?.send(messagePayload, undefined, (error?: Error) => {
                    if (error) {
                        // Clean up if there was an error sending
                        clearTimeout(timeoutId);
                        this.pendingResponses.delete(correlationId);
                        Logger.getInstance().error(`Image not sent! ${error.message}`);
                        reject(error);
                    } else {
                        Logger.getInstance().info(
                            `Sent successfully to engine with correlation ID: ${correlationId}!`,
                        );
                    }
                });
            });

            // Handle the response
            try {
                const rawResult = await responsePromise;
                Logger.getInstance().info(`Processing result for correlation ID: ${correlationId}`);

                engineInspectionJson = JSON.parse(rawResult.toString());

                if (getConfiguration().evcRecordEngineResults) {
                    Logger.getInstance().info('Saving engine inspection JSON...');
                    this.saveEngineInspectionJson(payload, engineInspectionJson);
                }

                this.events$.next([
                    payload.image,
                    JSON.stringify({
                        ...payload.fileWatcherMessage,
                        inspectionJson: engineInspectionJson,
                        width: payload.fileWatcherMessage.cols,
                        height: payload.fileWatcherMessage.rows,
                    }),
                ]);
            } catch (e) {
                const errorMessage = (e as Error).message;
                engineInspectionJson = { labels: {} };
                Logger.getInstance().error(
                    `Failed to process a message in EngineConnector: ${errorMessage}`,
                );
                throw e;
            }
        } else {
            // Standard REQ/REP pattern (blocking)
            this.socket?.send(
                [payload.image, JSON.stringify(payload.fileWatcherMessage)],
                undefined,
                (error?: Error) => {
                    if (error) Logger.getInstance().error(`Image not sent! ${error.message}`);
                    else Logger.getInstance().info('Sent successfully to engine!');

                    this.socket?.once('message', async (rawResult: Buffer) => {
                        try {
                            Logger.getInstance().info(`Received message from engine`);

                            engineInspectionJson = JSON.parse(rawResult.toString());

                            if (getConfiguration().evcRecordEngineResults) {
                                Logger.getInstance().info('Saving engine inspection JSON...');
                                this.saveEngineInspectionJson(payload, engineInspectionJson);
                            }

                            this.events$.next([
                                payload.image,
                                JSON.stringify({
                                    ...payload.fileWatcherMessage,
                                    inspectionJson: engineInspectionJson,
                                    width: payload.fileWatcherMessage.cols,
                                    height: payload.fileWatcherMessage.rows,
                                }),
                            ]);
                        } catch (e) {
                            const errorMessage = (e as Error).message;
                            engineInspectionJson = { labels: {} };
                            Logger.getInstance().error(
                                `Failed to process a message in EngineConnector: ${errorMessage}`,
                            );
                            throw e;
                        }
                    });
                },
            );
        }
    }

    private getOutputFilename(payload: ImageToEngineEventDto): string {
        const filename = payload.fileWatcherMessage.filename;
        const baseName = path.parse(filename).name;
        if (payload.fileWatcherMessage.tilePos) {
            const [tileX, tileY] = payload.fileWatcherMessage.tilePos.map(String);
            return `${baseName}_${tileX}_${tileY}.json`;
        } else {
            return `${baseName}.json`;
        }
    }

    private saveEngineInspectionJson(
        payload: ImageToEngineEventDto,
        engineInspectionJson: { labels: LabelsInterface },
    ): void {
        const outputDir = '/app/predicted_data';
        const outputFilename = this.getOutputFilename(payload);
        const outputPath = path.join(outputDir, outputFilename);

        try {
            if (!fs.existsSync(outputDir)) {
                fs.mkdirSync(outputDir, { recursive: true });
            }
            fs.writeFileSync(outputPath, JSON.stringify(engineInspectionJson, null, 2));
            Logger.getInstance().info(`Saved engineInspectionJson to ${outputPath}`);
        } catch (error) {
            Logger.getInstance().error(
                `Failed to save engineInspectionJson: ${(error as Error).message}`,
            );
        }
    }

    private readEngineInspectionJson(
        payload: ImageToEngineEventDto,
    ): { labels: LabelsInterface } | null {
        const outputDir = '/app/predicted_data';
        const outputFilename = this.getOutputFilename(payload);
        const outputPath = path.join(outputDir, outputFilename);

        try {
            if (fs.existsSync(outputPath)) {
                const fileContent = fs.readFileSync(outputPath, 'utf-8');
                const jsonContent = JSON.parse(fileContent);
                Logger.getInstance().info(`Read engineInspectionJson from ${outputPath}`);
                return jsonContent;
            } else {
                Logger.getInstance().info(`No existing file found at ${outputPath}`);
                return null;
            }
        } catch (error) {
            Logger.getInstance().error(
                `Failed to read engineInspectionJson: ${(error as Error).message}`,
            );
            return null;
        }
    }

    static getInstance(): EngineZmqConnectorService {
        if (!this.instance) {
            throw new Error('EngineZmqConnectorService not initialized. Please call init first!');
        }
        return this.instance;
    }

    static disconnect(): void {
        this.instance?.socket?.close();
    }
}
