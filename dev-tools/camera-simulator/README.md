# Camera Simulator

A test service that simulates camera behavior for testing the recipe system without real camera hardware.

## Overview

The Camera Simulator:
1. Subscribes to Redis channels for trigger messages
2. Generates test images when triggered
3. Sends images via ZMQ REQ socket with proper metadata

This mimics the behavior of `genicam-adapter` for integration testing.

## Trigger Channels

- `sequence:trigger` - Messages from PLC Hub (recipe system)
- `camera:trigger` - Messages from Camera Orchestrator

## Usage

### With docker-compose

```bash
# Start the simulator along with other services
docker compose -f docker-compose.dev.yml up camera-simulator

# Or build and run
docker compose -f docker-compose.dev.yml up --build camera-simulator
```

### Standalone Docker

```bash
# Build the image
docker build -t camera-simulator:dev ./dev-tools/camera-simulator

# Run the container
docker run --rm \
  -e REDIS_HOST=localhost \
  -e REDIS_PORT=6379 \
  -e ZMQ_IMAGE_ENDPOINT=tcp://localhost:5555 \
  --network host \
  camera-simulator:dev
```

### Manual Testing

Send a trigger message via Redis:

```bash
# Sequence trigger (from PLC Hub)
redis-cli PUBLISH sequence:trigger '{"triggerUid":"test-123","recipeId":"42","sequenceName":"default"}'

# Camera trigger (from Camera Orchestrator)
redis-cli PUBLISH camera:trigger '{"cameraId":"*","captureId":"cap-001","image_count":1}'
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `CAMERA_ID` | `sim-cam-1` | Camera identifier |
| `REDIS_HOST` | `redis` | Redis server hostname |
| `REDIS_PORT` | `6379` | Redis server port |
| `REDIS_PASSWORD` | (empty) | Redis password |
| `ZMQ_IMAGE_ENDPOINT` | `tcp://engine-vision-connector:5555` | ZMQ endpoint for sending images |
| `ZMQ_TIMEOUT_MS` | `5000` | ZMQ send/receive timeout |
| `SEQUENCE_TRIGGER_CHANNEL` | `sequence:trigger` | Redis channel for sequence triggers |
| `CAMERA_TRIGGER_CHANNEL` | `camera:trigger` | Redis channel for camera triggers |
| `IMAGE_WIDTH` | `640` | Generated image width |
| `IMAGE_HEIGHT` | `480` | Generated image height |
| `IMAGE_CHANNELS` | `3` | Number of color channels (1=grayscale, 3=RGB) |
| `TEST_PATTERN` | `gradient` | Test image pattern |
| `LOG_LEVEL` | `INFO` | Logging level |

## Test Patterns

- `gradient` - Horizontal gradient (default)
- `noise` - Random noise
- `solid` - Solid color (changes each frame)
- `checkerboard` - Checkerboard pattern

## Message Format

### Trigger Message (Input)

```json
{
  "triggerUid": "unique-trigger-id",
  "recipeId": "42",
  "sequenceName": "default-sequence",
  "cameraId": "*",
  "image_count": 1,
  "image_interval_ms": 0,
  "traceabilityId": "optional-trace-id",
  "batchId": "optional-batch-id"
}
```

### Image Metadata (Output)

```json
{
  "counter": 1,
  "timestamp": 1704067200000,
  "cols": 640,
  "rows": 480,
  "channels": 3,
  "componentId": "component-1704067200000",
  "cameraId": "sim-cam-1",
  "captureId": "sim-cam-1-000001",
  "filename": "sim_sim-cam-1_000001.jpg",
  "capture_duration_ms": 10,
  "triggerUid": "unique-trigger-id",
  "sequenceUid": "unique-trigger-id",
  "recipeId": "42",
  "sequenceName": "default-sequence",
  "image_index": 0,
  "image_count": 1
}
```

## ZMQ Message Format

Images are sent as multi-part ZMQ messages:

1. **Frame 1**: Raw image bytes (numpy array as bytes)
2. **Frame 2**: JSON metadata string

The simulator uses REQ/REP pattern and waits for acknowledgment after each image.
