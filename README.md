# AI.SEE Default Line Inspector Project

This project contains the development environment and scripts for the AI.SEE Default Line Inspector application.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [GPU Requirements for Real Engine](#gpu-requirements-for-real-engine)
3. [Getting Started](#getting-started)
4. [Launching the Development Environment](#launching-the-development-environment)
5. [Forking for project](#forking-for-project)
6. [Available Scripts](#available-scripts)
7. [Tenant Configuration (Config Hub)](#tenant-configuration-config-hub)
8. [Loading precomputed engine results from JSON files](#loading-precomputed-engine-results-from-json-files)
9. [Stopping the Environment](#stopping-the-environment)
10. [Troubleshooting](#troubleshooting)

## Prerequisites

- Docker
- Docker Compose
- Node.js (for local development)
- Git
- Azure Container Registry access

## GPU Requirements for Real Engine

The default docker-compose uses the **engine simulator**, which does not require a GPU. When replacing the simulator with the **real AI engine** for production deployment, **GPU resources must be allocated** to the engine container.

Add the following to the engine service in docker-compose:

```yaml
engine:
  image: craisee.azurecr.io/engine:latest  # Real engine image
  deploy:
    resources:
      reservations:
        devices:
          - driver: nvidia
            count: 1
            capabilities: [gpu]
```

**Prerequisites:** NVIDIA GPU with CUDA support, NVIDIA Container Toolkit installed, Docker configured with nvidia runtime.

## Getting Started

1. Clone this repository:
   ```
   git clone https://gitlab.elunic.software/ai.see/line-operator/modular-software-toolkit/line-inspector-default-dev-npm.git
   cd line-inspector-default-dev-npm
   ```

2. Set up your environment variables:
   Create a `.env` file in the root directory and add any necessary environment variables. (Consult with your team for the required variables.)

## Launching the Development Environment

To start the development environment:

1. Log in to the Azure Container Registry and pull the necessary Docker images:

   **Note:** You will need the Azure service principal password to authenticate. Contact DevOps to obtain the password, then replace `{password}` in `dev-tools/login-to-registry.sh` with the actual password before running this command.

   ```
   npm run pull

2. Create a .env.local file in the root directory and add any necessary environment variables. 
   ```
   cp .env.example .env.local
   ```
   

3. Launch the development environment:
   ```
   npm run shell
   ```

   This command will:
   - Build the Docker images
   - Start the Docker containers
   - Drop you into a shell inside the main container

4. Once inside the container, install the dependencies:
   ```
   npm install
   ```

   This will install dependencies for all services (backend, frontend, and post-processor).

5. After the installation is complete, start the services:
   ```
   npm run dev
   ```

   This will concurrently start the backend, frontend, and post-processor services.

6. Access the frontend via http://localhost:5173

7. Simulate a test image
   ```
   npm run example
   ```

   This will copy a predefined image into the file-watcher

## Development Without Private Registry Access

If you don't have access to the private Azure Container Registry (craisee.azurecr.io), you can build the engine simulator locally:

1. Clone the engine-simulator repository:
   ```
   git clone https://gitlab.elunic.software/ai.see/line-operator/modular-software-toolkit/engine-simulator.git engine-simulator
   ```

2. Build the engine-simulator Docker image:
   ```
   cd engine-simulator
   docker build -t engine-simulator:local .
   cd ..
   ```

3. Update the `docker-compose.dev.yml` file to use the local image:
   - Change line 53 from:
     ```yaml
     image: craisee.azurecr.io/engine-simulator:latest
     ```
     to:
     ```yaml
     image: engine-simulator:local
     ```

4. Comment out non-critical services in `docker-compose.dev.yml`:
   - Comment out the `phpmyadmin` service (lines 95-105)
   - Comment out the `network-manager` service (lines 113-121)
   - Remove `phpmyadmin` and `network-manager` from the `depends_on` list in the `app` service (lines 25-26)

5. Follow the normal launch steps starting from `npm run shell`

## Forking for project

### Project Naming

If you're forking this repository for a specific project, update the project name in the `package.json` file:
```json
{
  "name": "aisee-line-inspector-acme",
  "config": {
    "project_name": "aisee-line-inspector-acme"
  }
}
```

### Customer Logo

Place your logo as `customerLogos/logo.png` (PNG format with transparency recommended).

## Available Scripts

- `npm run pull`: Log in to the Azure Container Registry and pull necessary Docker images
- `npm install`: Install dependencies for all services
- `npm run dev`: Start all services in development mode
- `npm run dev:backend`: Start only the backend service
- `npm run dev:frontend`: Start only the frontend service
- `npm run dev:post-processor`: Start only the post-processor service
- `npm run lint`: Run linting on all services
- `npm run shell:stop`: Stop the Docker environment
- `npm run shell:join`: Join an already running Docker container

## Tenant Configuration (Config Hub)

Label mappings, bearer tokens, Azure credentials, and model selection are no longer configured via `.env` files. They are fetched automatically from the AI.SEE Core tenant and distributed to all services via Redis by the **config hub** service.

### Setup via the Frontend UI

1. Start the dev environment (`npm run dev`)
2. Open the frontend url and navigate to **Settings** (gear icon, top right) → **Tenant Config**
3. In the **Tenant Credentials** section, enter:
   - **Tenant URL** — e.g. `https://development.eu3.aisee.software`
   - **Username** and **Password**
4. Click **Load Projects** → select your project from the dropdown
5. Select the AI model from the **Model** dropdown (shows name and epoch)
6. Click **Save & Fetch**

The config hub logs in, fetches the bearer token, Azure credentials, compression quality, and label mappings, then pushes everything to Redis. All downstream services (backend, image-saver, uploader) pick up the config automatically — no restart needed.

### Token Auto-Refresh

The config hub re-authenticates every 30 minutes and updates the bearer token in Redis automatically. No manual intervention is required. The interval is configurable via `TOKEN_REFRESH_INTERVAL_MS` in `.env`.

### Frontend Label Colors

Label names come from the tenant model — no `BCK_LABELS_MAPPING` in `.env` is needed. Colors for each defect class in the UI are configured in `config/frontend-config.json` under `VITE_HUMAN_DEFECT_TYPES`. The key must match the label name from the tenant model exactly (case-sensitive).

## Loading precomputed engine results from JSON files

1. Enable loading precomputed engine results from JSON files:
   Add `EVC_ENABLE_MOCK_ENGINE_JSON=true` to your .env file.

2. Add JSON file to `/predicted_data` folder.

3. Simulate a test image
   ```
   npm run example
   ```

4. Check logs if the JSON files are loaded correctly:
   ```
   docker-compose logs -f engine-vision-connector
   ```
   There should be something like this:
   ```
   engine-vision-connector | [info] Read engineInspectionJson from /app/predicted_data/connector-crosstaping_capture1_station0_1726231876.json
   ```
   
## Stopping the Environment

To stop the Docker environment:

1. Exit the shell in the container (type `exit` or use Ctrl+D)
2. Run:
   ```
   npm run shell:stop
   ```

## Troubleshooting

If you encounter any issues with native dependencies (like `zeromq`), try the following steps:

1. Rebuild the Docker images:
   ```
   npm run shell:build
   ```

2. Restart the environment:
   ```
   npm run shell
   ```

3. Once inside the container, remove the `node_modules` directories and reinstall:
   ```
   rm -rf _repos/*/node_modules
   npm install
   ```

4. Start the services again:
   ```
   npm run dev
   ```

If issues persist, consult with your team or check the project's issue tracker.