# ImageSaver Configuration via ZeroMQ

The ImageSaver service now supports runtime configuration via ZeroMQ messages. This allows backend services to dynamically configure settings without requiring service restarts.

## Configurable Settings

### `imagesUploadEnabled`
- **Type**: `boolean`
- **Description**: Controls whether images are uploaded to the uploader service or stored locally
- **Default**: `true`
- **Storage**: Persisted in Redis and synced across all ImageSaver instances

## ZeroMQ Configuration Protocol

The ImageSaver backend ZeroMQ endpoint (`IMS_ZMQ_BCK`) accepts configuration messages in addition to manual annotation messages.

### Message Format

#### GET Request
```json
{
  "action": "GET",
  "key": "imagesUploadEnabled"
}
```

#### SET Request
```json
{
  "action": "SET",
  "key": "imagesUploadEnabled",
  "value": true
}
```

### Response Format
```json
{
  "success": true,
  "key": "imagesUploadEnabled",
  "value": true
}
```

#### Error Response
```json
{
  "success": false,
  "key": "imagesUploadEnabled",
  "error": "Configuration error: Redis connection failed"
}
```

## Implementation Details

1. **Persistence**: Configuration changes are persisted in Redis with the key `images_upload_enabled`
2. **Real-time Updates**: Changes are published to Redis pub/sub and automatically applied to all ImageSaver instances
3. **Fallback**: If Redis is unavailable, the service defaults to local storage mode
4. **Backward Compatibility**: Existing manual annotation messages continue to work unchanged

## Usage Examples

### Node.js/TypeScript
```typescript
import { socket } from 'zeromq';

const sock = socket('req');
sock.connect('tcp://localhost:5556'); // IMS_ZMQ_BCK address

// Get current setting
await sock.send(['', JSON.stringify({
  action: 'GET',
  key: 'imagesUploadEnabled'
})]);

const [, response] = await sock.receive();
const result = JSON.parse(response.toString());
console.log('Current setting:', result.value);

// Set new value
await sock.send(['', JSON.stringify({
  action: 'SET',
  key: 'imagesUploadEnabled',
  value: false
})]);

const [, setResponse] = await sock.receive();
console.log('Setting updated:', JSON.parse(setResponse.toString()));

sock.close();
```

### Python
```python
import zmq
import json

context = zmq.Context()
socket = context.socket(zmq.REQ)
socket.connect("tcp://localhost:5556")

# Get current setting
get_request = {
    "action": "GET",
    "key": "imagesUploadEnabled"
}
socket.send_multipart([b"", json.dumps(get_request).encode()])
_, response = socket.recv_multipart()
result = json.loads(response.decode())
print(f"Current setting: {result['value']}")

# Set new value
set_request = {
    "action": "SET",
    "key": "imagesUploadEnabled",
    "value": False
}
socket.send_multipart([b"", json.dumps(set_request).encode()])
_, set_response = socket.recv_multipart()
print(f"Setting updated: {json.loads(set_response.decode())}")

socket.close()
context.term()
```

## Configuration Keys

| Key | Type | Description | Default |
|-----|------|-------------|---------|
| `imagesUploadEnabled` | `boolean` | Enable/disable image uploading to uploader service | `true` |

## Error Handling

The configuration handler provides detailed error messages for:
- Unknown configuration keys
- Invalid value types
- Redis connection failures
- JSON parsing errors

All errors are returned in the response with `success: false` and a descriptive error message. 