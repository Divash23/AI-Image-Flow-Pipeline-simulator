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
│   ├── config-hub-settings/    # Config hub persistent data (tenant credentials, cached config)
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
   - Edit `.env` to set your database credentials and device name
   - Label mappings and tenant credentials are configured via the frontend UI after startup (see Tenant Configuration below) — no manual `.env` entries needed for them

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

## Tenant Configuration (Config Hub)

Label mappings, bearer tokens, Azure credentials, and model selection are no longer configured via `.env` files. They are fetched automatically from the AI.SEE Core tenant and distributed to all services via Redis by the **config hub** service.

### One-time Setup via the Frontend UI

1. Open `http://{machine-ip}:8080` and log in with admin credentials
2. Click the **Settings** icon (top right) → select **Tenant Config**
3. In the **Tenant Credentials** section, enter:
   - **Tenant URL** — e.g. `https://your-tenant.eu3.aisee.software`
   - **Username** and **Password**
4. Click **Load Projects** → select your project from the dropdown
5. Select the AI model from the **Model** dropdown (shows name and epoch)
6. Click **Save & Fetch**

The config hub logs in, fetches bearer token, Azure creds, compression quality, and label mappings, then pushes everything to Redis. The **Fetch Status** section updates to show `Last fetch successful` with a timestamp.

**All downstream services (backend, image-saver, uploader) pick up the config automatically** — no restart needed after the first fetch.

### Verifying the Setup

In the **Fetch Status** section:
- **Uploader config** should show `present`
- **Labels** should show `present`
- Click **Inspect** to see the raw Redis payload (Azure account key is masked)

Use **Refresh Now** to force a re-fetch at any time (e.g. after model changes on the tenant).

### Token Auto-Refresh

The config hub re-logs in every 30 minutes and updates the bearer token in Redis automatically. No manual intervention is required.

### Frontend Label Colors

Label names come from the tenant model — no `BCK_LABELS_MAPPING` in `.env` needed. Colors for each defect class in the UI are configured in `config/frontend-config.json`:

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

The key must match the label name from the tenant model exactly (case-sensitive). If a label arrives that has no color entry, the frontend will show it with a default color.

## Label Configuration — AI.SEE Core (Tenant Side)

Labels are defined on the tenant project and fetched automatically by the config hub. The config hub reads the label mapping from the selected model's class mappings (`hyperparameter.class_mappings`) — no manual `.env` configuration is needed on the line inspector side.

> **Development tenant example:** `https://development.eu3.aisee.software` (Project ID: 202)

### Step 1 — Navigate to Labels

1. Log into the AI.SEE Core platform
2. Select your project from the projects page
3. In the left sidebar, click **Labels**
4. You will see a table with columns: **Core Class ID**, **Label**, **Label category**, **Label color**

### Step 2 — Add Label Classes

1. Click the **+** button — a new row is created automatically
2. Type the label name (e.g. `Scratch`)
3. Select a **label category**
4. Pick a **label color**
5. Repeat for each label

> ⚠️ Label names are **case-sensitive**. After adding or renaming labels on the tenant, click **Refresh Now** in the frontend Tenant Config tab to push the updated mapping to all services.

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

Tenant credentials, project ID, model info, and Azure credentials are **not** set in `.env`. They are fetched from the tenant by the config hub and delivered to the uploader via Redis (`config:hub:uploader`).

The uploader blocks on startup until the Redis key is populated. Complete the Tenant Configuration setup (see above) before the uploader will start processing.

### AI Labels Upload Configuration

Since uploader **v3.5.0**, both **manual** (human) and **AI** (automatic) labels are uploaded by default. No `SKIP_AUTOMATIC_LABELS` env var is needed.

The model UUID and epoch are provided automatically by the config hub based on the model selected in **Settings → Tenant Config**. If no model is selected, AI labels are skipped with a warning in the uploader logs — manual labels are always uploaded regardless.

To disable AI label uploads and upload only manual labels, set in `.env`:

```env
SKIP_AUTOMATIC_LABELS=true
```

> After changing this, restart the uploader:
> ```bash
> docker compose restart uploader
> ```

### AI Label Class Mapping

Label mappings are configured in the frontend under **Settings → Tenant Config**. The config hub fetches them from the selected model's class mappings and distributes them to image-saver via Redis automatically — no `.env` changes needed.

If AI label events are being dropped with an error in the image-saver logs, the config hub hasn't fetched the labels yet. Check that tenant credentials are set and a model is selected in **Settings → Tenant Config**.

To verify the mapping is present in Redis:
```bash
docker compose exec redis redis-cli GET config:hub:labels
```
Should return a JSON object like `{"1":"Kratzer","2":"Kleber","3":"Kerbe"}`. If it returns `(nil)`, the config hub hasn't fetched the labels yet.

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
   - Open Settings → Tenant Config → check that Fetch Status shows `Last fetch successful` and Labels shows `present`
   - If not, click **Refresh Now** and check the config hub logs: `docker compose logs -f config-hub`
   - Verify label names on the tenant model match what you expect (case-sensitive)

5. **AI labels not uploading to Core:**
   - Ensure the uploader is on **v3.5.0 or newer**: `docker compose images uploader`
   - Ensure a model is selected in **Settings → Tenant Config** and the fetch succeeded — the model UUID and epoch must be present for AI labels to upload
   - Check uploader logs for `Skipping automatic labels: modelUuid not configured` — if seen, re-select the model in Tenant Config and click **Save & Fetch**
   - Restart uploader: `docker compose restart uploader`

6. **Uploader stuck waiting for config:**
   - The uploader blocks until `config:hub:uploader` is populated in Redis
   - Complete Tenant Configuration setup via the frontend first, then the uploader will proceed automatically
   - Check config hub logs: `docker compose logs -f config-hub`
