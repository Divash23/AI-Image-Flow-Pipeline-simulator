# PLC Hub

A **stateless data translation service** that receives inspection results from the AI backend via ZeroMQ and translates them into protocol-specific formats for industrial PLCs and other consumers.

## Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Result-Router  │────▶│    PLC Hub      │────▶│   PLC / SCADA   │
│    (ZeroMQ)     │     │  (Translation)  │     │   (Modbus TCP)  │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

### Key Characteristics

| Characteristic | Description |
|----------------|-------------|
| **Stateless** | No database or persistent storage; in-memory state only for result aggregation |
| **Protocol Agnostic** | Abstract adapter interface for multiple protocols |
| **Configurable** | Dynamic signal mapping via environment variables |
| **Resilient** | Auto-reconnection with exponential backoff |

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              PLC HUB                                     │
│  ┌─────────────────┐    ┌─────────────────┐    ┌───────────────────┐    │
│  │  ZMQ Subscriber │───▶│  Signal Mapper  │───▶│  Adapter Registry │    │
│  │  (PULL socket)  │    │  (Translation)  │    │  (Health Monitor) │    │
│  └─────────────────┘    └─────────────────┘    └───────────────────┘    │
│                                                          │              │
│                         ┌────────────────────────────────┤              │
│                         │                                │              │
│                         ▼                                ▼              │
│               ┌─────────────────┐              ┌─────────────────┐      │
│               │ Modbus Adapter  │              │  OPC UA Adapter │      │
│               │  (TCP Server)   │              │    (Server)     │      │
│               └─────────────────┘              └─────────────────┘      │
│                         │                                │              │
└─────────────────────────┼────────────────────────────────┼──────────────┘
                          │                                │
                          │ Modbus TCP                     │ OPC UA
                          │ (Port 502)                     │ (Port 4840)
                          ▼                                ▼
               ┌─────────────────┐              ┌─────────────────┐
               │  PLC / Gateway  │              │  SCADA / HMI    │
               └─────────────────┘              └─────────────────┘
```

> **Note:** Only one protocol adapter should be active at a time.

### Module Overview

| Module | Purpose |
|--------|---------|
| `ZeromqModule` | Subscribes to result-router via PULL socket; provides REP/PUB sockets for diagnostics |
| `SignalMapperModule` | Transforms inspection results to outbound signals |
| `ResultAggregatorModule` | Aggregates multiple captures per component |
| `HeartbeatModule` | Generates 500ms heartbeat counter (0-255) |
| `AdaptersModule` | Protocol adapter management with health monitoring |
| `ModbusModule` | Modbus TCP server implementation |
| `OpcuaModule` | OPC UA server implementation |
| `RedisModule` | Publishes sequence triggers to Camera Orchestrator |
| `RecipeClientModule` | ZMQ REQ client for Post-Processor recipe requests |
| `TriggerCoordinatorModule` | Orchestrates trigger flow (recipe → camera) |
| `ForceCommandController` | Handles force commands via NestJS microservice pattern (REP socket) |
| `ForceCommandHandlerService` | Business logic for processing force commands |
| `SignalStatePublisherService` | Publishes signal state updates via PUB socket |
| `ZeroMqTransport` | Custom NestJS microservice transport for ZeroMQ REP socket |

## Supported Protocols

| Protocol | Status | Description |
|----------|--------|-------------|
| **Modbus TCP** | Implemented | Generic adapter with configurable register mapping |
| **OPC UA** | Implemented | OPC UA server with native data types |
| **HTTP REST** | Implemented | Plain HTTP endpoints for the same inbound/outbound PLC signals |
| MQTT | Planned | Future implementation |

> **Note:** Only one protocol adapter can be active at a time.

## Configuration

### Environment Variables

#### Server Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | Environment mode |
| `HUB_HTTP_PORT` | `5010` | HTTP server port for health checks |
| `HUB_LOG_LEVEL` | `debug` | Log level (debug, info, warn, error) |

#### ZeroMQ Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `HUB_ZMQ_ADDRESS` | `tcp://*:5560` | ZMQ PULL socket bind address (result-router) |
| `HUB_ZMQ_RECONNECT_INTERVAL_MS` | `5000` | Reconnection interval in ms |
| `PLC_HUB_ZMQ_COMMAND_ADDRESS` | `tcp://*:5556` | REP socket for force commands (diagnostics) |
| `PLC_HUB_ZMQ_STATE_ADDRESS` | `tcp://*:5557` | PUB socket for signal state updates (diagnostics) |
| `PLC_HUB_PUBLISH_INTERVAL` | `100` | Signal state publish interval in ms |

#### Heartbeat Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `HUB_HEARTBEAT_INTERVAL_MS` | `500` | Heartbeat counter increment interval |

#### Result Aggregation

| Variable | Default | Description |
|----------|---------|-------------|
| `HUB_AGGREGATION_EXPECTED_COUNT` | `1` | Expected captures per component |
| `HUB_AGGREGATION_TIMEOUT_MS` | `60000` | Timeout for incomplete aggregations |

#### Modbus Adapter

| Variable | Default | Description |
|----------|---------|-------------|
| `HUB_ADAPTER_MODBUS_ENABLED` | `true` | Enable Modbus TCP adapter |
| `MODBUS_PORT` | `502` | Modbus TCP server port |
| `MODBUS_POLLING_INTERVAL_MS` | `100` | Input register polling interval |

#### OPC UA Adapter

| Variable | Default | Description |
|----------|---------|-------------|
| `HUB_ADAPTER_OPCUA_ENABLED` | `false` | Enable OPC UA adapter |
| `HUB_OPCUA_PORT` | `4840` | OPC UA server port |

#### HTTP Adapter

| Variable | Default | Description |
|----------|---------|-------------|
| `HUB_ADAPTER_HTTP_ENABLED` | `false` | Enable HTTP adapter endpoints |
| `HUB_HTTP_ADAPTER_BASE_PATH` | `/api/http` | Base path for HTTP adapter routes |

## Modbus Register Map

### Holding Registers (Hub → PLC)

PLC reads these registers to get inspection status and results.

| Address | Name | Data Type | Description |
|---------|------|-----------|-------------|
| 0 | Heartbeat | UINT16 | Rolling counter 0-255, increments every 500ms |
| 1 | System State | UINT16 | 0=INIT, 1=READY, 2=BUSY, 99=ERROR |
| 2 | Result State | UINT16 | 0=IDLE, 2=OK, 3=NOK, 4=ERROR |
| 3 | Processing Time (Low) | UINT16 | Total pipeline latency in ms (low word)* |
| 4 | Processing Time (High) | UINT16 | Total pipeline latency in ms (high word)* |
| 5 | Image Count | UINT16 | Number of images processed |
| 6 | Defect Count | UINT16 | Number of defects detected |
| 7 | Capture Complete | UINT16 | 0=In Progress, 1=Complete |
| 8 | Component ID | UINT16 | Reserved - outputs 0 (structure TBD) |

\* **Processing Time** is a 32-bit value split across two 16-bit registers. To reconstruct: `(register4 << 16) | register3`. It measures the total pipeline latency from first capture creation (at backend) to last result arrival at plc-hub.

### Input Registers (PLC → Hub)

PLC writes to these registers to control the Hub.

| Address | Name | Data Type | Description |
|---------|------|-----------|-------------|
| 0 | Trigger | UINT16 | Start inspection signal (rising edge) |
| 1 | Recipe ID | UINT16 | Recipe selection ID (required for trigger) |
| 2 | Reset | UINT16 | Reset/acknowledge signal |

**Note:** Recipe ID is **required** when triggering. If the PLC sends a trigger without a valid Recipe ID, the Hub returns error code 4 (MISSING_RECIPE_ID).

### Error Register (Hub → PLC)

| Address | Name | Data Type | Description |
|---------|------|-----------|-------------|
| 2 | Error Code | UINT16 | Recipe/trigger error code |

**Error Codes:**

| Code | Name | Description |
|------|------|-------------|
| 0 | NONE | No error |
| 1 | RECIPE_NOT_FOUND | Recipe file not found |
| 2 | POST_PROCESSOR_TIMEOUT | ZMQ request to Post-Processor timed out |
| 3 | POST_PROCESSOR_ERROR | Post-Processor returned error |
| 4 | MISSING_RECIPE_ID | No recipeId provided with trigger |
| 5 | REDIS_PUBLISH_FAILED | Failed to publish sequence trigger |

### State Enumerations

**System State:**
```
0 = INITIALIZING  - System starting up
1 = READY         - Ready for new inspection
2 = BUSY          - Inspection in progress
99 = ERROR        - System error
```

**Result State:**
```
0 = IDLE   - No active inspection
2 = OK     - Inspection passed (no defects)
3 = NOK    - Inspection failed (defects found)
4 = ERROR  - Technical error during inspection
```

## OPC UA Node Structure

When OPC UA adapter is enabled, the Hub acts as an OPC UA server with the following address space:

### Node Hierarchy

```
Objects/
└── PLCHub (ns=1;s=PLCHub)
    ├── System/
    │   ├── State (UInt32)
    │   ├── Heartbeat (Byte)
    │   └── Warnings (String - JSON array)
    ├── Inspection/
    │   └── CaptureComplete (Boolean)
    ├── Result/
    │   ├── ComponentId (String) ← OPC UA only
    │   ├── OverallState (UInt32)
    │   ├── TotalProcessingTime (UInt32)
    │   ├── ImageCount (UInt32)
    │   ├── DefectCount (UInt32)
    │   └── FeaturesJson (String - JSON array)
    ├── Control/ (Writable)
    │   ├── Trigger (Boolean)
    │   └── Reset (Boolean)
    └── Job/ (Writable)
        └── RecipeId (String) ← Required for trigger
```

### OPC UA Variables (Hub → PLC)

| Node ID | Data Type | Description |
|---------|-----------|-------------|
| `ns=1;s=PLCHub.System.State` | UInt32 | 0=INIT, 1=READY, 2=BUSY, 99=ERROR |
| `ns=1;s=PLCHub.System.Heartbeat` | Byte | Rolling counter 0-255 |
| `ns=1;s=PLCHub.System.Warnings` | String | JSON array of warning codes |
| `ns=1;s=PLCHub.Inspection.CaptureComplete` | Boolean | Capture complete flag |
| `ns=1;s=PLCHub.Result.ComponentId` | String | Component identifier |
| `ns=1;s=PLCHub.Result.OverallState` | UInt32 | 0=IDLE, 2=OK, 3=NOK, 4=ERROR |
| `ns=1;s=PLCHub.Result.TotalProcessingTime` | UInt32 | Pipeline latency in ms |
| `ns=1;s=PLCHub.Result.ImageCount` | UInt32 | Images processed |
| `ns=1;s=PLCHub.Result.DefectCount` | UInt32 | Defects detected |
| `ns=1;s=PLCHub.Result.FeaturesJson` | String | JSON array of defect features |

### OPC UA Control Variables (PLC → Hub)

| Node ID | Data Type | Description |
|---------|-----------|-------------|
| `ns=1;s=PLCHub.Control.Trigger` | Boolean | Start inspection signal |
| `ns=1;s=PLCHub.Control.Reset` | Boolean | Reset/acknowledge signal |
| `ns=1;s=PLCHub.Job.RecipeId` | String | Recipe ID (required before trigger) |

**Note:** Recipe ID must be set before sending a trigger. If trigger is sent without a valid Recipe ID, the Hub returns an error.

### OPC UA Security

- **v1**: Anonymous authentication only (no certificates required)
- **Endpoint**: `opc.tcp://0.0.0.0:4840/UA/PLCHub`

## HTTP API Interface

When HTTP adapter is enabled, the Hub exposes REST endpoints for the same data model used by Modbus and OPC UA.

**Base path:** `/api/http` (configurable via `HUB_HTTP_ADAPTER_BASE_PATH`)

### Outbound Signal Endpoints (Hub -> Client)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/http/signals` | Get all outbound signals |
| `GET` | `/api/http/signals/system` | Get system signals |
| `GET` | `/api/http/signals/inspection` | Get inspection signals |
| `GET` | `/api/http/signals/result` | Get result signals |
| `GET` | `/api/http/signals/:category/:signal` | Get one signal value (for example `system/state`) |

### Inbound Signal Endpoint (Client -> Hub)

| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| `POST` | `/api/http/signals/inbound` | `{ "path": "control.trigger", "value": true }` | Write inbound control/job signals |

### Valid Inbound Paths

- `control.trigger`
- `control.reset`
- `job.recipeId`

### HTTP Error Behavior

- If HTTP adapter is disabled (`HUB_ADAPTER_HTTP_ENABLED=false`), endpoints return **503 Service Unavailable**.
- Invalid signal paths return **400 Bad Request**.
## Diagnostics & Commissioning

The PLC Hub exposes ZeroMQ endpoints for diagnostics and commissioning via the Assist Frontend:

### Force Command Handler (REP Socket)

**Endpoint**: `PLC_HUB_ZMQ_COMMAND_ADDRESS` (default: `tcp://*:5556`)

Allows the backend to send force commands to override signal values for testing. Uses **NestJS microservice pattern** with custom ZeroMQ transport (based on post-processor implementation).

**Architecture:**
- Custom `ZeroMqTransport` extends `CustomTransportStrategy` from `@nestjs/microservices`
- `ForceCommandController` uses `@MessagePattern('force-signal')` decorator
- Declarative controller-based approach for better testability and maintainability

**Request Format:**
```json
{
  "action": "force-signal",
  "signalName": "SystemReady",
  "value": true
}
```

**Response Format:**
```json
{
  "success": true,
  "error": null
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Error message here"
}
```

**Implementation Details:**
- Transport parses JSON command and extracts `action` as message pattern
- Controller handles business logic via `ForceCommandHandlerService`
- Automatic error handling and response formatting
- Consistent with post-processor ZeroMQ implementation

### Signal State Publisher (PUB Socket)

**Endpoint**: `PLC_HUB_ZMQ_STATE_ADDRESS` (default: `tcp://*:5557`)

Publishes real-time signal state updates for the diagnostics UI:

**Message Format:**
```json
{
  "signalName": "SystemReady",
  "value": true,
  "timestamp": 1704067200000
}
```

**Publishing Behavior:**
- Periodic publishing of all signal states (configurable interval, default 100ms)
- Immediate publishing when signals are forced via force commands
- Only publishes changed values to reduce traffic

**Integration:**
- Backend connects with SUB socket to receive updates
- Updates are forwarded to frontend via WebSocket (`signal-update` event)
- Frontend displays real-time signal states in I/O Control Matrix

## Data Flow

### Inbound Flow (PLC Trigger → Cameras)

The Hub acts as the **Trigger Coordinator** for production inspections:

```
1. PLC sets Trigger=1 and RecipeId (e.g., 42) in input registers
2. ModbusAdapterService detects rising edge on Trigger
3. TriggerCoordinatorService generates unique triggerUid
4. RecipeClientService sends ZMQ REQ to Post-Processor: {recipeId: "42", triggerUid}
5. Post-Processor loads recipe, applies evaluation rules, returns sequenceName
6. RedisService publishes to 'sequence:trigger': {sequenceName, triggerUid}
7. Camera Orchestrator executes sequence with triggerUid
8. Images flow through pipeline with triggerUid for correlation
```

**Synchronous guarantee:** Cameras only trigger AFTER Post-Processor confirms rules are applied.

### Outbound Flow (Inspection Results → PLC)

```
1. Result-router PUSHes metadata to Hub's PULL socket
2. ResultSubscriberService parses the ZMQ message
3. ResultAggregatorService aggregates multiple captures per component
4. SignalMapperService transforms to OutboundSignals
5. AdapterRegistryService broadcasts to all connected adapters
6. ModbusAdapterService writes to holding registers
7. PLC reads updated register values
```

### Result Determination Logic

The Hub trusts the **upstream OK/NOK** from Post-Processor (single source of truth):

- Post-Processor evaluates labels against recipe's evaluation profile
- Hub receives `inspection_result: 'OK' | 'NOK'` in metadata
- Hub writes result to Result State register

## Recipe System Integration

### Trigger Coordinator

The `TriggerCoordinatorService` orchestrates the recipe-based trigger flow:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  PLC sends Trigger + RecipeId                                               │
└─────────────────────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  PLC Hub (Trigger Coordinator)                                              │
│  1. Validate recipeId exists (error if missing)                             │
│  2. Generate triggerUid: timestamp-uuid                                     │
│  3. Send ZMQ REQ to Post-Processor: {recipeId, triggerUid}                  │
│  4. Wait for ZMQ REP (5s timeout)                                           │
│  5. On success: publish Redis 'sequence:trigger'                            │
│  6. On error: write error code to PLC                                       │
└─────────────────────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  Camera Orchestrator receives {sequenceName, triggerUid}                    │
│  Executes sequence, attaches triggerUid to all images                       │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Recipe Client Service

Communicates with Post-Processor via ZMQ REQ/REP:

**Request:**
```json
{
  "recipeId": "42",
  "triggerUid": "1704067200000-ab12cd34"
}
```

**Success Response:**
```json
{
  "status": "ok",
  "sequenceName": "maxion-black",
  "triggerUid": "1704067200000-ab12cd34"
}
```

**Error Response:**
```json
{
  "status": "error",
  "error": "Recipe not found: 42"
}
```

### Recipe Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `HUB_REDIS_HOST` | `redis` | Redis host for sequence trigger publishing |
| `HUB_REDIS_PORT` | `6379` | Redis port |
| `HUB_PP_RECIPE_ENDPOINT` | `tcp://post-processor:5560` | Post-Processor ZMQ endpoint |
| `HUB_PP_RECIPE_TIMEOUT_MS` | `5000` | Recipe request timeout |

## Health Monitoring

### Adapter Health States

The adapter registry monitors adapter health and implements automatic recovery:

- **Exponential Backoff**: Retry intervals start at 5s, max 60s
- **Health Check Interval**: Every 10 seconds
- **Auto-Recovery**: Automatic reconnection when devices come back online

### Health Endpoints

```
GET /health          - Overall service health
GET /health/adapters - Adapter-specific health states
```

## Development

### Prerequisites

- Node.js 20+
- Docker (for containerized development)
- `@nestjs/microservices` package (for ZeroMQ transport)

### Local Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Run with debug
npm run dev:debug

# Lint code
npm run lint

# Run tests
npm test
```

### Testing with Modbus Client

A Python test client is provided in `tools/modbus_client.py`:

```bash
# Install dependencies
pip install pymodbus

# Run the test client (connects to localhost:1502)
python tools/modbus_client.py

# Connect to specific host
python tools/modbus_client.py --host 192.168.1.10 --port 502

# Read status only (no triggers)
python tools/modbus_client.py --status-only
```

### Testing with OPC UA Client

A Python test client is provided in `tools/opcua_client.py`:

```bash
# Install dependencies
pip install opcua
# or for Python 3.7+:
pip install asyncua

# Run the test client (connects to localhost:4840, uses recipe 42)
python tools/opcua_client.py

# Use a specific recipe
python tools/opcua_client.py --recipe 42

# Connect to specific host
python tools/opcua_client.py --url opc.tcp://192.168.1.10:4840

# Send single trigger and exit
python tools/opcua_client.py --once --recipe 42

# Read status only (no triggers)
python tools/opcua_client.py --status-only
```

**Note:** The client sets `Job.RecipeId` before sending triggers. Use `--recipe` to specify which recipe ID to use (default: 42).

### Testing with HTTP Client

A Python test client is provided in `tools/http_client.py`:

```bash
# Install dependencies
pip install requests

# Run the test client (connects to http://localhost:5010, uses recipe 42)
python tools/http_client.py

# Send single trigger and exit
python tools/http_client.py --once --recipe 42

# Read status only (no triggers)
python tools/http_client.py --status-only

# Connect to specific host
python tools/http_client.py --url http://192.168.1.10:5010
```

### Docker

```bash
# Build production image
docker build -t plc-hub .

# Run container
docker run -p 5010:5010 -p 502:502 \
  -e HUB_ZMQ_ADDRESS=tcp://*:5560 \
  -e MODBUS_PORT=502 \
  plc-hub
```

### Exposed Ports

| Port | Protocol | Description |
|------|----------|-------------|
| 5010 | HTTP | Health check endpoints |
| 502 | Modbus TCP | PLC communication (configurable) |
| 4840 | OPC UA | OPC UA server (configurable) |
| 5560 | ZeroMQ | Result-router connection (PULL) |
| 5556 | ZeroMQ | Force command handler (REP) - diagnostics |
| 5557 | ZeroMQ | Signal state publisher (PUB) - diagnostics |

## Project Structure

```
src/
├── main.ts                    # Application entry point (connects HTTP + microservice)
├── app.module.ts              # Root module
├── config/                    # Configuration module
├── core/                      # Domain types, interfaces, enums
│   ├── enums/
│   ├── interfaces/
│   └── types/
├── zeromq/                    # ZeroMQ integration
│   ├── zeromq-transport.ts    # Custom NestJS microservice transport (REP)
│   ├── force-command.controller.ts  # Controller for force commands
│   ├── force-command-handler.service.ts  # Business logic for force commands
│   ├── signal-state-publisher.service.ts  # PUB socket for state updates
│   ├── result-subscriber.service.ts  # PULL socket for result-router
│   └── zeromq.service.ts      # ZeroMQ socket management
├── signal-mapper/             # Signal translation
├── result-aggregator/         # Multi-capture aggregation
├── heartbeat/                 # Heartbeat generation
├── redis/                     # Redis pub/sub for sequence triggers
├── recipe-client/             # ZMQ REQ client for Post-Processor
├── trigger-coordinator/       # Trigger flow orchestration
├── trigger-error-state/       # Error state management for PLC
├── adapters/                  # Protocol adapters
│   ├── adapter-registry.service.ts
│   ├── modbus/
│   │   ├── modbus-adapter.service.ts
│   │   ├── modbus-server.service.ts
│   │   └── constants/
│   └── opcua/
│       ├── opcua-adapter.service.ts
│       ├── opcua-server.service.ts
│       └── constants/
├── health/                    # Health endpoints
├── debug/                     # Debug endpoints
└── logger/                    # Logging infrastructure

tools/
├── modbus_client.py           # Modbus test client
├── opcua_client.py            # OPC UA test client
└── http_client.py             # HTTP test client

config/
├── standard_signals.json      # Signal definitions
└── modbus_register_map.json   # Modbus-specific mappings
```

## Architecture Notes

### ZeroMQ Communication Patterns

The PLC Hub uses different ZeroMQ patterns for different purposes:

1. **PULL Socket** (`HUB_ZMQ_ADDRESS`): Receives inspection results from result-router (one-way, fire-and-forget)
2. **REP Socket** (`PLC_HUB_ZMQ_COMMAND_ADDRESS`): Handles force commands via NestJS microservice pattern (request-reply)
3. **PUB Socket** (`PLC_HUB_ZMQ_STATE_ADDRESS`): Publishes signal state updates (one-way, publish-subscribe)
4. **REQ Socket** (in `RecipeClientModule`): Requests recipes from Post-Processor (request-reply)

### NestJS Microservice Pattern

The force command handler uses NestJS microservice pattern for better architecture:

- **Custom Transport**: `ZeroMqTransport` extends `CustomTransportStrategy`
- **Controller-Based**: `ForceCommandController` with `@MessagePattern` decorator
- **Separation of Concerns**: Transport handles socket management, controller handles routing, service handles business logic
- **Consistency**: Matches post-processor implementation pattern

## Future Extensions

- **MQTT Adapter**: For IoT/cloud integration
- **Inbound Signal Processing**: Act on trigger/reset signals from PLC
- **Dynamic Register Mapping**: Runtime-configurable register addresses
- **OPC UA Certificate Security**: PKI-based authentication
