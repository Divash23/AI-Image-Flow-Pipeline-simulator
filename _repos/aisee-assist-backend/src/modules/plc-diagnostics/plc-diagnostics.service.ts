import {
    Injectable,
    Logger,
    NotFoundException,
    BadRequestException,
    OnModuleInit,
    OnModuleDestroy,
    Inject,
    forwardRef,
} from '@nestjs/common';
import {
    PlcConfigurationDto,
    SignalConfig,
    ForceSignalDto,
} from './dto/plc-config.dto';
import { ConfigService } from '../config/config.service';
import { ZeroMqService } from '../zeromq/zeromq.service';
import { PlcDiagnosticsTrafficGateway } from './plc-diagnostics-traffic.gateway';
import { Socket } from 'zeromq';
import * as fs from 'fs';

@Injectable()
export class PlcDiagnosticsService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PlcDiagnosticsService.name);
    private forceModeEnabled = false;
    private forcedSignals: Map<string, boolean | number | string> = new Map();
    private signalStates: Map<string, boolean | number | string> = new Map();

    // ZeroMQ sockets for PLC Hub communication
    private hubCommandSocket: Socket | null = null; // REQ socket for sending force commands
    private hubStateSocket: Socket | null = null; // SUB socket for receiving signal state updates

    // Connection status tracking
    private isCommandSocketConnected = false;
    private isStateSocketConnected = false;
    private lastMessageReceivedAt: Date | null = null;

    /**
     * Get PLC configuration from customer_signals.json
     * Uses a single specific path: /app/config/customer_signals.json
     * This file can be overwritten via Docker volume mount
     */
    async getConfiguration(): Promise<PlcConfigurationDto> {
        try {
            // Single specific path for customer_signals.json
            // Path: /app/config/customer_signals.json (can be overwritten via Docker volume)
            const configPath = '/app/config/customer_signals.json';

            let configData: any = null;
            if (fs.existsSync(configPath)) {
                try {
                    const fileContent = fs.readFileSync(configPath, 'utf-8');
                    configData = JSON.parse(fileContent);
                    this.logger.log(
                        `Loaded PLC configuration from ${configPath}`,
                    );
                } catch (error) {
                    this.logger.error(
                        `Failed to parse ${configPath}: ${error}`,
                    );
                    throw error;
                }
            } else {
                // If no config file found, return default structure
                this.logger.warn(
                    `No customer_signals.json found at ${configPath}, returning default configuration`,
                );
                return {
                    signals: [],
                    connected: false,
                    protocol: 'unknown',
                };
            }

            // Parse signals from config
            const signals: SignalConfig[] = [];
            if (configData.signals && Array.isArray(configData.signals)) {
                signals.push(...configData.signals);
            }

            // Determine connection status dynamically
            // Connected if both sockets are connected
            const isConnected =
                this.isCommandSocketConnected &&
                this.isStateSocketConnected &&
                (!this.lastMessageReceivedAt || this.hasRecentActivity());

            return {
                signals,
                connected: isConnected,
                protocol: configData.protocol ?? 'unknown',
            };
        } catch (error) {
            this.logger.error(`Error loading PLC configuration: ${error}`);
            throw new NotFoundException('Failed to load PLC configuration');
        }
    }

    /**
     * Get current signal states
     */
    getSignalStates(): Map<string, boolean | number | string> {
        return new Map(this.signalStates);
    }

    /**
     * Update signal state (called by PLC Hub microservice or simulation)
     */
    updateSignalState(
        signalName: string,
        value: boolean | number | string,
    ): void {
        this.signalStates.set(signalName, value);
    }

    /**
     * Enable/disable force mode
     */
    async setForceMode(enabled: boolean): Promise<void> {
        this.forceModeEnabled = enabled;
        if (!enabled) {
            this.forcedSignals.clear();
            // Send clear command to PLC Hub to remove all forced signal states
            await this.sendClearForcedSignalsCommand();
        }
        this.logger.log(`Force mode ${enabled ? 'enabled' : 'disabled'}`);
    }

    /**
     * Check if force mode is enabled
     */
    isForceModeEnabled(): boolean {
        return this.forceModeEnabled;
    }

    constructor(
        private readonly configService: ConfigService,
        private readonly zeroMqService: ZeroMqService,
        @Inject(forwardRef(() => PlcDiagnosticsTrafficGateway))
        private readonly trafficGateway: PlcDiagnosticsTrafficGateway,
    ) {}

    /**
     * Initialize ZeroMQ connections to PLC Hub
     */
    async onModuleInit() {
        const hubCommandAddress = this.configService.zeromq.hubCommand;
        const hubStateAddress = this.configService.zeromq.hubState;

        this.logger.log(
            `Initializing PLC Hub connections - Command: ${hubCommandAddress || 'not configured'}, State: ${hubStateAddress || 'not configured'}`,
        );

        // Initialize REQ socket for sending force commands to PLC Hub
        if (hubCommandAddress) {
            try {
                this.hubCommandSocket = this.zeroMqService.createSocket('req');
                this.zeroMqService.connectSocket(
                    this.hubCommandSocket,
                    hubCommandAddress,
                );
                this.isCommandSocketConnected = true;
                this.logger.log(
                    `Attempting connection to PLC Hub command endpoint: ${hubCommandAddress}`,
                );

                // Track connection errors
                this.hubCommandSocket.on('error', error => {
                    this.logger.warn(`PLC Hub command socket error: ${error}`);
                    this.isCommandSocketConnected = false;
                });
            } catch (error) {
                this.logger.error(
                    `Failed to create/connect PLC Hub command socket: ${error}`,
                );
                this.isCommandSocketConnected = false;
            }
        } else {
            this.logger.warn(
                'PLC Hub command address not configured (BCK_ZMQ_HUB_COMMAND)',
            );
        }

        // Initialize SUB socket for receiving signal state updates from PLC Hub
        if (hubStateAddress) {
            try {
                this.hubStateSocket = this.zeroMqService.createSocket('sub');
                this.hubStateSocket.subscribe(''); // Subscribe to all messages
                this.zeroMqService.connectSocket(
                    this.hubStateSocket,
                    hubStateAddress,
                );
                this.isStateSocketConnected = true;
                this.logger.log(
                    `Attempting connection to PLC Hub state endpoint: ${hubStateAddress}`,
                );

                // Listen for signal state updates
                this.hubStateSocket.on('message', (...frames: Buffer[]) => {
                    try {
                        // Update last message timestamp to track activity
                        this.lastMessageReceivedAt = new Date();

                        // ZeroMQ PUB/SUB sends frames: [topic] [message]
                        let messageFrame: Buffer | undefined;

                        if (frames.length === 1) {
                            // Only one frame - this is the message
                            messageFrame = frames[0];
                        } else if (frames.length >= 2) {
                            // Multiple frames - first is topic, second is message
                            messageFrame = frames[1];
                        }

                        if (!messageFrame) {
                            this.logger.warn(
                                'Received empty message from PLC Hub state socket',
                            );
                            return;
                        }

                        const messageStr = messageFrame.toString();
                        if (!messageStr || messageStr.trim() === '') {
                            this.logger.warn(
                                'Received empty message string from PLC Hub',
                            );
                            return;
                        }

                        const data = JSON.parse(messageStr);
                        if (data.signalName && data.value !== undefined) {
                            this.updateSignalState(data.signalName, data.value);
                            // Emit to WebSocket clients
                            this.trafficGateway.emitSignalStateUpdate(
                                data.signalName,
                                data.value,
                            );

                            // Emit traffic event
                            this.trafficGateway.emitTrafficEvent({
                                timestamp: new Date().toISOString(),
                                direction: 'RX',
                                signalName: data.signalName,
                                value: data.value,
                            });
                        }
                    } catch (error) {
                        this.logger.error(
                            `Failed to parse signal state update: ${error}`,
                        );
                    }
                });

                // Track connection errors
                this.hubStateSocket.on('error', error => {
                    this.logger.warn(`PLC Hub state socket error: ${error}`);
                    this.isStateSocketConnected = false;
                });
            } catch (error) {
                this.logger.error(
                    `Failed to create/connect PLC Hub state socket: ${error}`,
                );
                this.isStateSocketConnected = false;
            }
        } else {
            this.logger.warn(
                'PLC Hub state address not configured (BCK_ZMQ_HUB_STATE)',
            );
        }

        // Log final connection status
        this.logger.log(
            `PLC Hub connection status - Command: ${this.isCommandSocketConnected ? 'connected' : 'disconnected'}, State: ${this.isStateSocketConnected ? 'connected' : 'disconnected'}`,
        );
    }

    /**
     * Clean up ZeroMQ connections
     */
    async onModuleDestroy() {
        if (this.hubCommandSocket) {
            this.zeroMqService.closeSocket(this.hubCommandSocket);
            this.hubCommandSocket = null;
            this.isCommandSocketConnected = false;
        }
        if (this.hubStateSocket) {
            this.zeroMqService.closeSocket(this.hubStateSocket);
            this.hubStateSocket = null;
            this.isStateSocketConnected = false;
        }
    }

    /**
     * Force a signal value (override PLC output)
     */
    async forceSignal(dto: ForceSignalDto): Promise<void> {
        if (!this.forceModeEnabled) {
            throw new BadRequestException('Force mode is not enabled');
        }

        this.forcedSignals.set(dto.signalName, dto.value);
        this.signalStates.set(dto.signalName, dto.value);
        this.logger.log(`Forced signal ${dto.signalName} to ${dto.value}`);

        // Send command to PLC Hub microservice via ZeroMQ REQ socket
        if (this.hubCommandSocket) {
            try {
                const command = JSON.stringify({
                    action: 'force-signal',
                    signalName: dto.signalName,
                    value: dto.value,
                });

                await this.zeroMqService.sendMessage(
                    this.hubCommandSocket,
                    command,
                );

                // Wait for response using event listeners (REQ/REP pattern)
                const responseData = await Promise.race([
                    new Promise<any>((resolve, reject) => {
                        const messageHandler = (...frames: Buffer[]) => {
                            try {
                                // Remove the listener to prevent memory leaks
                                this.hubCommandSocket!.off(
                                    'message',
                                    messageHandler,
                                );
                                this.hubCommandSocket!.off(
                                    'error',
                                    errorHandler,
                                );

                                // Parse the response (expecting JSON in the first frame)
                                const responseMessage =
                                    frames[0]?.toString() ||
                                    frames[1]?.toString();

                                if (!responseMessage) {
                                    reject(
                                        new Error(
                                            'Received empty response from PLC Hub',
                                        ),
                                    );
                                    return;
                                }

                                const parsedResponse =
                                    JSON.parse(responseMessage);
                                resolve(parsedResponse);
                            } catch (error) {
                                reject(
                                    new Error(
                                        `Failed to parse PLC Hub response: ${error}`,
                                    ),
                                );
                            }
                        };

                        const errorHandler = (error: Error) => {
                            this.hubCommandSocket!.off(
                                'message',
                                messageHandler,
                            );
                            this.hubCommandSocket!.off('error', errorHandler);
                            reject(
                                new Error(
                                    `PLC Hub communication error: ${error.message}`,
                                ),
                            );
                        };

                        this.hubCommandSocket!.on('message', messageHandler);
                        this.hubCommandSocket!.on('error', errorHandler);

                        // Set timeout for response (5 seconds)
                        setTimeout(() => {
                            this.hubCommandSocket!.off(
                                'message',
                                messageHandler,
                            );
                            this.hubCommandSocket!.off('error', errorHandler);
                            reject(new Error('PLC Hub response timeout'));
                        }, 5000);
                    }),
                ]);

                if (responseData.success) {
                    this.logger.log(
                        `Successfully forced signal ${dto.signalName} on PLC Hub`,
                    );

                    // Emit traffic event
                    this.trafficGateway.emitTrafficEvent({
                        timestamp: new Date().toISOString(),
                        direction: 'TX',
                        signalName: dto.signalName,
                        value: dto.value,
                    });
                } else {
                    this.logger.error(
                        `PLC Hub rejected force command: ${responseData.error}`,
                    );
                    throw new Error(
                        `PLC Hub rejected force command: ${responseData.error}`,
                    );
                }
            } catch (error) {
                this.logger.error(
                    `Failed to send force command to PLC Hub: ${error}`,
                );
                // Don't throw - allow local state update even if PLC Hub communication fails
                // This allows the UI to work even if PLC Hub is temporarily unavailable
            }
        } else {
            this.logger.warn(
                'PLC Hub command socket not available, force command not sent (local state updated)',
            );
        }
    }

    /**
     * Get forced signals
     */
    getForcedSignals(): Map<string, boolean | number | string> {
        return new Map(this.forcedSignals);
    }

    /**
     * Clear force for a specific signal
     */
    clearForce(signalName: string): void {
        this.forcedSignals.delete(signalName);
        this.logger.log(`Cleared force for signal ${signalName}`);
    }

    /**
     * Send clear command to PLC Hub to remove all forced signal states
     */
    private async sendClearForcedSignalsCommand(): Promise<void> {
        if (!this.hubCommandSocket) {
            this.logger.warn(
                'Cannot send clear command: PLC Hub command socket not connected',
            );
            return;
        }

        try {
            const command = JSON.stringify({
                action: 'clear-forced-signals',
            });

            await this.zeroMqService.sendMessage(
                this.hubCommandSocket,
                command,
            );

            // Wait for response
            const responseData = await Promise.race([
                new Promise<any>((resolve, reject) => {
                    const messageHandler = (...frames: Buffer[]) => {
                        try {
                            this.hubCommandSocket!.off(
                                'message',
                                messageHandler,
                            );
                            this.hubCommandSocket!.off('error', errorHandler);
                            const response = JSON.parse(frames[0].toString());
                            resolve(response);
                        } catch (error) {
                            reject(error);
                        }
                    };

                    const errorHandler = (error: Error) => {
                        this.hubCommandSocket!.off('message', messageHandler);
                        this.hubCommandSocket!.off('error', errorHandler);
                        reject(error);
                    };

                    this.hubCommandSocket!.on('message', messageHandler);
                    this.hubCommandSocket!.on('error', errorHandler);
                }),
                new Promise((_, reject) =>
                    setTimeout(
                        () => reject(new Error('PLC Hub response timeout')),
                        5000,
                    ),
                ),
            ]);

            if (!responseData.success) {
                throw new Error(
                    responseData.error || 'Unknown error from PLC Hub',
                );
            }

            this.logger.log(
                'Successfully cleared all forced signals in PLC Hub',
            );
        } catch (error) {
            this.logger.error(
                `Failed to send clear command to PLC Hub: ${error}`,
            );
            // Don't throw - clearing is best-effort
        }
    }

    /**
     * Check if we've received messages recently (within last 10 seconds)
     * This helps detect stale connections
     */
    private hasRecentActivity(): boolean {
        if (!this.lastMessageReceivedAt) {
            // If we've never received a message, consider it disconnected
            // unless sockets just connected (give it a grace period)
            return false;
        }

        const timeSinceLastMessage =
            Date.now() - this.lastMessageReceivedAt.getTime();
        const maxStaleTime = 10000; // 10 seconds

        return timeSinceLastMessage < maxStaleTime;
    }

    /**
     * Get current connection status
     */
    getConnectionStatus(): {
        connected: boolean;
        commandSocket: boolean;
        stateSocket: boolean;
        lastActivity: Date | null;
    } {
        // Connected if both sockets are connected
        const isConnected =
            this.isCommandSocketConnected &&
            this.isStateSocketConnected &&
            (!this.lastMessageReceivedAt || this.hasRecentActivity());

        return {
            connected: isConnected,
            commandSocket: this.isCommandSocketConnected,
            stateSocket: this.isStateSocketConnected,
            lastActivity: this.lastMessageReceivedAt,
        };
    }
}
