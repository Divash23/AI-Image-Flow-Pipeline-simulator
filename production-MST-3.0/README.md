# AI.SEE Production Setup

## TLDR

AI.SEE Line Inspector is a vision-based quality inspection system. Industrial cameras (managed by **Lumina**) capture images of components on a production line. Images flow through the AI pipeline — **EVC → Engine → Post-Processor → Result-Router** — and results are served to the **Frontend** via the **Backend**. Defect images and labels are uploaded to **AI.SEE Core** (cloud) via the **Uploader**.

**To get started:** configure `.env` and labels first, run `login-to-registry.sh` to authenticate with the registry (credentials from DevOps — Sevada), then run `docker compose up -d`. Open `http://{machine-ip}:8080` for the inspection UI and `http://{machine-ip}:8000` for camera setup (Lumina).

> `{machine-ip}` is the IP address of the machine where the system is deployed. All services run on that machine — they are not accessible via `localhost` from a developer's browser unless port-forwarded.

## Folder Structure

```
production/
├── docker-compose.yml          # Production compose with versioned tags
├── .env                        # Environment configuration
├── config/
│   ├── cameras.json            # Lumina camera config (auto-generated on first save, persisted across restarts)
│   ├── frontend-config.json    # Frontend UI configuration (labels, colors, backend URL)
│   ├── customer_signals.json   # PLC signal mapping configuration
│   ├── dummy-inference-result.json  # Engine simulator response template
│   ├── nginx/                  # Nginx reverse proxy configuration
│   │   ├── nginx.conf
│   │   └── conf.d/
│   │       ├── localhost.conf                  # HTTP config (always active)
│   │       └── localhost-ssl.conf.disabled     # HTTPS config (enable manually)
│   └── certs/                  # SSL certificates
│       └── localhost/          # Localhost certificates
├── grafana/
│   └── provisioning/           # Grafana dashboard and datasource provisioning
│       ├── dashboards/
│       └── datasources/
├── results/                    # Inspection results and images
├── uploader/                   # Upload queue for AI.SEE Core
├── redis/                      # Redis persistence
├── predicted/                  # EVC predicted data
├── sequences/                  # Lumina capture sequences
│   └── example-sequence.json   # Example multi-step sequence
└── README.md                   # This file
```

## Deployment Location

- Deploy in `/data` — preferred location, typically a dedicated high-speed SSD
- If `/data` is not available, use `/opt` as a fallback

**Example:**
```bash
cd /data
git clone <repo> production-setup
cd production-setup/production-MST-3.0
```

> ⚠️ Never deploy on the OS drive (e.g. `/home` or `/root`). Running out of disk space on the OS drive will crash the entire machine, not just the inspection system.

## Prerequisites

- Docker and Docker Compose installed
- Access to Azure Container Registry (craisee.azurecr.io)
- Network access to camera hardware (if using real cameras)
- **When using the real AI engine (not simulator):** NVIDIA GPU, NVIDIA Container Toolkit, nvidia runtime

## GPU Requirements for Real Engine

When using the real AI engine instead of the simulator, add GPU allocation to `docker-compose.yml`:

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
   Run the provided script — registry credentials (username and password) can be obtained from DevOps (Sevada):
   ```bash
   ./login-to-registry.sh
   ```

2. **Configure environment:**
   - Edit `.env` to set your database credentials, device name, and uploader tenant
   - Configure label mappings in `.env` (`BCK_LABELS_MAPPING`) and `config/frontend-config.json` (`VITE_HUMAN_DEFECT_TYPES`)

3. **Start all services:**
   ```bash
   docker compose up -d
   ```

4. **Set up cameras in Lumina:**
   - Open `http://{machine-ip}:8000` — click **Hardware Setup**
   - Click **Discover Cameras**, select network interfaces, click **Start**
   - Once cameras appear, click the edit icon (✎) on each row to set its name and IP
   - Open **Sequence Builder** to create capture sequences (see Lumina section below)

5. **Access the services:**
   - Frontend UI: `http://{machine-ip}:8080`
   - HTTPS (if configured): `https://{machine-ip}` or `https://{domain}`
   - Lumina: `http://{machine-ip}:8000`
   - phpMyAdmin: `http://{machine-ip}:8190`
   - Grafana: `http://{machine-ip}:3000`

## Services

| Service | Port | Description |
|---------|------|-------------|
| Nginx | 8080 | HTTP reverse proxy (main entry point) |
| Nginx | 443 | HTTPS reverse proxy (if enabled) |
| Frontend | - | AI.SEE Assist UI (served via nginx) |
| Backend API | 5100 | REST API |
| Backend WebSocket | 5101 | Real-time inspection updates |
| Lumina | 8000 | Camera control, ring light & sequence orchestration |
| Redis | 6379 | Message broker |
| MySQL | 8406 | Database |
| phpMyAdmin | 8190 | Database admin UI |
| Grafana | 3000 | Analytics dashboards |
| Uploader API | 9190 | Upload service to AI.SEE Core |
| PLC Hub | 5010 | PLC communication (Modbus/OPC UA) |

## Lumina — Camera Control & Sequence Orchestration

**Access the Lumina UI at:** `http://{machine-ip}:8000`

> Lumina runs with `network_mode: host` so it can directly access the host network interfaces where cameras are connected. This is required for GigE Vision camera discovery.

### Step 1 — Discover Cameras

1. Open `http://{machine-ip}:8000` in your browser
2. Go to the **Hardware Setup** screen
3. Click **Discover Cameras** — a dialog appears listing available network interfaces
4. Select the interfaces your cameras are connected to and click **Start**
5. Discovered cameras appear in the list automatically

> If no cameras appear, check that the camera is powered on, connected to the correct network interface, and that the interface is on the same subnet as the camera.

### Step 2 — Configure Camera Identity

Click the edit icon (✎) on a camera row to edit its details:

- **Name** — a human-readable label used to reference the camera in sequences
- **IP Address** — static IP to assign to the camera on the network

Click **Save** to apply. Camera identity is automatically saved to `config/cameras.json` and restored on every restart.

> Camera positions can also be adjusted by dragging them in the **Spatial Topology** view on the right side of the Hardware Setup screen.

For global image and strobe settings (pixel format, strobe polarity, GigE packet size, etc.), open **Shared Settings** via the ☰ menu in the top-right header.

### Step 3 — Set Up Capture Sequences

Each sequence contains steps — each step defines which cameras capture and which ring lights fire (multi-angle photometry). To create a sequence:
1. Go to the **Sequence Builder** tab in the Lumina UI
2. Click **+ New Sequence** and give it a name
3. Click **+ Add Step** for each capture step
4. For each step, select which cameras capture (Image Cameras) and which ring lights fire (Ring Lights)
5. Expand **Camera & Light Settings** to set per-step exposure time, gain, strobe duration and strobe delay
6. Click **Save**

Sequences are saved as JSON files in the `sequences/` directory and are automatically available to the inspection pipeline. See `sequences/example-sequence.json` for the file format.

### Triggering a Sequence

Sequences are triggered automatically by the inspection pipeline via Redis. The backend publishes to the `sequence:trigger` channel with the sequence name when an inspection starts.

You can also trigger a sequence manually from the Lumina UI for testing.

## Label Configuration — Line Inspector

Configure labels in two places — both must use **exactly the same names**.

### Backend — `.env`

```env
BCK_LABELS_MAPPING={"1":"Scratch","2":"Dent","3":"Stain","4":"Crack","5":"Chip","6":"Discoloration"}
```

- The **keys** (1, 2, 3...) are the numeric class IDs produced by the AI engine
- The **values** are the label names — these must exactly match what is configured on the AI.SEE Core tenant
- The number of labels and their IDs depend on the AI model being used — confirm with the data science team if unsure

### Frontend — `config/frontend-config.json`

```json
"VITE_HUMAN_DEFECT_TYPES": {
    "Scratch":       { "color": "#FF57221A", "textColor": "#FF5722" },
    "Dent":          { "color": "#9C27B01A", "textColor": "#9C27B0" },
    "Stain":         { "color": "#4CAF501A", "textColor": "#4CAF50" },
    "Crack":         { "color": "#2196F31A", "textColor": "#2196F3" },
    "Chip":          { "color": "#FFC1071A", "textColor": "#FFC107" },
    "Discoloration": { "color": "#6073741A", "textColor": "#607374" }
}
```

- The **key** is the label name — must exactly match the values in `BCK_LABELS_MAPPING`
- `color` — background color of the label chip in the UI (hex with alpha)
- `textColor` — text color of the label chip

> ⚠️ If the label names don't match between backend and frontend, manual annotations and AI predictions will show inconsistent labels in the UI.

## Label Configuration — AI.SEE Core (Tenant Side)

Label names must match the line inspector **exactly** — the uploader matches by name. Mismatches mean defect data will not be linked.

> **Development tenant example:** `https://development.eu3.aisee.software` (Project ID: 202)

### Step 1 — Navigate to Labels

1. Log into the AI.SEE Core platform
2. Select your project from the projects page
3. In the left sidebar, click **Labels**
4. You will see a table with columns: **Core Class ID**, **Label**, **Label category**, **Label color**

### Step 2 — Add Label Classes

For each label defined in `BCK_LABELS_MAPPING` on the line inspector, add a matching entry here:

1. Click the **+** button — a new row is created automatically
2. Type the label name (e.g. `Scratch`) — must match **exactly** (case-sensitive) with the line inspector
3. Select a **label category**
4. Pick a **label color**
5. Repeat for each label

> ⚠️ Label names are **case-sensitive**. `Scratch` and `scratch` are treated as different labels. Always use the exact same casing as in `BCK_LABELS_MAPPING`.

### API Alternative (Automated Setup)

Instead of using the UI, labels can be created programmatically. This is useful when setting up multiple deployments.

**1. Authenticate to get a token:**
```bash
POST https://{tenant-host}/api/backend/auth/login
Content-Type: application/json

{ "username": "your-username", "password": "your-password" }
```

**2. Create a label:**
```bash
POST https://{tenant-host}/api/backend/options/top
Authorization: Bearer {token}
Content-Type: application/json

{ "label": "", "value": "false", "order": 1 }
```
Response contains the `uuid` of the new label.

**3. Set the label name, category and color:**
```bash
PATCH https://{tenant-host}/api/backend/options/{uuid}
Authorization: Bearer {token}
Content-Type: application/json

{ "label": "Scratch" }
```
```bash
PATCH https://{tenant-host}/api/backend/options/{uuid}
Authorization: Bearer {token}
Content-Type: application/json

{ "value": "unclear" }
```
```bash
PATCH https://{tenant-host}/api/backend/options/{uuid}
Authorization: Bearer {token}
Content-Type: application/json

{ "color": "#FF5722" }
```

Repeat steps 2–3 for each label class.

## Domain Configuration

Each deployment needs its own domain and HTTPS — contact someone from the DevOps team (Sevada, etc.) with the machine IP and desired domain name. They will configure DNS and provide the domain.

**Example domain:**
```
https://customer-name.aisee.software
```

### HTTPS Configuration

HTTP works on port 8080 out of the box. HTTPS on port 443 is disabled by default — enable it with the steps below.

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

3. **Generate certificates:**
   ```bash
   cd config/certs/localhost
   mkcert -key-file server.key -cert-file server.crt localhost 127.0.0.1 ::1 {machine-ip}
   ```
   > For production access via domain, replace `localhost` with `{domain}` instead.

4. **Enable HTTPS nginx config:**
   ```bash
   mv config/nginx/conf.d/localhost-ssl.conf.disabled config/nginx/conf.d/localhost-ssl.conf
   ```

5. **Restart nginx:**
   ```bash
   docker compose restart nginx
   ```

6. **Access via HTTPS:** `https://localhost` (local) or `https://{machine-ip}` (remote)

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
docker compose restart nginx
```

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

### AI Labels Upload Configuration

By default, only **manual** (human) labels are uploaded — AI predictions are skipped (`SKIP_AUTOMATIC_LABELS=true`). When enabled, components with AI-detected defects will display a red frame. To enable, you need the `MODEL_UUID` and `MODEL_EPOCH` of the target model.

#### Step 1 — Find the Model UUID and Epoch

**Using Chrome DevTools (self-service):**

1. Log into the AI.SEE Core platform and open your project
2. Go to **Project Settings** → click **"Choose model"**
3. Select a model by name — any model will work
4. Open **Chrome DevTools** (F12) → go to the **Network** tab
5. Navigate to the **Lab** page
6. In the Network tab, find the request for the model you selected — click on it and open the **Preview** tab
7. Look for the `uuid` and `selectedEpoch` fields in the response:
   ```json
   {
     "uuid": "006cce51-0393-4e1f-a685-2ecd954e3190",
     "selectedEpoch": 1,
     ...
   }
   ```
8. If `selectedEpoch` is `null` — select a different model and repeat

**Alternative:** Contact someone from the data science team (Khadim, Waly, etc.) and ask them to provide the `MODEL_UUID` and `MODEL_EPOCH` for the target model.

#### Step 2 — Configure `.env`

```env
SKIP_AUTOMATIC_LABELS=false
MODEL_UUID=006cce51-0393-4e1f-a685-2ecd954e3190
MODEL_EPOCH=1
```

#### Step 3 — Restart the Uploader

```bash
docker compose restart uploader
```

> ⚠️ If `MODEL_UUID` or `MODEL_EPOCH` are not set and `SKIP_AUTOMATIC_LABELS=false`, the uploader will throw an error and stop uploading entirely. Always set both values before enabling.

## Common Operations

**View logs for a service:**
```bash
docker compose logs -f [service-name]
```

**Restart a service:**
```bash
docker compose restart [service-name]
```

**Stop all services:**
```bash
docker compose down
```

**Stop and remove volumes (⚠️ deletes all data):**
```bash
docker compose down -v
```

**Pull latest images:**
```bash
docker compose pull
docker compose up -d
```

## Troubleshooting

1. **Cameras not discovered in Lumina:**
   - Ensure the camera is powered on and connected to the correct network interface
   - Check that the camera and host machine are on the same subnet
   - Open Lumina at `http://{machine-ip}:8000` → **Hardware Setup** → click **Discover Cameras**
   - Check Lumina logs: `docker compose logs -f aisee-lumina`

2. **Database issues:**
   - Wait for MySQL healthcheck to pass (can take up to 30 seconds on first start)
   - Check MySQL logs: `docker compose logs db`

3. **Frontend not loading:**
   - Ensure backend is running: `docker compose ps`
   - Check browser console for errors
   - Verify backend is accessible at `http://{machine-ip}:5100/health`

4. **Labels not appearing after upload:**
   - Verify label names in `BCK_LABELS_MAPPING` exactly match label names on the Core tenant (case-sensitive)
   - Check uploader logs: `docker compose logs -f uploader`

5. **AI labels not uploading:**
   - Ensure `SKIP_AUTOMATIC_LABELS=false` in `.env`
   - Ensure `MODEL_UUID` and `MODEL_EPOCH` are set in `.env`
   - Restart uploader: `docker compose restart uploader`
