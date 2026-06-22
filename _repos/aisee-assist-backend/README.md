# AI.SEE Assist Backend

NestJS backend service for the AI.SEE Assist visual inspection system. Provides APIs for managing camera sequences, inspection results, and real-time communication with camera hardware.

## Architecture Overview

```
┌─────────────────┐     HTTP/WS     ┌─────────────────┐     Redis      ┌─────────────────────┐
│    Frontend     │◄───────────────►│     Backend     │◄──────────────►│  Camera Orchestrator│
└─────────────────┘                 └────────┬────────┘                └──────────┬──────────┘
                                             │                                    │
                                    ZeroMQ   │                           Redis    │
                                             ▼                                    ▼
                                    ┌─────────────────┐                ┌─────────────────────┐
                                    │  Engine Vision  │                │   GenICam Adapter   │
                                    │   Connector     │                │   (per camera)      │
                                    └─────────────────┘                └─────────────────────┘
```

## Sequence Configuration

Sequences define multi-step image acquisition workflows that coordinate camera timing, lighting, and capture settings.

### Sequence Storage

Sequences are stored as JSON files in two locations:
- **Backend sequences**: `SEQUENCES_PATH` (default: `/app/sequences`)
- **Orchestrator sequences**: `ORCHESTRATOR_SEQUENCES_PATH` (default: `../../sequences` - camera-orchestrator)

### Sequence Format

```json
{
  "name": "my-inspection-sequence",
  "description": "Multi-camera inspection workflow",
  "sequence": [
    {
      "start_time_ms": 0,
      "image": ["cam1", "cam2"],
      "light": ["cam1"],
      "light_start_offset": 10,
      "filename": "%timestamp%_%cam%",
      "camera_settings": {
        "exposure_time_us": 5000,
        "gain": 4.0,
        "strobe_duration_us": 20000,
        "strobe_delay_us": 0
      }
    }
  ]
}
```

### Camera Connection

The backend communicates with cameras through:

1. **Redis Pub/Sub** - Triggering sequences and camera capture
   - `sequence:trigger` - Trigger orchestrator sequences
   - `camera:sequence` - Load sequence to all cameras
   - `camera{N}:sequence` - Load sequence to specific camera
   - `camera{N}` - Trigger specific camera

2. **ZeroMQ** - Direct camera communication and image reception
   - Camera discovery via status ports
   - Manual capture triggering

3. **Docker API** - Automatic camera discovery
   - Scans for running `genicam-adapter` containers
   - Extracts `CAMERA_ID`, `CAMERA_IP`, `CAMERA_STATUSPORT` from container environment

### Triggering a Sequence

```bash
# Via Redis (recommended for orchestrator)
redis-cli PUBLISH sequence:trigger '{"sequenceName": "my-inspection-sequence"}'

# Via API
curl -X POST http://localhost:5000/camera-settings/sequence/trigger \
  -H "Content-Type: application/json" \
  -d '{"sequenceName": "my-inspection-sequence"}'
```

## Config Hub Integration

The backend proxies requests to the config hub service and subscribes to label updates from Redis.

### Label Mapping

Labels are no longer configured via `BCK_LABELS_MAPPING`. Instead, the backend subscribes to the `config:hub:updated` Redis channel and reloads `config:hub:labels` live whenever the config hub pushes new data. The in-memory label mapping is updated without a restart.

If no label mapping has been delivered yet (tenant not yet configured), inspection result processing will log an explicit error and drop the event rather than silently producing unlabelled results.

### Config Hub API Proxy

The backend exposes the following routes (admin role required), which proxy to the config hub:

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/config-hub/status` | Fetch status |
| `GET` | `/api/config-hub/source` | Stored source (password omitted) |
| `PUT` | `/api/config-hub/source` | Save credentials + project selection |
| `POST` | `/api/config-hub/refetch` | Trigger a manual data refresh |
| `GET` | `/api/config-hub/projects` | List projects from tenant |
| `GET` | `/api/config-hub/models` | List models for the stored project |
| `GET` | `/api/config-hub/redis-payload` | Current Redis key contents (Azure key masked) |

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `CONFIG_HUB_URL` | URL of the config hub service | `http://localhost:4010` |
| `BCK_PORT` | Backend HTTP port | 3000 |
| `BCK_DB_HOST` | MySQL host | localhost |
| `BCK_DB_PORT` | MySQL port | 3306 |
| `BCK_REDIS_URL` | Redis host | localhost |
| `BCK_REDIS_PORT` | Redis port | 6379 |
| `BCK_ZEROMQ_HOST` | ZeroMQ host | localhost |
| `BCK_ZEROMQ_PORT` | ZeroMQ port | 5555 |
| `BCK_ZMQ_HUB_COMMAND` | PLC Hub command endpoint (REQ) | tcp://localhost:5556 |
| `BCK_ZMQ_HUB_STATE` | PLC Hub state endpoint (SUB) | tcp://localhost:5557 |
| `SEQUENCES_PATH` | Backend sequences directory | /app/sequences |
| `ORCHESTRATOR_SEQUENCES_PATH` | Orchestrator sequences | ../../sequences |
| `APP_CAMERA_{N}_ADDRESS` | Camera ZeroMQ address | - |
| `APP_CAMERA_{N}_SETTINGS_PATH` | Camera settings file | - |
| `ASSIST_FEATURE_PLC_DIAGNOSTICS` | Enable PLC Diagnostics UI | false |

## API Endpoints

### Sequences

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/sequences` | List all sequences |
| GET | `/sequences/:id` | Get sequence by ID |
| POST | `/sequences` | Create sequence |
| PUT | `/sequences/:id` | Update sequence |
| DELETE | `/sequences/:id` | Delete sequence |
| POST | `/sequences/:id/select` | Load sequence to camera(s) |
| POST | `/sequences/:id/start` | Load and trigger sequence |

### Camera Settings

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/camera-settings` | Get camera settings |
| POST | `/camera-settings` | Update camera settings |
| GET | `/camera-settings/ids` | Get all camera IDs |
| GET | `/camera-settings/sequences` | Get orchestrator sequences |
| GET | `/camera-settings/discover` | Discover active cameras |
| POST | `/camera-settings/sequence/trigger` | Trigger orchestrator sequence |

### Manual Inspection

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/manual-inspection/camera/all/trigger` | Trigger all cameras |
| POST | `/manual-inspection/camera/:index/trigger` | Trigger specific camera |

### PLC Diagnostics

The PLC Diagnostics feature provides a commissioning dashboard for monitoring and controlling PLC signals. Requires `ADMIN` role and feature flag `ASSIST_FEATURE_PLC_DIAGNOSTICS`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/hub/configuration` | Get PLC signal configuration from `customer_signals.json` |
| GET | `/api/hub/signal-states` | Get current state of all signals |
| GET | `/api/hub/force-mode` | Get force mode status (enabled/disabled) |
| POST | `/api/hub/force-mode` | Enable/disable force mode for signal injection |
| POST | `/api/hub/force-signal` | Force a signal value (requires force mode enabled) |

**WebSocket Events** (`/ws/hub/traffic-monitor`):
- `signal-update` - Real-time signal state updates from PLC Hub
- `protocol-log` - Live fieldbus protocol traffic log

**ZeroMQ Integration**:
- Command endpoint: `BCK_ZMQ_HUB_COMMAND` (default: `tcp://localhost:5556`) - REQ socket for force commands
- State endpoint: `BCK_ZMQ_HUB_STATE` (default: `tcp://localhost:5557`) - SUB socket for signal state updates

### Recipes

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/recipes` | List all recipes (factory + custom) |
| GET | `/recipes/active` | Get currently active recipe |
| GET | `/recipes/:id` | Get recipe by ID |
| POST | `/recipes` | Create custom recipe (requires feature flag) |
| PUT | `/recipes/:id` | Update custom recipe |
| DELETE | `/recipes/:id` | Delete custom recipe |
| POST | `/recipes/:id/clone` | Clone factory recipe to custom |
| POST | `/recipes/:id/select` | Select recipe for preview/testing |

### Evaluation Profiles

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/recipes/evaluation-profiles` | List all evaluation profiles |
| GET | `/recipes/evaluation-profiles/:id` | Get evaluation profile by ID |
| POST | `/recipes/evaluation-profiles` | Create custom profile (requires feature flag) |
| PUT | `/recipes/evaluation-profiles/:id` | Update custom profile |
| DELETE | `/recipes/evaluation-profiles/:id` | Delete custom profile (blocked if in use) |

## Development

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- Redis
- MySQL 8.0+

### Setup

```bash
# Install dependencies
npm install

# Start in development mode
npm run start:dev

# Build for production
npm run build
npm run start:prod
```

### Running with Docker

The service runs within the `line-inspector-default-dev-npm` development environment:

```bash
cd line-inspector-default-dev-npm
npm run shell
npm install
npm run dev:backend
```

## WebSocket Events

The backend emits real-time events via Socket.IO:

| Event | Description |
|-------|-------------|
| `inspection:start` | Inspection started |
| `inspection:progress` | Progress update |
| `inspection:complete` | Inspection completed |
| `camera-settings` | Camera settings changed |
| `data` | New image/result data |

### PLC Diagnostics WebSocket (`/ws/hub/traffic-monitor`)

| Event | Description |
|-------|-------------|
| `signal-update` | Real-time signal state update from PLC Hub (signal name, value, timestamp) |
| `protocol-log` | Live fieldbus protocol traffic log entry (direction, address, value, timestamp) |

## Recipe System

The Backend provides REST APIs for managing recipes and evaluation profiles. This is the **UI/REST layer only** - the critical trigger flow is handled by PLC Hub and Post-Processor.

### Feature Flags

| Variable | Default | Description |
|----------|---------|-------------|
| `ASSIST_FEATURE_CUSTOM_RECIPES` | `true` | Enable custom recipe/profile management |
| `ASSIST_FEATURE_CUSTOM_SEQUENCES` | `true` | Enable custom sequence editing |

### Recipe Storage

Recipes and profiles are stored as JSON files in a layered filesystem:

```
/data/recipes/factory/      # Read-only factory recipes
/data/recipes/custom/       # User-created custom recipes

/data/profiles/factory/     # Read-only factory profiles
/data/profiles/custom/      # User-created custom profiles
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `RECIPES_FACTORY_PATH` | `/data/recipes/factory` | Factory recipes path |
| `RECIPES_CUSTOM_PATH` | `/data/recipes/custom` | Custom recipes path |
| `EVAL_PROFILES_FACTORY_PATH` | `/data/profiles/factory` | Factory profiles path |
| `EVAL_PROFILES_CUSTOM_PATH` | `/data/profiles/custom` | Custom profiles path |
| `ACTIVE_RECIPE_PATH` | `/data/config/active_recipe.json` | Active recipe config |

### Recipe Data Model

```json
{
  "id": "42",
  "name": "Maxion Black Rim",
  "description": "Standard inspection for black painted rims",
  "source": "factory",
  "isLocked": true,
  "sequenceName": "maxion-black",
  "evaluationProfileId": "strict-quality",
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

### Evaluation Profile Data Model

```json
{
  "id": "strict-quality",
  "name": "Strict Quality Check",
  "source": "factory",
  "isLocked": true,
  "labelRules": {
    "nokLabels": ["scratch", "dent", "crack"],
    "labelThresholds": {
      "scratch": 0.7,
      "crack": 0.3
    },
    "defaultThreshold": 0.5
  }
}
```

### Validation Rules

- **ID Uniqueness**: Cannot create custom recipe with same ID as factory recipe
- **Referential Integrity**: Cannot delete profile referenced by recipes
- **Factory Protection**: Factory recipes/profiles are read-only

## Related Services

- **camera-orchestrator**: Sequence execution and camera coordination
- **genicam-adapter**: GigE Vision camera interface
- **engine-vision-connector**: AI inference engine bridge
- **post-processor**: Recipe resolution and evaluation during PLC triggers
- **plc-hub**: Trigger coordination and PLC communication
  - Provides ZeroMQ REP socket for force commands (`BCK_ZMQ_HUB_COMMAND`)
  - Provides ZeroMQ PUB socket for signal state updates (`BCK_ZMQ_HUB_STATE`)
