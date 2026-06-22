# AI.SEE Assist Config Hub

NestJS service that acts as the single source of truth for tenant-derived runtime configuration. An operator configures tenant credentials and project selection once via the frontend Settings UI; the config hub fetches bearer tokens, Azure credentials, compression quality, and label mappings from the tenant API and distributes them to all consumers via Redis.

## Architecture

```
Frontend Settings UI
        │  PUT /api/v1/source
        ▼
  Config Hub (4010)
        │  writes
        ├──► config:hub:uploader  (bearer token, Azure creds, model info)
        ├──► config:hub:labels    (label class mapping)
        └──► publishes config:hub:updated
                    │
           ┌────────┴────────┐
           ▼                 ▼
       Uploader          Backend / Image-Saver
    (reads on start,   (subscribes, reloads live)
     watches updates)
```

## Persistence

Configuration is stored as plain JSON at `CONFIG_DATA_PATH` (default `/data/config.json`). Writes are atomic (write-to-tmp + rename). No database, no encryption.

## Redis Keys

| Key | Contents |
|-----|---------|
| `config:hub:uploader` | `{ tenantUrl, bearerToken, bearerTokenFetchedAt, projectId, modelUuid, modelEpoch, azureConnectionString, compressionQuality }` |
| `config:hub:labels` | `{ "6": "Scratch", "7": "Dent", ... }` — keyed by core_class_id |

**Channel published on every update:** `config:hub:updated` → `{ keys: string[], timestamp: number }`

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Liveness check — `{ ok, uptime, timestamp }` |
| `GET` | `/api/v1/status` | Fetch status, last error, Redis key presence |
| `GET` | `/api/v1/source` | Stored source (password omitted) |
| `PUT` | `/api/v1/source` | Save credentials + project selection, trigger refetch |
| `POST` | `/api/v1/refetch` | Re-login + re-fetch all data from tenant |
| `GET` | `/api/v1/projects` | Live project list from tenant (no side effects) |
| `GET` | `/api/v1/models` | Live model list for stored projectId |
| `GET` | `/api/v1/redis-payload` | Current Redis key contents (raw, for debugging) |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4010` | HTTP listen port |
| `REDIS_HOST` | `redis` | Redis hostname |
| `REDIS_PORT` | `6379` | Redis port |
| `CONFIG_DATA_PATH` | `/data/config.json` | Path to the JSON config file |
| `TOKEN_REFRESH_INTERVAL_MS` | `1800000` | Bearer token refresh interval (30 min) |

## Token Refresh

A scheduled job re-logs in to the tenant every `TOKEN_REFRESH_INTERVAL_MS` milliseconds and updates `config:hub:uploader` + publishes `config:hub:updated`. The uploader detects staleness by comparing `bearerTokenFetchedAt` against the current time.

## Run

```bash
npm install
npm run build
npm run start:prod
```

Development (watch mode):
```bash
npm run start:dev
```

Default port: `4010`. Accessible at `http://localhost:4010`.
