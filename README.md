# AI.SEE Line Inspector — Practical Assignment

## Assignment Brief

### Objective

Set up and run the full AI.SEE Line Inspector development pipeline locally. Upload an image through the web UI and verify that it is processed end-to-end, with inspection results displayed in the interface.

### Prerequisites

- Docker and Docker Compose
- Node.js
- Git

### Success Criteria

- [ ] Development environment starts without errors
- [ ] Frontend is accessible at http://localhost:5173
- [ ] An image is uploaded via drag-and-drop in the UI
- [ ] The image passes through the full pipeline (engine simulator)
- [ ] Inspection results are visible in the UI

### Deliverables

1. Screenshot of the UI showing the processed image and inspection result
2. Brief note (5–10 sentences): which steps you followed, any issues encountered, and how you resolved them

### Pipeline Overview

```
UI (drag & drop) → Backend → File Watcher → Engine Simulator → Result Router → Post-Processor → UI (results)
```

The default setup uses the **engine simulator** — no GPU or tenant credentials are required.

---

## Table of Contents

1. [Setup Options](#setup-options)
2. [Getting Started](#getting-started)
3. [Development Without Private Registry Access](#development-without-private-registry-access)
4. [Completing the Assignment](#completing-the-assignment)
5. [Launching With Azure Registry Access](#launching-with-azure-registry-access)
6. [Stopping the Environment](#stopping-the-environment)
7. [Troubleshooting](#troubleshooting)

---

## Setup Options

This repository supports two setup paths. **Read both before you start.**

| Option | When to use |
|--------|-------------|
| [Without private registry](#development-without-private-registry-access) | **Trainees and anyone without Azure access** |
| [With Azure registry](#launching-with-azure-registry-access) | Internal team members with registry credentials |

**If you do not have Azure Container Registry access, you must follow [Development Without Private Registry Access](#development-without-private-registry-access).** That is the only viable path for this assignment.

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Divash23/AI-Image-Flow-Pipeline-simulator.git
cd AI-Image-Flow-Pipeline-simulator
```

### 2. Environment configuration

```bash
cp .env.local.example .env.local
```

---

## Development Without Private Registry Access

*Primary path for this assignment.*

### 1. Clone and build the engine simulator

```bash
git clone https://github.com/Divash23/Engine-Simulator.git engine-simulator
cd engine-simulator
docker build -t engine-simulator:local .
cd ..
```

### 2. Update `docker-compose.dev.yml`

**Engine image** — change the `engine` service image (line 64):

```yaml
image: engine-simulator:local
```

**Optional services** — comment out services that require the private registry:
- `phpmyadmin` service (lines 129–139)
- `network-manager` service (lines 147–155)

Remove `phpmyadmin` and `network-manager` from the `depends_on` list in the `app` service (lines 29–30).

### 3. Launch the development environment

```bash
npm run shell
```

This builds Docker images, starts containers, and opens a shell inside the main container.

Inside the container:

```bash
npm install
npm run dev
```

### 4. Open the frontend

Navigate to http://localhost:5173

---

## Completing the Assignment

1. Ensure all services are running (`npm run dev` inside the container)
2. Open the frontend at http://localhost:5173
3. Drag and drop an image file (PNG or JPEG) onto the main view
4. Wait for processing to complete
5. Confirm inspection results appear in the UI
6. Submit your deliverables per the [assignment brief](#deliverables)

---

## Launching With Azure Registry Access

*Internal use only — trainees should use the [no-registry path](#development-without-private-registry-access) instead.*

1. Configure registry login in `dev-tools/login-to-registry.sh` (contact DevOps for credentials)
2. Pull Docker images:

   ```bash
   npm run pull
   ```

3. Copy environment file:

   ```bash
   cp .env.local.example .env.local
   ```

4. Launch:

   ```bash
   npm run shell
   ```

   Inside the container:

   ```bash
   npm install
   npm run dev
   ```

5. Open http://localhost:5173

---

## Stopping the Environment

1. Exit the container shell (`exit` or Ctrl+D)
2. Run:

   ```bash
   npm run shell:stop
   ```

To rejoin a running container: `npm run shell:join`

---

## Troubleshooting

If you encounter issues (e.g. native dependencies like `zeromq`):

1. Rebuild Docker images:

   ```bash
   npm run shell:build
   ```

2. Restart the environment:

   ```bash
   npm run shell
   ```

3. Clean reinstall inside the container:

   ```bash
   rm -rf _repos/*/node_modules
   npm install
   npm run dev
   ```

If issues persist, document what you tried in your assignment deliverable.
