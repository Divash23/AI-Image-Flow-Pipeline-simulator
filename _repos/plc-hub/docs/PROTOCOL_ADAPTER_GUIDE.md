# Protocol Adapter Development Guide

> **Goal:** After reading this guide, you can build a new protocol adapter (MQTT, Profinet, etc.) without understanding the Hub's internal state machine or the AI inspection system.

---

## Table of Contents

1. [Architectural Principles](#1-architectural-principles)
2. [Standard Interface Definition](#2-standard-interface-definition)
3. [Implementation Guide](#3-implementation-guide)
4. [Hard Mode: Legacy Protocol Mapping](#4-hard-mode-legacy-protocol-mapping)
5. [Quick Reference](#5-quick-reference)

---

## 1. Architectural Principles

### The Big Picture

PLC-Hub sits between an AI inspection system and factory floor devices (PLCs, SCADA, HMIs). Your adapter is the "last mile" - it speaks the factory's language.

```
┌─────────────────────────────────────────────────────────────────────┐
│                         AI INSPECTION SYSTEM                        │
│                    (Cameras, ML Models, Results)                    │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                              ZeroMQ PULL
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│                        PLC-HUB  (The Brain)                         │
│                                                                     │
│   ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐    │
│   │    State    │  │   Result    │  │     Configuration       │    │
│   │   Machine   │  │ Aggregation │  │   & Recipe Management   │    │
│   └─────────────┘  └─────────────┘  └─────────────────────────┘    │
│                                                                     │
│                      SignalMapperService                            │
│                             │                                       │
│                      OutboundSignals                                │
│                             │                                       │
│                    AdapterRegistryService                           │
│                             │                                       │
└─────────────────────────────┼───────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │                   │
                    ▼                   ▼
┌───────────────────────┐   ┌───────────────────────┐
│   YOUR ADAPTER        │   │   Existing Adapters   │
│   (implements         │   │   - ModbusAdapter     │
│   IProtocolAdapter)   │   │   - OpcuaAdapter      │
└───────────────────────┘   └───────────────────────┘
          │                           │
          ▼                           ▼
┌───────────────────────┐   ┌───────────────────────┐
│   Your Protocol       │   │   Modbus TCP / OPC UA │
│   (MQTT, Profinet)    │   │                       │
└───────────────────────┘   └───────────────────────┘
          │                           │
          └───────────┬───────────────┘
                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        PLC / SCADA / HMI                            │
│                      (Factory Floor Device)                         │
└─────────────────────────────────────────────────────────────────────┘
```

### Brain vs Translator

| Component | Role | Responsibilities |
|-----------|------|------------------|
| **Hub (Brain)** | Makes decisions | State machine, result aggregation, recipe validation, OK/NOK verdict |
| **Adapter (Translator)** | Converts data | Protocol encoding/decoding, byte order, register mapping |

### The Golden Rule

> **Adapters must NEVER implement business logic.**

This means your adapter should NOT:

- ❌ Have timers or delays ("wait 500ms before sending")
- ❌ Make decisions ("if defect count > 3 then NOK")
- ❌ Sequence operations ("wait for trigger before sending result")
- ❌ Store state between messages ("remember the last 10 results")
- ❌ Validate inspection data ("reject if processing time too high")

Your adapter SHOULD:

- ✅ Convert `OutboundSignals` to protocol-specific format
- ✅ Convert protocol-specific format to `InboundSignalEvent`
- ✅ Handle byte order (Little-Endian, Big-Endian)
- ✅ Handle data type constraints (16-bit registers, bit-packing)
- ✅ Handle encoding (ASCII, UTF-8, BCD)

### Why This Matters

**Scenario:** Customer wants a 200ms delay between capture complete and result.

- ❌ **Wrong:** Add a `setTimeout(200)` in your adapter
- ✅ **Right:** Tell the Hub team to add this to the state machine

**Scenario:** PLC needs results in a specific order.

- ❌ **Wrong:** Buffer and reorder messages in your adapter
- ✅ **Right:** Hub sends messages in the correct order; adapter just translates

This keeps adapters simple, testable, and interchangeable.

---

## 2. Standard Interface Definition

All adapters implement the `IProtocolAdapter` interface. The Hub communicates using TypeScript interfaces.

### 2.1 The IProtocolAdapter Interface

**File:** `src/core/interfaces/protocol-adapter.interface.ts`

```typescript
export interface IProtocolAdapter {
    /** Unique adapter name (e.g., 'mqtt-adapter') */
    readonly name: string;

    /** Protocol type identifier */
    readonly type: ProtocolType;  // 'modbus' | 'opcua' | 'mqtt' | 'ansl'

    /** Current connection state */
    readonly isConnected: boolean;

    /** Initialize with configuration */
    initialize(config: ProtocolAdapterConfig): Promise<void>;

    /** Connect to target device/broker */
    connect(): Promise<boolean>;

    /** Disconnect gracefully */
    disconnect(): Promise<void>;

    /** Write outbound signals - called when Hub has new data */
    writeOutboundSignals(signals: OutboundSignals): Promise<boolean>;

    /** Register callback for inbound signals from device */
    onInboundSignal(callback: InboundSignalCallback): void;

    /** Get current status for health checks */
    getStatus(): AdapterStatus;
}
```

### 2.2 OutboundSignals (Hub → Adapter)

These are signals your adapter receives FROM the Hub to write to the device.

**File:** `src/core/types/outbound-signals.type.ts`

```typescript
export interface OutboundSignals {
    system: SystemSignals;
    inspection: InspectionSignals;
    result: ResultSignals;
}

export interface SystemSignals {
    state: SystemState;      // 'INITIALIZING' | 'READY' | 'BUSY' | 'ERROR'
    heartbeat: number;       // 0-255, increments every 500ms
    warnings: string[];      // Active warning codes
    errorCode: number;       // Error code (see table below)
}

export interface InspectionSignals {
    captureComplete: boolean;  // All images captured
}

export interface ResultSignals {
    componentId: string;           // Component being inspected
    overallState: ResultState;     // IDLE=0, OK=2, NOK=3, ERROR=4
    totalProcessingTime: number;   // Milliseconds
    imageCount: number;            // Total captures
    defectCount: number;           // Total defects
    features: Feature[];           // Array of detected defects
}
```

#### SystemState Values

| State | String Value | Numeric (Modbus) | Description |
|-------|--------------|------------------|-------------|
| INITIALIZING | `'INITIALIZING'` | 0 | Hub is starting up |
| READY | `'READY'` | 1 | Ready to accept trigger |
| BUSY | `'BUSY'` | 2 | Inspection in progress |
| ERROR | `'ERROR'` | 99 | Error state |

#### ResultState Values

| State | Numeric Value | Description |
|-------|---------------|-------------|
| IDLE | 0 | No active result |
| OK | 2 | Part passed inspection |
| NOK | 3 | Part failed inspection |
| ERROR | 4 | Inspection error |

#### ErrorCode Values

| Code | Name | Description |
|------|------|-------------|
| 0 | `NONE` | No error |
| 1 | `RECIPE_NOT_FOUND` | Requested recipe doesn't exist |
| 2 | `POST_PROCESSOR_TIMEOUT` | Recipe service didn't respond |
| 3 | `POST_PROCESSOR_ERROR` | Recipe service returned error |
| 4 | `MISSING_RECIPE_ID` | Trigger without recipe ID |
| 5 | `REDIS_PUBLISH_FAILED` | Failed to trigger cameras |

#### Feature Structure

```typescript
export interface Feature {
    componentId: string;       // Source component
    captureId: string;         // Source image
    classId: number;           // Defect type ID
    className: string;         // e.g., 'Scratch', 'Dent'
    confidence: number;        // 0.0 - 1.0
    location: number[];        // Polygon: [type, x1, y1, ..., xn, yn]
    cameraSource: number | string | null;
}
```

### 2.3 InboundSignals (Adapter → Hub)

Your adapter sends inbound signals via the callback mechanism.

**File:** `src/core/types/inbound-signals.type.ts`

```typescript
export interface InboundSignals {
    control: ControlSignals;
    job?: JobSignals;
    custom?: Record<string, unknown>;
}

export interface ControlSignals {
    trigger: boolean;   // Start inspection
    reset: boolean;     // Acknowledge/reset errors
}

export interface JobSignals {
    recipeId?: string;        // Recipe selection
    traceabilityId?: string;  // Barcode/serial (future)
    batchId?: string;         // Batch ID (future)
}
```

#### InboundSignalEvent

When your adapter receives data from the device, emit it as:

```typescript
export interface InboundSignalEvent {
    path: string;       // e.g., 'control.trigger', 'job.recipeId'
    value: unknown;     // The value (boolean, string, number)
    timestamp: Date;
}
```

---

## 3. Implementation Guide

### 3.1 File Structure

Create your adapter following this structure:

```
src/adapters/
├── adapter-registry.service.ts    # Existing - you'll modify this
├── adapters.module.ts             # Existing - you'll modify this
├── modbus/                        # Existing reference
├── opcua/                         # Existing reference
└── mqtt/                          # YOUR NEW ADAPTER
    ├── mqtt.module.ts             # NestJS module
    ├── mqtt-adapter.service.ts    # IProtocolAdapter implementation
    ├── mqtt-client.service.ts     # Protocol-specific client (optional)
    └── constants/
        └── topic-names.ts         # Protocol-specific constants
```

### 3.2 Step 1: Create the Module

**File:** `src/adapters/mqtt/mqtt.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { SignalsConfigModule } from '../../signals-config/signals-config.module';
import { MqttAdapterService } from './mqtt-adapter.service';

@Module({
    imports: [SignalsConfigModule],
    providers: [MqttAdapterService],
    exports: [MqttAdapterService],
})
export class MqttModule {}
```

### 3.3 Step 2: Implement the Adapter Service

**File:** `src/adapters/mqtt/mqtt-adapter.service.ts`

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { LoggerService } from '../../logger/logger.service';
import { SignalsConfigService } from '../../signals-config/signals-config.service';
import {
    IProtocolAdapter,
    ProtocolAdapterConfig,
    AdapterStatus,
    AdapterMetrics,
    InboundSignalCallback,
    InboundSignalEvent,
} from '../../core/interfaces/protocol-adapter.interface';
import { OutboundSignals } from '../../core/types/outbound-signals.type';
import { SystemStateNumeric } from '../../core/enums/system-state.enum';

@Injectable()
export class MqttAdapterService implements IProtocolAdapter, OnModuleInit, OnModuleDestroy {
    // ========================================
    // Required IProtocolAdapter properties
    // ========================================
    readonly name = 'mqtt-adapter';
    readonly type = 'mqtt' as const;

    private _isConnected = false;
    private inboundCallbacks: InboundSignalCallback[] = [];
    private metrics: AdapterMetrics = {
        messagesSent: 0,
        messagesReceived: 0,
        errorCount: 0,
        avgWriteLatencyMs: 0,
    };
    private lastCommunication: Date | null = null;
    private errors: string[] = [];

    // Your MQTT client instance
    private mqttClient: any = null;  // Replace with actual MQTT client type

    constructor(
        private config: ConfigService,
        private logger: LoggerService,
        private signalsConfig: SignalsConfigService,
    ) {}

    // ========================================
    // Lifecycle Hooks
    // ========================================

    async onModuleInit() {
        // Check if this adapter is enabled in config
        if (this.config.adapters.mqtt?.enabled) {
            await this.initialize({
                enabled: true,
                name: this.name,
                type: this.type,
                options: {
                    brokerUrl: this.config.adapters.mqtt.brokerUrl,
                    // ... other options
                },
            });
            await this.connect();
        }
    }

    onModuleDestroy(): void {
        this.disconnect();
    }

    // ========================================
    // IProtocolAdapter Implementation
    // ========================================

    get isConnected(): boolean {
        return this._isConnected;
    }

    async initialize(config: ProtocolAdapterConfig): Promise<void> {
        this.logger.log(
            `Initializing MQTT adapter: ${config.options.brokerUrl}`,
            'MqttAdapter',
        );
        // Initialize your MQTT client here
    }

    async connect(): Promise<boolean> {
        try {
            // Connect to MQTT broker
            // this.mqttClient = await mqtt.connectAsync(brokerUrl);

            // Subscribe to inbound topics
            // await this.mqttClient.subscribe('plc/trigger');
            // await this.mqttClient.subscribe('plc/reset');
            // await this.mqttClient.subscribe('plc/job/+');

            // Set up message handler
            // this.mqttClient.on('message', (topic, payload) => {
            //     this.handleIncomingMessage(topic, payload);
            // });

            this._isConnected = true;
            this.lastCommunication = new Date();
            this.logger.log('MQTT adapter connected', 'MqttAdapter');
            return true;
        } catch (error) {
            this.addError(`Connection failed: ${error}`);
            return false;
        }
    }

    async disconnect(): Promise<void> {
        if (this.mqttClient) {
            // await this.mqttClient.end();
        }
        this._isConnected = false;
        this.logger.log('MQTT adapter disconnected', 'MqttAdapter');
    }

    async writeOutboundSignals(signals: OutboundSignals): Promise<boolean> {
        if (!this._isConnected) {
            return false;
        }

        const startTime = Date.now();

        try {
            // ========================================
            // WRITE SYSTEM SIGNALS
            // ========================================
            if (this.signalsConfig.isOutboundEnabled('system', 'heartbeat')) {
                await this.publish('hub/system/heartbeat', signals.system.heartbeat);
            }

            if (this.signalsConfig.isOutboundEnabled('system', 'state')) {
                // Convert enum to numeric for PLC compatibility
                const stateValue = SystemStateNumeric[signals.system.state];
                await this.publish('hub/system/state', stateValue);
            }

            if (this.signalsConfig.isOutboundEnabled('system', 'errorCode')) {
                await this.publish('hub/system/errorCode', signals.system.errorCode);
            }

            // ========================================
            // WRITE RESULT SIGNALS
            // ========================================
            if (this.signalsConfig.isOutboundEnabled('result', 'overallState')) {
                await this.publish('hub/result/state', signals.result.overallState);
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'totalProcessingTime')) {
                await this.publish('hub/result/processingTime', signals.result.totalProcessingTime);
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'imageCount')) {
                await this.publish('hub/result/imageCount', signals.result.imageCount);
            }

            if (this.signalsConfig.isOutboundEnabled('result', 'defectCount')) {
                await this.publish('hub/result/defectCount', signals.result.defectCount);
            }

            // ========================================
            // WRITE INSPECTION SIGNALS
            // ========================================
            if (this.signalsConfig.isOutboundEnabled('inspection', 'captureComplete')) {
                await this.publish('hub/inspection/captureComplete', signals.inspection.captureComplete);
            }

            // Update metrics
            this.updateMetrics(startTime);
            return true;
        } catch (error) {
            this.addError(`Write failed: ${error}`);
            this.logger.error(`Failed to write signals: ${error}`, undefined, 'MqttAdapter');
            return false;
        }
    }

    onInboundSignal(callback: InboundSignalCallback): void {
        this.inboundCallbacks.push(callback);
    }

    getStatus(): AdapterStatus {
        return {
            name: this.name,
            type: this.type,
            connected: this._isConnected,
            lastCommunication: this.lastCommunication,
            errors: [...this.errors],
            metrics: { ...this.metrics },
        };
    }

    // ========================================
    // Private Helper Methods
    // ========================================

    private async publish(topic: string, value: unknown): Promise<void> {
        const payload = JSON.stringify(value);
        // await this.mqttClient.publish(topic, payload);
        this.logger.debug(`Published ${topic}: ${payload}`, 'MqttAdapter');
    }

    /**
     * Handle incoming MQTT messages and convert to InboundSignalEvent
     */
    private handleIncomingMessage(topic: string, payload: Buffer): void {
        const value = this.parsePayload(payload);
        let signalPath: string | null = null;

        // Map MQTT topics to signal paths
        switch (topic) {
            case 'plc/trigger':
                signalPath = 'control.trigger';
                break;
            case 'plc/reset':
                signalPath = 'control.reset';
                break;
            case 'plc/job/recipeId':
                signalPath = 'job.recipeId';
                break;
            default:
                this.logger.warn(`Unknown topic: ${topic}`, 'MqttAdapter');
                return;
        }

        if (signalPath) {
            this.emitInboundSignal({
                path: signalPath,
                value: value,
                timestamp: new Date(),
            });
            this.metrics.messagesReceived++;
        }
    }

    private parsePayload(payload: Buffer): unknown {
        const str = payload.toString();
        try {
            return JSON.parse(str);
        } catch {
            // Not JSON, return as string or try number
            const num = Number(str);
            return isNaN(num) ? str : num;
        }
    }

    private emitInboundSignal(signal: InboundSignalEvent): void {
        for (const callback of this.inboundCallbacks) {
            callback(signal);
        }
    }

    private addError(message: string): void {
        this.errors.push(message);
        if (this.errors.length > 10) {
            this.errors.shift();
        }
        this.metrics.errorCount++;
    }

    private updateMetrics(startTime: number): void {
        const latency = Date.now() - startTime;
        this.metrics.messagesSent++;
        this.metrics.avgWriteLatencyMs =
            (this.metrics.avgWriteLatencyMs * (this.metrics.messagesSent - 1) + latency)
            / this.metrics.messagesSent;
        this.lastCommunication = new Date();
    }
}
```

### 3.4 Step 3: Register the Adapter

#### Update Configuration Interface

**File:** `src/config/interfaces/config.interface.ts`

Add your adapter's config:

```typescript
export interface AdaptersConfig {
    modbus: ModbusAdapterConfig;
    opcua: OpcuaAdapterConfig;
    mqtt: MqttAdapterConfig;  // ADD THIS
}

export interface MqttAdapterConfig {
    enabled: boolean;
    brokerUrl: string;
    // ... other MQTT-specific options
}
```

#### Update Adapters Module

**File:** `src/adapters/adapters.module.ts`

```typescript
import { Module, DynamicModule } from '@nestjs/common';
import { ConfigModule } from '../config/config.module';
import { SignalMapperModule } from '../signal-mapper/signal-mapper.module';
import { AdapterRegistryService } from './adapter-registry.service';
import { ModbusModule } from './modbus/modbus.module';
import { OpcuaModule } from './opcua/opcua.module';
import { MqttModule } from './mqtt/mqtt.module';  // ADD THIS

@Module({})
export class AdaptersModule {
    static forRoot(): DynamicModule {
        return {
            module: AdaptersModule,
            imports: [
                ConfigModule,
                SignalMapperModule,
                ModbusModule,
                OpcuaModule,
                MqttModule,  // ADD THIS
            ],
            providers: [AdapterRegistryService],
            exports: [AdapterRegistryService],
        };
    }
}
```

#### Update Adapter Registry

**File:** `src/adapters/adapter-registry.service.ts`

Inject and register your adapter:

```typescript
constructor(
    private config: ConfigService,
    private signalMapper: SignalMapperService,
    private logger: LoggerService,
    private modbusAdapter: ModbusAdapterService,
    private opcuaAdapter: OpcuaAdapterService,
    private mqttAdapter: MqttAdapterService,  // ADD THIS
) {}

private registerEnabledAdapters(): void {
    // ... existing code ...

    // Check and register MQTT adapter
    if (this.config.adapters.mqtt?.enabled) {
        enabledAdapters.push('mqtt');
        this.tryRegisterAdapter('mqtt', this.mqttAdapter);
    }
}
```

---

## 4. Hard Mode: Legacy Protocol Mapping

Some protocols (especially Modbus) have severe limitations. This section shows how to squeeze modern data into constrained formats.

### 4.1 The Challenge

| TypeScript (Modern) | Modbus (Legacy) |
|---------------------|-----------------|
| Strings of any length | 16-bit integers only |
| Nested objects | Flat register array |
| Arrays of objects | Fixed register count |
| 64-bit numbers | 16-bit registers |
| Booleans | Integers (0/1) |

### 4.2 Case Study: Device Health → Bit-Packed Integer

**Problem:** The Hub sends an array of device health statuses. Modbus can only write 16-bit integers.

**Hub Output:**
```typescript
const deviceHealth = [
    { id: 'Camera_1', status: 'READY' },
    { id: 'Camera_2', status: 'ERROR' },
    { id: 'Camera_3', status: 'READY' },
    { id: 'Light_1', status: 'OFFLINE' },
];
```

**Solution:** Pack each device's status into 2 bits of an integer.

**Bit Mapping:**
```
Status      | 2-bit Value
------------|------------
READY       | 00 (0)
BUSY        | 01 (1)
ERROR       | 10 (2)
OFFLINE     | 11 (3)
```

**Register Layout (16-bit):**
```
Bit:    15 14 | 13 12 | 11 10 | 9  8 | 7  6 | 5  4 | 3  2 | 1  0
Device:  D7   |  D6   |  D5   | D4   | D3   | D2   | D1   | D0
              |       |       |Light1|Cam3  |Cam2  |Cam1  |Reserved
```

**TypeScript Implementation:**

```typescript
// src/adapters/modbus/utils/bit-packing.ts

interface DeviceHealth {
    id: string;
    status: 'READY' | 'BUSY' | 'ERROR' | 'OFFLINE';
}

/** Status to 2-bit value mapping */
const STATUS_BITS: Record<string, number> = {
    READY: 0b00,   // 0
    BUSY: 0b01,    // 1
    ERROR: 0b10,   // 2
    OFFLINE: 0b11, // 3
};

/** Device ID to bit position mapping (2 bits per device, starting at bit 2) */
const DEVICE_BIT_POSITIONS: Record<string, number> = {
    Camera_1: 2,   // Bits 2-3
    Camera_2: 4,   // Bits 4-5
    Camera_3: 6,   // Bits 6-7
    Camera_4: 8,   // Bits 8-9
    Light_1: 10,   // Bits 10-11
    Light_2: 12,   // Bits 12-13
    // Bits 0-1 and 14-15 reserved
};

/**
 * Convert device health array to bit-packed 16-bit integer.
 *
 * @example
 * Input:  [{ id: 'Camera_1', status: 'READY' }, { id: 'Camera_2', status: 'ERROR' }]
 * Output: 0b0000000000100000 = 32 (ERROR at bits 4-5)
 */
export function packDeviceHealth(devices: DeviceHealth[]): number {
    let packed = 0;

    for (const device of devices) {
        const bitPos = DEVICE_BIT_POSITIONS[device.id];
        if (bitPos === undefined) {
            console.warn(`Unknown device: ${device.id}, skipping`);
            continue;
        }

        const statusValue = STATUS_BITS[device.status] ?? 0b11; // Default OFFLINE
        packed |= statusValue << bitPos;
    }

    return packed;
}

/**
 * Unpack bit-packed integer back to device health array.
 * Useful for debugging and verification.
 */
export function unpackDeviceHealth(packed: number): DeviceHealth[] {
    const STATUS_NAMES: Record<number, DeviceHealth['status']> = {
        0b00: 'READY',
        0b01: 'BUSY',
        0b10: 'ERROR',
        0b11: 'OFFLINE',
    };

    const result: DeviceHealth[] = [];

    for (const [deviceId, bitPos] of Object.entries(DEVICE_BIT_POSITIONS)) {
        const statusValue = (packed >> bitPos) & 0b11;
        result.push({
            id: deviceId,
            status: STATUS_NAMES[statusValue],
        });
    }

    return result;
}

// ========================================
// Usage in Adapter
// ========================================

// In writeOutboundSignals():
if (this.signalsConfig.isOutboundEnabled('system', 'deviceHealth')) {
    const packedHealth = packDeviceHealth(signals.system.deviceHealth);
    this.modbusServer.writeHoldingRegister(HOLDING_REGISTERS.DEVICE_HEALTH, packedHealth);
}
```

**Example:**

```typescript
const devices = [
    { id: 'Camera_1', status: 'READY' },   // 00 at bits 2-3
    { id: 'Camera_2', status: 'ERROR' },   // 10 at bits 4-5
    { id: 'Camera_3', status: 'READY' },   // 00 at bits 6-7
    { id: 'Light_1', status: 'OFFLINE' },  // 11 at bits 10-11
];

const packed = packDeviceHealth(devices);
console.log(`Packed: ${packed} (0x${packed.toString(16).toUpperCase()})`);
// Output: Packed: 3104 (0xC20)
// Binary: 0b0000110000100000
//               ││    ││
//               ││    │└── Cam1: 00 (READY)
//               ││    └─── Cam2: 10 (ERROR)
//               │└──────── Cam3: 00 (READY)
//               └───────── Light1: 11 (OFFLINE)
```

### 4.3 Case Study: Serial Number → Register Decoding

**Problem:** PLC stores a serial number across multiple 16-bit registers. Hub needs it as a string.

**PLC Register Layout:**
```
Register 100: 0x4142  ('A' = 0x41, 'B' = 0x42)
Register 101: 0x4344  ('C' = 0x43, 'D' = 0x44)
Register 102: 0x3132  ('1' = 0x31, '2' = 0x32)
Register 103: 0x3334  ('3' = 0x33, '4' = 0x34)
Register 104: 0x0000  (null terminator)
```

**Result:** String `"ABCD1234"`

**TypeScript Implementation:**

```typescript
// src/adapters/modbus/utils/string-encoding.ts

/**
 * Decode ASCII string from Modbus registers.
 *
 * @param registers - Array of 16-bit register values
 * @param byteOrder - 'big' (AB) or 'little' (BA) per register
 * @returns Decoded string (null-terminated)
 *
 * @example
 * decodeStringFromRegisters([0x4142, 0x4344, 0x0000])
 * // Returns: "ABCD"
 */
export function decodeStringFromRegisters(
    registers: number[],
    byteOrder: 'big' | 'little' = 'big',
): string {
    const chars: string[] = [];

    for (const regValue of registers) {
        let highByte: number;
        let lowByte: number;

        if (byteOrder === 'big') {
            highByte = (regValue >> 8) & 0xff;
            lowByte = regValue & 0xff;
        } else {
            lowByte = (regValue >> 8) & 0xff;
            highByte = regValue & 0xff;
        }

        // Stop at null terminator
        if (highByte === 0) break;
        chars.push(String.fromCharCode(highByte));

        if (lowByte === 0) break;
        chars.push(String.fromCharCode(lowByte));
    }

    return chars.join('');
}

/**
 * Encode ASCII string to Modbus registers.
 *
 * @param str - String to encode
 * @param numRegisters - Number of registers to fill (pads with zeros)
 * @param byteOrder - 'big' (AB) or 'little' (BA) per register
 * @returns Array of 16-bit register values
 *
 * @example
 * encodeStringToRegisters("ABCD", 3)
 * // Returns: [0x4142, 0x4344, 0x0000]
 */
export function encodeStringToRegisters(
    str: string,
    numRegisters: number = 10,
    byteOrder: 'big' | 'little' = 'big',
): number[] {
    const padded = str.padEnd(numRegisters * 2, '\x00');
    const registers: number[] = [];

    for (let i = 0; i < numRegisters * 2; i += 2) {
        const highByte = padded.charCodeAt(i);
        const lowByte = i + 1 < padded.length ? padded.charCodeAt(i + 1) : 0;

        const regValue =
            byteOrder === 'big'
                ? (highByte << 8) | lowByte
                : (lowByte << 8) | highByte;

        registers.push(regValue);
    }

    return registers.slice(0, numRegisters);
}

// ========================================
// Usage in Adapter (Reading serial from PLC)
// ========================================

private pollSerialNumber(): void {
    // Read 5 registers starting at address 100
    const registers = [
        this.modbusServer.readInputRegister(100),
        this.modbusServer.readInputRegister(101),
        this.modbusServer.readInputRegister(102),
        this.modbusServer.readInputRegister(103),
        this.modbusServer.readInputRegister(104),
    ];

    const serialNumber = decodeStringFromRegisters(registers);

    this.emitInboundSignal({
        path: 'job.serialNumber',
        value: serialNumber,
        timestamp: new Date(),
    });
}
```

### 4.4 Common Mapping Patterns

#### 32-bit Integer Split (Processing Time)

Modbus registers are 16-bit. For 32-bit values, use two registers:

```typescript
/**
 * Split 32-bit value into two 16-bit registers.
 * @returns [lowWord, highWord]
 */
export function split32Bit(value: number): [number, number] {
    const lowWord = value & 0xffff;
    const highWord = (value >> 16) & 0xffff;
    return [lowWord, highWord];
}

/**
 * Combine two 16-bit registers into 32-bit value.
 */
export function combine32Bit(lowWord: number, highWord: number): number {
    return (highWord << 16) | lowWord;
}

// Usage in writeOutboundSignals():
if (this.signalsConfig.isOutboundEnabled('result', 'totalProcessingTime')) {
    const [low, high] = split32Bit(signals.result.totalProcessingTime);
    this.modbusServer.writeHoldingRegister(HOLDING_REGISTERS.PROCESSING_TIME_LOW, low);
    this.modbusServer.writeHoldingRegister(HOLDING_REGISTERS.PROCESSING_TIME_HIGH, high);
}
```

#### Enum to Integer Mapping

```typescript
import { SystemState, SystemStateNumeric } from '../../core/enums/system-state.enum';

// SystemStateNumeric is already defined:
// { INITIALIZING: 0, READY: 1, BUSY: 2, ERROR: 99 }

// Usage:
const numericState = SystemStateNumeric[signals.system.state];
this.modbusServer.writeHoldingRegister(HOLDING_REGISTERS.SYSTEM_STATE, numericState);
```

#### Boolean to Register

```typescript
// Booleans are simple: 0 = false, non-zero = true
this.modbusServer.writeHoldingRegister(
    HOLDING_REGISTERS.CAPTURE_COMPLETE,
    signals.inspection.captureComplete ? 1 : 0,
);
```

---

## 5. Quick Reference

### Signal Summary Table

| Signal Path | Direction | Type | Modbus Approach |
|-------------|-----------|------|-----------------|
| `control.trigger` | In | Boolean | Register = 0/1 |
| `control.reset` | In | Boolean | Register = 0/1 |
| `job.recipeId` | In | String | Numeric register → String |
| `job.serialNumber` | In | String | Multi-register ASCII |
| `system.state` | Out | Enum | Register = 0/1/2/99 |
| `system.heartbeat` | Out | Number | Single register (0-255) |
| `system.errorCode` | Out | Number | Single register |
| `result.overallState` | Out | Enum | Register = 0/2/3/4 |
| `result.totalProcessingTime` | Out | Number | Two registers (32-bit) |
| `result.imageCount` | Out | Number | Single register |
| `result.defectCount` | Out | Number | Single register |
| `inspection.captureComplete` | Out | Boolean | Register = 0/1 |

### Key Files Reference

| File | Purpose |
|------|---------|
| `src/core/interfaces/protocol-adapter.interface.ts` | IProtocolAdapter interface |
| `src/core/types/outbound-signals.type.ts` | OutboundSignals structure |
| `src/core/types/inbound-signals.type.ts` | InboundSignals structure |
| `src/core/enums/system-state.enum.ts` | SystemState enum + numeric map |
| `src/core/enums/result-state.enum.ts` | ResultState enum |
| `src/adapters/adapter-registry.service.ts` | Adapter registration |
| `src/adapters/modbus/modbus-adapter.service.ts` | Reference implementation |
| `config/standard_signals.json` | Signal enable/disable config |

### Checklist: Building a New Adapter

- [ ] Create module: `src/adapters/{name}/{name}.module.ts`
- [ ] Create adapter service implementing `IProtocolAdapter`
- [ ] Add config interface to `src/config/interfaces/config.interface.ts`
- [ ] Import module in `src/adapters/adapters.module.ts`
- [ ] Inject adapter in `src/adapters/adapter-registry.service.ts`
- [ ] Add registration logic in `registerEnabledAdapters()`
- [ ] Add health state initialization in `initializeAdapterHealth()`
- [ ] Implement `writeOutboundSignals()` with signal config checks
- [ ] Implement inbound signal handling with `emitInboundSignal()`
- [ ] Handle protocol-specific constraints (bit-packing, encoding)
- [ ] **NO business logic** (timers, decisions, sequences)

---

## Appendix: Troubleshooting

### Adapter not receiving signals

1. Verify `config.adapters.yourAdapter.enabled = true`
2. Check adapter is injected in `AdapterRegistryService` constructor
3. Verify `registerEnabledAdapters()` includes your adapter
4. Check logs for registration messages

### Signals not being written

1. Check `signalsConfig.isOutboundEnabled()` returns true
2. Verify `isConnected` is true before writing
3. Check for errors in `writeOutboundSignals()` catch block

### Inbound signals not reaching Hub

1. Ensure callback is registered via `onInboundSignal()`
2. Verify signal path matches expected format (e.g., `control.trigger`)
3. Check `emitInboundSignal()` is being called

---

*Document Version: 1.0*
*Last Updated: 2026-01-23*
