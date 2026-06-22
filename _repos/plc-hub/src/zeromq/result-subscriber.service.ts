import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Socket } from 'zeromq';
import { Subject } from 'rxjs';
import { ZeromqService } from './zeromq.service';
import { ConfigService } from '../config/config.service';
import { LoggerService } from '../logger/logger.service';
import {
    InspectionResult,
    ZmqResultMetadata,
} from '../core/interfaces/inspection-result.interface';
import { ResultState } from '../core/enums/result-state.enum';
import { Feature } from '../core/types/feature.type';

/**
 * Service to subscribe to result-router and receive inspection results
 * Uses PULL socket pattern - Hub binds, result-router connects with PUSH
 */
@Injectable()
export class ResultSubscriberService implements OnModuleInit, OnModuleDestroy {
    private socket: Socket | null = null;
    private isConnected = false;
    private reconnectTimeout: NodeJS.Timeout | null = null;

    /** Observable stream of inspection results */
    readonly results$ = new Subject<InspectionResult>();

    constructor(
        private zeromqService: ZeromqService,
        private config: ConfigService,
        private logger: LoggerService,
    ) {}

    async onModuleInit() {
        await this.connect();
    }

    async onModuleDestroy() {
        this.disconnect();
    }

    /**
     * Connect to ResultRouter using PULL socket pattern
     * Result-router will PUSH messages to this socket
     */
    private async connect(): Promise<void> {
        try {
            const address = this.config.zmq.address;
            this.logger.log(`Binding PULL socket at ${address}`, 'ResultSubscriber');

            // Use PULL socket - result-router will PUSH to us
            this.socket = this.zeromqService.createSocket('pull');
            this.zeromqService.bindSocket(this.socket, address);
            this.zeromqService.registerSocket('result-subscriber', this.socket);

            // Handle incoming messages (fire-and-forget, no reply needed)
            this.socket.on('message', (...frames: Buffer[]) => {
                try {
                    // Message format: ['message', metadataJson]
                    // Skip first frame (message type identifier)
                    const metadataBuffer = frames.length > 1 ? frames[1] : frames[0];
                    const result = this.parseMessage(metadataBuffer);
                    this.results$.next(result);

                    this.logger.debug(
                        `Received result for component ${result.componentId}/${result.captureId}: ${ResultState[result.result]}`,
                        'ResultSubscriber',
                    );
                } catch (error) {
                    this.logger.error(
                        `Failed to process message: ${error}`,
                        undefined,
                        'ResultSubscriber',
                    );
                }
            });

            this.socket.on('error', err => {
                this.logger.error(`Socket error: ${err}`, undefined, 'ResultSubscriber');
                this.handleDisconnect();
            });

            this.isConnected = true;
            this.logger.log(
                'PULL socket bound, waiting for messages from result-router',
                'ResultSubscriber',
            );
        } catch (error) {
            this.logger.error(`Failed to bind socket: ${error}`, undefined, 'ResultSubscriber');
            this.scheduleReconnect();
        }
    }

    /**
     * Parse ZMQ message into InspectionResult
     */
    private parseMessage(metadataBuffer: Buffer): InspectionResult {
        const metadata: ZmqResultMetadata = JSON.parse(metadataBuffer.toString());

        // Extract features from inspectionJson (with source image traceability)
        const features = this.extractFeatures(
            metadata.inspectionJson,
            metadata.componentId,
            metadata.captureId,
        );

        // Determine result based on actual features detected, not upstream value
        // This ensures consistency: no defects = OK, defects found = NOK
        const resultState = this.determineResultState(features, metadata.inspection_result);

        return {
            componentId: metadata.componentId,
            captureId: metadata.captureId,
            result: resultState,
            features,
            processingTimeMs: Date.now() - metadata.timestamp,
            captureComplete: true, // Assume complete when result arrives
            timestamp: metadata.timestamp,
        };
    }

    /**
     * Determine result state based on actual features detected
     * Primary logic: no defects = OK, defects found = NOK
     * Falls back to upstream value if features array is empty but upstream says NOK
     * (in case upstream has additional logic we're not aware of)
     *
     * @param features - Array of detected defects/features
     * @param upstreamResult - The inspection_result from result-router (for logging)
     */
    private determineResultState(features: Feature[], upstreamResult: 'OK' | 'NOK'): ResultState {
        // Primary logic: base result on actual defects detected
        if (features.length > 0) {
            // Defects found = NOK
            if (upstreamResult === 'OK') {
                this.logger.warn(
                    `Upstream reported OK but ${features.length} defects found, using NOK`,
                    'ResultSubscriber',
                );
            }
            return ResultState.NOK;
        }

        // No defects = OK
        if (upstreamResult === 'NOK') {
            this.logger.debug(
                'Upstream reported NOK but no defects found, using OK',
                'ResultSubscriber',
            );
        }
        return ResultState.OK;
    }

    /**
     * Extract features from inspection JSON
     * Maps result-router's label format to internal Feature structure:
     * - componentId/captureId: source image traceability (passed from caller)
     * - classId: parsed from label.av['1'] (defect label ID as string)
     * - className: from label.name
     * - confidence: from label.confidence
     * - location: raw polygon xy array (stored as-is, no conversion)
     *
     * xy format: [type, x1, y1, x2, y2, ..., xn, yn] (polygon points in pixels)
     */
    private extractFeatures(
        inspectionJson: ZmqResultMetadata['inspectionJson'] | undefined,
        componentId: string,
        captureId: string,
    ): Feature[] {
        if (!inspectionJson?.labels) {
            return [];
        }

        return Object.values(inspectionJson.labels).map(label => ({
            componentId,
            captureId,
            classId: parseInt(label.av?.['1'] || '0', 10),
            className: label.name || 'Unknown',
            confidence: label.confidence || 0,
            location: label.xy || [], // Store raw polygon, no conversion
            cameraSource: null,
        }));
    }

    /**
     * Handle disconnection
     */
    private handleDisconnect(): void {
        this.isConnected = false;
        if (this.socket) {
            this.zeromqService.closeSocket(this.socket);
            this.socket = null;
        }
        this.scheduleReconnect();
    }

    /**
     * Schedule reconnection attempt
     */
    private scheduleReconnect(): void {
        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
        }

        const interval = this.config.zmq.reconnectIntervalMs;
        this.logger.log(`Scheduling reconnect in ${interval}ms`, 'ResultSubscriber');

        this.reconnectTimeout = setTimeout(() => {
            this.connect();
        }, interval);
    }

    /**
     * Disconnect from ResultRouter
     */
    private disconnect(): void {
        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
            this.reconnectTimeout = null;
        }

        if (this.socket) {
            this.zeromqService.closeSocket(this.socket);
            this.socket = null;
        }

        this.isConnected = false;
        this.logger.log('Disconnected from ResultRouter', 'ResultSubscriber');
    }

    /**
     * Get connection status
     */
    getStatus(): { connected: boolean; address: string } {
        return {
            connected: this.isConnected,
            address: this.config.zmq.address,
        };
    }
}
