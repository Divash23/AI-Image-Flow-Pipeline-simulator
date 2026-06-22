import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import * as ModbusRTU from 'modbus-serial';
import { ConfigService } from '../../config/config.service';
import { LoggerService } from '../../logger/logger.service';
import { DEFAULT_REGISTER_VALUES } from './constants/register-addresses';

/**
 * Modbus TCP server using modbus-serial library
 * Hub operates as server (binds port), PLC connects as client
 */
@Injectable()
export class ModbusServerService implements OnModuleInit, OnModuleDestroy {
    private server: any = null;
    private holdingRegisters: number[] = [];
    private inputRegisters: number[] = [];
    private isRunning = false;

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
    ) {
        // Initialize registers with defaults
        this.initializeRegisters();
    }

    async onModuleInit() {
        if (this.config.adapters.modbus.enabled) {
            await this.start();
        }
    }

    async onModuleDestroy() {
        await this.stop();
    }

    /**
     * Initialize registers with default values
     */
    private initializeRegisters(): void {
        // Initialize holding registers (Hub writes)
        this.holdingRegisters = new Array(100).fill(0);
        for (const [addr, value] of Object.entries(DEFAULT_REGISTER_VALUES)) {
            this.holdingRegisters[parseInt(addr)] = value;
        }

        // Initialize input registers (PLC writes)
        this.inputRegisters = new Array(100).fill(0);
    }

    /**
     * Start Modbus TCP server
     */
    async start(): Promise<void> {
        const port = this.config.adapters.modbus.port;

        try {
            // Create server TCP instance
            const ServerTCP = (ModbusRTU as any).ServerTCP;

            // Define the server vector (callback handlers)
            const vector = {
                getInputRegister: (addr: number) => {
                    return this.inputRegisters[addr] || 0;
                },
                getHoldingRegister: (addr: number) => {
                    return this.holdingRegisters[addr] || 0;
                },
                setRegister: (addr: number, value: number, unitID?: number) => {
                    this.inputRegisters[addr] = value;
                    this.logger.log(
                        `[FC6] Input register ${addr} set to ${value} (unitID=${unitID})`,
                        'ModbusServer',
                    );
                },
                getCoil: () => false,
                setCoil: () => {},
                readDeviceIdentification: () => ({
                    0x00: 'PLC-Hub',
                    0x01: 'Modbus Adapter',
                    0x02: '1.0.0',
                }),
            };

            this.server = new ServerTCP(vector, {
                host: '0.0.0.0',
                port: port,
                debug: false,
                unitID: 1,
            });

            this.server.on('socketError', (err: Error) => {
                this.logger.error(`Socket error: ${err.message}`, undefined, 'ModbusServer');
            });

            this.isRunning = true;
            this.logger.log(`Modbus TCP server started on port ${port}`, 'ModbusServer');
        } catch (error) {
            this.logger.error(`Failed to start Modbus server: ${error}`, undefined, 'ModbusServer');
            throw error;
        }
    }

    /**
     * Stop Modbus TCP server
     */
    async stop(): Promise<void> {
        if (this.server) {
            this.server.close(() => {
                this.logger.log('Modbus TCP server stopped', 'ModbusServer');
            });
            this.server = null;
        }
        this.isRunning = false;
    }

    /**
     * Write value to holding register
     */
    writeHoldingRegister(address: number, value: number): void {
        if (address >= 0 && address < this.holdingRegisters.length) {
            this.holdingRegisters[address] = value & 0xffff; // Ensure 16-bit value
            this.logger.debug(`Holding register ${address} = ${value}`, 'ModbusServer');
        }
    }

    /**
     * Write multiple holding registers
     */
    writeHoldingRegisters(startAddress: number, values: number[]): void {
        for (let i = 0; i < values.length; i++) {
            this.writeHoldingRegister(startAddress + i, values[i]);
        }
    }

    /**
     * Read input register value
     */
    readInputRegister(address: number): number {
        if (address >= 0 && address < this.inputRegisters.length) {
            return this.inputRegisters[address];
        }
        return 0;
    }

    /**
     * Get server status
     */
    getStatus(): { running: boolean; port: number } {
        return {
            running: this.isRunning,
            port: this.config.adapters.modbus.port,
        };
    }

    /**
     * Get all holding register values (for debugging)
     */
    getHoldingRegisters(): number[] {
        return [...this.holdingRegisters];
    }
}
