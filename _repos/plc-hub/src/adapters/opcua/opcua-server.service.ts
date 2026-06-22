import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import {
    OPCUAServer,
    Variant,
    DataType,
    StatusCodes,
    UAVariable,
    Namespace,
    UAObject,
    MessageSecurityMode,
    SecurityPolicy,
} from 'node-opcua';
import { ConfigService } from '../../config/config.service';
import { LoggerService } from '../../logger/logger.service';
import {
    FOLDER_BROWSE_NAMES,
    OUTBOUND_NODE_IDS,
    INBOUND_NODE_IDS,
    DEFAULT_NODE_VALUES,
    OPCUA_NAMESPACE_URI,
} from './constants/node-ids';

export type WriteCallback = (nodeId: string, value: unknown) => void;

/**
 * OPC UA Server Service
 * Manages the OPC UA server lifecycle and address space
 */
@Injectable()
export class OpcuaServerService implements OnModuleInit, OnModuleDestroy {
    private server: OPCUAServer | null = null;
    private namespace: Namespace | null = null;
    private variables: Map<string, UAVariable> = new Map();
    private storedValues: Map<string, unknown> = new Map();
    private isRunning = false;
    private writeCallbacks: WriteCallback[] = [];

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
    ) {}

    async onModuleInit() {
        if (this.config.adapters.opcua.enabled) {
            await this.start();
        }
    }

    async onModuleDestroy() {
        await this.stop();
    }

    /**
     * Start OPC UA server
     */
    async start(): Promise<void> {
        const port = this.config.adapters.opcua.port;

        try {
            this.logger.log(`Starting OPC UA server on port ${port}...`, 'OpcuaServer');

            // Create server instance
            this.server = new OPCUAServer({
                port: port,
                resourcePath: '/UA/PLCHub',
                buildInfo: {
                    productName: 'PLCHub',
                    buildNumber: '1.0.0',
                    buildDate: new Date(),
                },
                serverInfo: {
                    applicationUri: OPCUA_NAMESPACE_URI,
                    productUri: OPCUA_NAMESPACE_URI,
                    applicationName: { text: 'PLCHub OPC UA Server' },
                },
                // Anonymous security only for v1
                allowAnonymous: true,
                securityModes: [MessageSecurityMode.None],
                securityPolicies: [SecurityPolicy.None],
            });

            await this.server.initialize();

            // Build address space
            this.buildAddressSpace();

            await this.server.start();
            this.isRunning = true;

            const endpointUrl = this.server.getEndpointUrl();
            this.logger.log(
                `OPC UA server started on port ${port}, endpoint: ${endpointUrl}`,
                'OpcuaServer',
            );
        } catch (error) {
            this.logger.error(`Failed to start OPC UA server: ${error}`, undefined, 'OpcuaServer');
            throw error;
        }
    }

    /**
     * Build the OPC UA address space with folders and variables
     */
    private buildAddressSpace(): void {
        if (!this.server?.engine.addressSpace) {
            throw new Error('Server address space not available');
        }
        const addressSpace = this.server.engine.addressSpace;
        this.namespace = addressSpace.getOwnNamespace();

        // Create root folder
        const rootFolder = this.namespace.addFolder(addressSpace.rootFolder.objects, {
            browseName: FOLDER_BROWSE_NAMES.ROOT,
        });

        // Create sub-folders
        const systemFolder = this.namespace.addFolder(rootFolder, {
            browseName: FOLDER_BROWSE_NAMES.SYSTEM,
        });
        const inspectionFolder = this.namespace.addFolder(rootFolder, {
            browseName: FOLDER_BROWSE_NAMES.INSPECTION,
        });
        const resultFolder = this.namespace.addFolder(rootFolder, {
            browseName: FOLDER_BROWSE_NAMES.RESULT,
        });
        const controlFolder = this.namespace.addFolder(rootFolder, {
            browseName: FOLDER_BROWSE_NAMES.CONTROL,
        });
        const jobFolder = this.namespace.addFolder(rootFolder, {
            browseName: FOLDER_BROWSE_NAMES.JOB,
        });

        // Create outbound variables (read-only for clients)
        this.createVariable(
            systemFolder,
            'State',
            OUTBOUND_NODE_IDS.SYSTEM_STATE,
            DataType.UInt32,
            false,
        );
        this.createVariable(
            systemFolder,
            'Heartbeat',
            OUTBOUND_NODE_IDS.SYSTEM_HEARTBEAT,
            DataType.Byte,
            false,
        );
        this.createVariable(
            systemFolder,
            'Warnings',
            OUTBOUND_NODE_IDS.SYSTEM_WARNINGS,
            DataType.String,
            false,
        );

        this.createVariable(
            inspectionFolder,
            'CaptureComplete',
            OUTBOUND_NODE_IDS.CAPTURE_COMPLETE,
            DataType.Boolean,
            false,
        );

        this.createVariable(
            resultFolder,
            'ComponentId',
            OUTBOUND_NODE_IDS.RESULT_COMPONENT_ID,
            DataType.String,
            false,
        );
        this.createVariable(
            resultFolder,
            'OverallState',
            OUTBOUND_NODE_IDS.RESULT_STATE,
            DataType.UInt32,
            false,
        );
        this.createVariable(
            resultFolder,
            'TotalProcessingTime',
            OUTBOUND_NODE_IDS.RESULT_PROCESSING_TIME,
            DataType.UInt32,
            false,
        );
        this.createVariable(
            resultFolder,
            'ImageCount',
            OUTBOUND_NODE_IDS.RESULT_IMAGE_COUNT,
            DataType.UInt32,
            false,
        );
        this.createVariable(
            resultFolder,
            'DefectCount',
            OUTBOUND_NODE_IDS.RESULT_DEFECT_COUNT,
            DataType.UInt32,
            false,
        );
        this.createVariable(
            resultFolder,
            'FeaturesJson',
            OUTBOUND_NODE_IDS.RESULT_FEATURES_JSON,
            DataType.String,
            false,
        );

        // Create inbound variables (writable by clients)
        this.createVariable(
            controlFolder,
            'Trigger',
            INBOUND_NODE_IDS.CONTROL_TRIGGER,
            DataType.Boolean,
            true,
        );
        this.createVariable(
            controlFolder,
            'Reset',
            INBOUND_NODE_IDS.CONTROL_RESET,
            DataType.Boolean,
            true,
        );

        // Create job variables (writable by clients)
        this.createVariable(
            jobFolder,
            'RecipeId',
            INBOUND_NODE_IDS.JOB_RECIPE_ID,
            DataType.String,
            true,
        );

        this.logger.log('OPC UA address space built successfully', 'OpcuaServer');
    }

    /**
     * Create a variable node in the address space
     */
    private createVariable(
        folder: UAObject,
        browseName: string,
        nodeId: string,
        dataType: DataType,
        writable: boolean,
    ): void {
        if (!this.namespace) {
            throw new Error('Namespace not initialized');
        }

        // Initialize stored value
        const initialValue = DEFAULT_NODE_VALUES[nodeId] ?? this.getDefaultForDataType(dataType);
        this.storedValues.set(nodeId, initialValue);

        const variable = this.namespace.addVariable({
            componentOf: folder,
            browseName: browseName,
            nodeId: `s=${nodeId}`,
            dataType: dataType,
            value: {
                get: () => {
                    const value = this.storedValues.get(nodeId);
                    return new Variant({ dataType, value });
                },
                set: writable
                    ? (variant: Variant) => {
                          this.handleWrite(nodeId, variant.value);
                          return StatusCodes.Good;
                      }
                    : undefined,
            },
            accessLevel: writable ? 'CurrentRead | CurrentWrite' : 'CurrentRead',
        });

        this.variables.set(nodeId, variable);
        this.logger.debug(
            `Created variable: ${nodeId} (${DataType[dataType]}, writable=${writable})`,
            'OpcuaServer',
        );
    }

    /**
     * Get default value for a data type
     */
    private getDefaultForDataType(dataType: DataType): unknown {
        switch (dataType) {
            case DataType.Boolean:
                return false;
            case DataType.Byte:
            case DataType.UInt16:
            case DataType.UInt32:
            case DataType.Int16:
            case DataType.Int32:
                return 0;
            case DataType.String:
                return '';
            default:
                return null;
        }
    }

    /**
     * Handle write from OPC UA client
     */
    private handleWrite(nodeId: string, value: unknown): void {
        this.storedValues.set(nodeId, value);
        this.logger.debug(`Client wrote to ${nodeId}: ${value}`, 'OpcuaServer');

        // Notify callbacks
        for (const callback of this.writeCallbacks) {
            try {
                callback(nodeId, value);
            } catch (error) {
                this.logger.error(
                    `Error in write callback for ${nodeId}: ${error}`,
                    undefined,
                    'OpcuaServer',
                );
            }
        }
    }

    /**
     * Write value to a variable (from adapter service)
     */
    writeVariable(nodeId: string, value: unknown): void {
        this.storedValues.set(nodeId, value);
    }

    /**
     * Read value from a variable
     */
    readVariable(nodeId: string): unknown {
        return this.storedValues.get(nodeId);
    }

    /**
     * Register callback for write events from OPC UA clients
     */
    onWrite(callback: WriteCallback): void {
        this.writeCallbacks.push(callback);
    }

    /**
     * Stop OPC UA server
     */
    async stop(): Promise<void> {
        if (this.server && this.isRunning) {
            try {
                await this.server.shutdown();
                this.logger.log('OPC UA server stopped', 'OpcuaServer');
            } catch (error) {
                this.logger.error(
                    `Error stopping OPC UA server: ${error}`,
                    undefined,
                    'OpcuaServer',
                );
            }
        }
        this.server = null;
        this.namespace = null;
        this.variables.clear();
        this.storedValues.clear();
        this.isRunning = false;
    }

    /**
     * Get server status
     */
    getStatus(): { running: boolean; port: number; endpoint: string | null } {
        return {
            running: this.isRunning,
            port: this.config.adapters.opcua.port,
            endpoint: this.isRunning ? (this.server?.getEndpointUrl() ?? null) : null,
        };
    }
}
