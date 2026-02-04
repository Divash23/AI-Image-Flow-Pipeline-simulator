# AI.SEE Production Setup

Self-contained production deployment for the AI.SEE Line Inspector system.

## Folder Structure

```
production/
├── docker-compose.yml          # Production compose with versioned tags
├── .env                        # Environment configuration
├── config/
│   ├── camera-settings.json    # Camera configuration
│   ├── frontend-config.json    # Frontend UI configuration
│   └── dummy-inference-result.json  # Engine simulator response
├── results/                    # Inspection results (IMS + backend)
├── uploader/                   # Upload queue
├── redis/                      # Redis persistence
├── predicted/                  # EVC predicted data
├── sequences/                  # Camera orchestrator sequences
│   └── example-sequence.json
└── README.md                   # This file
```

## Prerequisites

- Docker and Docker Compose installed
- Access to Azure Container Registry (craisee.azurecr.io)
- Network access to camera hardware (if using real cameras)
- **When using the real AI engine (not simulator):** NVIDIA GPU, NVIDIA Container Toolkit, nvidia runtime

## GPU Requirements for Real Engine

The default docker-compose uses the **engine simulator** (no GPU needed). When replacing it with the **real AI engine** for production, **GPU resources must be allocated**:

```yaml
engine:
  image: craisee.azurecr.io/engine:latest
  deploy:
    resources:
      reservations:
        devices:
          - driver: nvidia
            count: 1
            capabilities: [gpu]
```

## Quick Start

1. **Login to Azure Container Registry:**
   ```bash
   docker login craisee.azurecr.io
   ```

2. **Configure environment:**
   - Edit `.env` to adjust settings as needed
   - Update `config/camera-settings.json` for your camera setup

3. **Start all services:**
   ```bash
   docker-compose up -d
   ```

4. **Access the frontend:**
   - Open http://localhost:8080 in your browser
   - phpMyAdmin: http://localhost:8190

## Services

| Service | Port | Description |
|---------|------|-------------|
| Frontend | 8080 | AI.SEE Assist UI |
| Backend API | 5100 | REST API |
| Backend WebSocket | 5101 | Real-time updates |
| Redis | 6379 | Message broker |
| MySQL | 8406 | Database |
| phpMyAdmin | 8190 | Database admin |
| Uploader API | 9190 | Upload service |
| Camera Orchestrator | 3101 | Sequence management |
| PLC Hub | 5010 | PLC communication |

## Configuration

### Camera Settings
Edit `config/camera-settings.json` to configure:
- Exposure time
- Gain settings
- Trigger mode
- Strobe settings

### Frontend Configuration
Edit `config/frontend-config.json` to configure:
- Backend connection
- Defect types and colors
- UI options

### Capture Sequences
Add sequence files to `sequences/` directory. See `example-sequence.json` for format.

## Data Directories

- `results/` - Inspection results and images
- `uploader/` - Queue for cloud upload
- `predicted/` - Engine prediction data
- `redis/` - Redis persistence data

## Uploader Configuration

The system is configured to upload to the development tenant:
- Host: https://development.eu3.aisee.software/
- Project ID: 202

Update `.env` for production deployment:
```
AI_SEE_CORE_HOST=https://your-tenant.eu3.aisee.software/
AI_SEE_CORE_AUTH_USERNAME=your-username
AI_SEE_CORE_AUTH_PASSWORD=your-password
PROJECT_ID=your-project-id
```

## Common Operations

**View logs:**
```bash
docker-compose logs -f [service-name]
```

**Restart a service:**
```bash
docker-compose restart [service-name]
```

**Stop all services:**
```bash
docker-compose down
```

**Stop and remove volumes:**
```bash
docker-compose down -v
```

## Troubleshooting

1. **Camera not connecting:**
   - Check `CAMERA_IP` in docker-compose.yml
   - Verify network connectivity
   - Check camera-settings.json configuration

2. **Database issues:**
   - Wait for MySQL healthcheck to pass
   - Check MySQL logs: `docker-compose logs db`

3. **Frontend not loading:**
   - Ensure backend is running
   - Check browser console for errors
   - Verify CORS settings
