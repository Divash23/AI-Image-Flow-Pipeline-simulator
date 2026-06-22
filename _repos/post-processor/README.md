# Post-Processor Service

A NestJS microservice that processes image data using ZeroMQ for communication and Redis for pub/sub messaging.

## Overview

This service receives image data and metadata through a ZeroMQ REP socket, processes it, and optionally forwards it to another service through a ZeroMQ REQ socket. The service uses Confidence Threshold ability to filter out low-confidence predictions to improve overall system accuracy. Processing results and service status are published to Redis channels for other services to consume.

## Tech Stack

- NestJS framework
- ZeroMQ for messaging
- Redis for pub/sub communication
- MySQL database
- TypeORM for database operations

## Setup

### Prerequisites

- Node.js 20+
- MySQL database
- ZeroMQ library
- Redis server

### Environment Variables

Copy `.env.example` to `.env` and adjust the values:

```bash
cp .env.example .env
```

Key environment variables:

```
# ZeroMQ Configuration
PP_ZMQ_INPUT=your_input_address         # Input socket binding address
PP_ZMQ_OUTPUT=your_output_address       # Output socket connection address
PP_ZEROMQ_TIMEOUT=your_timeout          # ZeroMQ timeout in ms

# Redis Configuration
PP_REDIS_URL=redis                      # Redis server hostname
PP_REDIS_PORT=6379                      # Redis server port
PP_REDIS_PASSWORD=                      # Redis password (if any)
PP_REDIS_PUBLISH_RESULTS=true           # Enable/disable publishing to Redis (default: true)

# Logging Configuration
PP_LOG_LEVEL=your_log_level
PP_LOG_PATH=your_log_path

# Database Configuration
PP_DB_HOST=your_db_host
PP_DB_PORT=your_db_port
PP_DB_USER=your_db_user
PP_DB_PASS=your_db_pass
PP_DB_NAME=your_db_name

# Confidence Threshold
PP_CONFIDENCE_THRESHOLD=0.5             # Confidence threshold (0-1) for filtering predictions
```

### Installation

```bash
npm install
```

### Running the Service

Development mode:
```bash
npm run dev
```

Production mode:
```bash
npm run build
npm run start:prod
```

## Architecture

### Core Components

- **ZeroMqService**: Handles ZeroMQ socket operations
- **ComponentService**: Processes incoming data and forwards it to the next service
- **RedisService**: Manages Redis pub/sub communication
- **AppTransport**: Custom NestJS transport strategy for ZeroMQ
- **ConfigService**: Manages application configuration
- **RecipeService**: Handles recipe and evaluation profile loading for PLC-triggered inspections

### Data Flow

1. Service receives data on the ZeroMQ REP socket
2. Service publishes "processing" status to Redis
3. Data is processed by the ComponentService
4. Processing results are published to Redis
5. Processed data is optionally forwarded to another service via ZeroMQ REQ socket
6. Service publishes "online" status to Redis

## Redis Integration

### Configurable Redis Publishing

The service allows enabling or disabling Redis publishing through a single environment variable:

- `PP_REDIS_PUBLISH_RESULTS`: Controls whether processing results and status updates are published to Redis (default: true)

This provides flexibility for different deployment scenarios:
- Set to `true` for full Redis integration (default)
- Set to `false` to run without Redis dependency or when Redis publishing is not needed

### Error Handling and Fault Tolerance

The Redis integration is designed with fault tolerance in mind:

1. **Graceful Degradation**: Redis errors are caught and logged but don't affect the main data processing flow
2. **Connection Retries**: Automatic reconnection attempts if Redis connection is lost
3. **Publish Guards**: All Redis operations are wrapped in try/catch blocks

This ensures that the core functionality of the service (processing data and forwarding via ZeroMQ) continues to work even if Redis is unavailable or misconfigured.

### Redis Channels

The service uses the following standardized channels:

| Channel Name | Purpose | Direction |
|-------------|---------|-----------|
| `status:processor` | Processor status updates | Publish |
| `processing_result` | Processing results | Publish |
| `config:update` | Configuration updates | Subscribe |
| `command:restart` | Service restart commands | Subscribe |

These channels are defined in the RedisChannelEnum:

```typescript
export enum RedisChannelEnum {
  PROCESSOR_STATUS = 'status:processor',
  PROCESSING_RESULT = 'processing_result',
  CONFIG_UPDATE = 'config:update',
  COMMAND_RESTART = 'command:restart',
}
```

### Published Data

#### 1. Processor Status

The service automatically publishes its status to the `status:processor` channel at these key lifecycle points:
- Service startup → "online"
- Beginning of processing → "processing"
- End of processing → "online"
- Service shutdown → "offline"

Format:
```json
{
  "status": "online|offline|processing",
  "timestamp": "2023-07-21T12:34:56.789Z"
}
```

#### 2. Processing Results

The service publishes processing results to the `processing_result` channel after each component is processed.

**Structure:**
```typescript
export interface ProcessingResultDto {
  processingOutput: {
    confidence: number;            // Highest confidence from all labels
    confidenceThreshold?: number;  // Threshold used for validation
    result: 'OK' | 'NOK' | 'NONE'; // Overall inspection result
  };
  metaData: MetaDataDto;           // Original metadata with processing status
}
```

**Example:**
```json
{
  "processingOutput": {
    "confidence": 0.95,
    "confidenceThreshold": 0.7,
    "result": "OK"
  },
  "metaData": {
    "filename": "image123.jpg",
    "componentId": "component123",
    "captureId": "camera1",
    "componentType": 42,
    "inspectionJson": {
      "labels": {
        "label1": {
          "confidence": 0.95,
          "value": "value1",
          "xy": [10, 20, 100, 200]
        }
      }
    },
    "timestamp": 1677689450000,
    "height": 1080,
    "width": 1920,
    "processingStatus": "success"
  }
}
```

### Result Calculation Logic

1. **Confidence Determination**:
   - The service examines all labels in `inspectionJson.labels`
   - It finds the highest confidence value among all labels
   - This value becomes the overall confidence score

2. **Result Classification**:
   - If confidence ≥ threshold → "OK"
   - If confidence < threshold → "NOK"
   - If no labels present → "NONE"

3. **Processing Status**:
   - `SUCCESS`: Processing completed successfully
   - `FAILURE`: Failed due to missing labels
   - `LOW_CONFIDENCE`: Failed due to low confidence
   - `ERROR`: Error occurred during processing
   - `PENDING`: Processing is in progress

### Integration Examples

#### Sending Configuration Updates

Use Redis CLI to update service configuration:
```bash
redis-cli publish config:update '{"confidenceThreshold": 0.8}'
```

#### Subscribing to Results

**Using Redis CLI:**
```bash
redis-cli subscribe processing_result
redis-cli subscribe status:processor
```

**Using Node.js with ioredis:**
```javascript
import Redis from 'ioredis';
import { RedisChannelEnum } from './redis.enum';

const redis = new Redis({ host: 'redis', port: 6379 });

redis.subscribe(
  RedisChannelEnum.PROCESSING_RESULT, 
  RedisChannelEnum.PROCESSOR_STATUS
);

redis.on('message', (channel, message) => {
  console.log(`Received from ${channel}:`, JSON.parse(message));
});
```

## Message Patterns

The service exposes the following message patterns:

### `tile` - Image Processing

Processes image data and metadata from cameras.

Input format:
```
[ImageBuffer, MetaDataDto]
```

### `recipe` - Recipe Loading (PLC Hub Integration)

Handles recipe load requests from PLC Hub during production triggers. This pattern is used in the synchronous trigger flow to ensure evaluation rules are applied before cameras capture images.

**Request format:**
```json
{
  "recipeId": "42",
  "triggerUid": "1704067200000-ab12cd34"
}
```

**Response format:**
```json
{
  "status": "ok",
  "sequenceName": "maxion-black",
  "triggerUid": "1704067200000-ab12cd34"
}
```

**Error response:**
```json
{
  "status": "error",
  "error": "Recipe not found: 42"
}
```

**Flow:**
1. PLC Hub sends ZMQ REQ with recipeId
2. Post-Processor loads recipe from file system
3. Post-Processor loads evaluation profile referenced by recipe
4. Active trigger state is set (`setActiveTrigger`)
5. Response includes sequenceName for Camera Orchestrator

## Recipe System

The Post-Processor acts as the **Recipe Resolver** in the production trigger flow, loading recipes and evaluation profiles from the file system and applying label-based evaluation rules.

### Recipe Service Methods

| Method | Description |
|--------|-------------|
| `loadRecipe(recipeId)` | Load recipe JSON from factory or custom path |
| `loadEvaluationProfile(profileId)` | Load and cache evaluation profile |
| `setActiveTrigger(triggerUid, recipe, profile)` | Set active trigger state for stale image detection |
| `getActiveTrigger()` | Get current trigger state |
| `clearActiveTrigger()` | Clear trigger state (used for manual uploads) |
| `isCurrentTrigger(triggerUid)` | Validate image belongs to current trigger |

### Trigger State Management

The service tracks the active trigger to:
1. **Correlate images** with the correct recipe/evaluation profile
2. **Detect stale images** from previous triggers (discarded when `triggerUid` doesn't match)
3. **Clear state for manual uploads** (images uploaded via UI use default thresholds)

### Evaluation Logic

When processing images, the service applies label rules from the active evaluation profile:

```typescript
interface LabelRules {
  nokLabels: string[];              // Labels that indicate defects
  labelThresholds?: Record<string, number>;  // Per-label confidence thresholds
  defaultThreshold: number;         // Fallback threshold (0-1)
}
```

**Result determination:**
1. For each detected label, check if it's in `nokLabels`
2. If yes, compare confidence against threshold (`labelThresholds[label]` or `defaultThreshold`)
3. If any defect label exceeds threshold → `inspection_result = 'NOK'`
4. If no defects exceed threshold → `inspection_result = 'OK'`

### Recipe Environment Variables

```env
# Recipe/Profile Paths
PP_FACTORY_RECIPES_PATH=/data/recipes/factory    # Read-only factory recipes
PP_CUSTOM_RECIPES_PATH=/data/recipes/custom      # User-created custom recipes
PP_FACTORY_PROFILES_PATH=/data/profiles/factory  # Read-only factory profiles
PP_CUSTOM_PROFILES_PATH=/data/profiles/custom    # User-created custom profiles
```

### Volume Mounts (Docker)

```yaml
post-processor:
  volumes:
    - ./recipes/factory:/data/recipes/factory:ro     # Factory recipes (read-only)
    - ./profiles/factory:/data/profiles/factory:ro   # Factory profiles (read-only)
    - recipe-data:/data/recipes/custom               # Custom recipes (writable)
    - profile-data:/data/profiles/custom             # Custom profiles (writable)
```

### Recipe File Format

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

### Evaluation Profile File Format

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

## Docker

Build the Docker image:

```bash
docker build -t post-processor .
```

Run the container:

```bash
docker run -d \
  -e PP_ZMQ_INPUT=tcp://*:3333 \
  -e PP_ZMQ_OUTPUT=tcp://next-service:5556 \
  -e PP_REDIS_URL=redis \
  -e PP_REDIS_PORT=6379 \
  -e PP_REDIS_PUBLISH_RESULTS=true \
  -e PP_DB_HOST=db \
  -e PP_DB_PORT=3306 \
  -e PP_DB_USER=app \
  -e PP_DB_PASS=app \
  -e PP_DB_NAME=app \
  -e PP_LOG_LEVEL=debug \
  -e PP_LOG_PATH=logs/app.log \
  -e PP_CONFIDENCE_THRESHOLD=0.7 \
  --name post-processor \
  post-processor
```

## Development

### Project Structure

```
src/
├── modules/
│   ├── component/       # Main business logic (image processing, evaluation)
│   ├── config/          # Configuration management
│   ├── recipe/          # Recipe and evaluation profile loading
│   ├── redis/           # Redis integration
│   └── zeromq/          # ZeroMQ integration
├── app.bootstrap.ts     # Application bootstrap logic
├── app.module.ts        # Main application module
├── app.transport.ts     # Custom ZeroMQ transport (REP socket)
└── main.ts             # Application entry point
```

### Testing

```bash
npm test
```