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
│   ├── dummy-inference-result.json  # Engine simulator response
│   ├── nginx/                  # Nginx reverse proxy configuration
│   │   ├── nginx.conf
│   │   └── conf.d/
│   │       ├── localhost.conf                  # HTTP config (always active)
│   │       └── localhost-ssl.conf.disabled     # HTTPS config (enable manually)
│   └── certs/                  # SSL certificates
│       └── localhost/          # Localhost certificates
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
   - HTTP: http://localhost:8080
   - HTTPS: https://localhost (requires setup, see HTTPS Configuration)
   - phpMyAdmin: http://localhost:8190

## Services

| Service | Port | Description |
|---------|------|-------------|
| Nginx | 8080 | HTTP reverse proxy |
| Nginx | 443 | HTTPS reverse proxy (if enabled) |
| Frontend | - | AI.SEE Assist UI (via nginx) |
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

### HTTPS Configuration

The frontend is served via nginx reverse proxy. HTTP works out of the box on port 8080. HTTPS on port 443 is disabled by default and requires certificate setup.

#### Trusted HTTPS with mkcert (Recommended)

Use [mkcert](https://github.com/FiloSottile/mkcert) to generate locally-trusted certificates without browser warnings.

##### Linux (Ubuntu/Debian)

1. **Install mkcert:**
   ```bash
   sudo apt install libnss3-tools
   curl -JLO "https://dl.filippo.io/mkcert/latest?for=linux/amd64"
   chmod +x mkcert-v*-linux-amd64
   sudo mv mkcert-v*-linux-amd64 /usr/local/bin/mkcert
   ```

2. **Install the local CA:**
   ```bash
   mkcert -install
   ```

3. **Generate localhost certificates:**
   ```bash
   cd config/certs/localhost
   mkcert -key-file server.key -cert-file server.crt localhost 127.0.0.1 ::1
   ```

4. **Enable HTTPS nginx config:**
   ```bash
   mv config/nginx/conf.d/localhost-ssl.conf.disabled config/nginx/conf.d/localhost-ssl.conf
   ```

5. **Restart nginx:**
   ```bash
   docker-compose restart nginx
   ```

6. **Access via HTTPS:** https://localhost

##### WSL2 (Windows Subsystem for Linux)

When running in WSL2, browsers run on Windows and need the CA installed in Windows too:

1. **Complete steps 1-5 from Linux setup above**

2. **Copy CA certificate to Windows:**
   ```bash
   cp "$(mkcert -CAROOT)/rootCA.pem" /mnt/c/Users/Public/mkcert-rootCA.crt
   ```

3. **Install CA in Windows (choose one method):**

   **GUI method:**
   - Double-click `C:\Users\Public\mkcert-rootCA.crt`
   - Click "Install Certificate..." → "Local Machine" → Next
   - Select "Place all certificates in the following store" → Browse
   - Select "Trusted Root Certification Authorities" → OK → Next → Finish

   **PowerShell (run as Administrator):**
   ```powershell
   Import-Certificate -FilePath "C:\Users\Public\mkcert-rootCA.crt" -CertStoreLocation Cert:\LocalMachine\Root
   ```

4. **Restart your browser** and access https://localhost

#### Self-Signed Certificates (Browser Warnings)

If you don't need trusted certificates, use OpenSSL (browsers will show security warnings):

```bash
# Generate self-signed certificate
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout config/certs/localhost/server.key \
  -out config/certs/localhost/server.crt \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

# Enable HTTPS config
mv config/nginx/conf.d/localhost-ssl.conf.disabled config/nginx/conf.d/localhost-ssl.conf

# Restart nginx
docker-compose restart nginx
```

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
