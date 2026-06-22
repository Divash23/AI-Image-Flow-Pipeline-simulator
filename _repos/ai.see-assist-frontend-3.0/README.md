# AI.SEE Assist Frontend

React frontend for the AI.SEE Assist visual inspection system. Provides a user interface for viewing inspection results, managing camera sequences, and configuring the inspection workflow.

## Tech Stack

- **React** - UI library
- **TypeScript** - Static typing
- **Vite** - Build tool with HMR
- **TanStack Query** - Data fetching and caching
- **Socket.IO** - Real-time updates

## Key Features

### Real-time Inspection Display

The application receives inspection results in real-time via WebSocket (`data` event), displaying captured images with AI-detected defects and classification results.

### Tenant Config Settings

The **Settings → Tenant Config** tab lets operators configure the AI.SEE Core tenant connection without editing `.env` files:

1. **Tenant Credentials** — enter the tenant URL, username, and password
2. **Project & Model** — click **Load Projects** to fetch available projects, then select a project and model from the dropdowns
3. **Save & Fetch** — saves the credentials and immediately fetches bearer token, Azure credentials, label mappings, and model info from the tenant, pushing them to Redis for all consumers

The **Fetch Status** section shows whether the last fetch succeeded, when it ran, and whether the Redis keys are populated. Use the **Inspect** button to view the raw Redis payload (Azure account key is masked). Use **Refresh Now** to trigger a manual re-fetch at any time.

> This tab is admin-only when authentication is enabled.

### Sequencer Feature

The sequencer allows operators to configure and trigger multi-camera image acquisition workflows.

#### Accessing the Sequencer

1. Click **"Specify Sequence"** in the thumbnail grid header
2. Choose between **Recommended** (pre-configured) or **Custom** sequences

#### Recommended Sequences

Pre-configured sequences from the camera-orchestrator. Select a sequence name and click **"Start Sequence"** to execute.

#### Custom Sequences

Create and manage custom sequences with:
- **Sequence name and description**
- **Multiple steps** with individual timing (`start_time_ms`)
- **Camera selection** for image capture and lighting
- **Camera settings** per step (exposure, gain, strobe timing)
- **Drag-and-drop reordering** of steps

#### Sequence Step Configuration

Each step in a sequence defines:

| Setting | Description |
|---------|-------------|
| `start_time_ms` | When to execute (relative to sequence start) |
| `image` | Cameras to capture images from |
| `light` | Cameras to use for lighting |
| `light_start_offset` | Delay before lighting activation |
| `exposure_time_us` | Camera exposure time |
| `gain` | Camera gain setting |
| `strobe_duration_us` | Strobe flash duration |

#### Template Variables

Sequences support dynamic variables:
- `%timestamp%` - Execution timestamp
- `%cam%` - Camera identifier
- `%sequence_uid%` - Unique sequence run ID
- `%image_index%` - Image position in burst captures

#### Triggering Sequences

- **Capture Button**: Triggers the first available orchestrator sequence
- **Start Sequence**: Executes the selected/configured sequence
- Sequences are executed by the camera-orchestrator via Redis pub/sub

# Getting Started

## Prerequisites:

 Node.js (version 20 or later) and npm installed on your system. You can verify their versions by running node -v and npm -v in your terminal. 
 Using Node.js version 20 or later is recommended to avoid potential type compatibility issues with project dependencies.

- run `npm install` , if some of the dependencies cannot be installed - `npm install --force`;

## Environment Variables

Since the project uses Vite, it's recommended to create environment variable files for different environments.
Please create in the root directory the following files: 

- `.env.local`: For development-specific variables
- `.env.production`: For production-specific variables

A sample file named `.env.example` might be provided, outlining the necessary variables and their examples. Copy variables from `.env.example` to `.env.local` or `.env.production` according to your needs. Fill in the actual values for each variable.

If you want to add a new env variable - IMPORTANT: 
- use the prefix `VITE_` in the .env.local/production
- write type of the variable in the `vite.env.d.ts`
- use the variable in this way: `import.meta.env.VITE_NAME_OF_YOUR_VARIABLE`

# Development
Start the Development Server:

- run `npm run dev`

# Deployment

## Docker Deployment

When deploying the application using Docker, you can customize certain assets by mounting volumes:

### Frontend Configuration

The application uses a static configuration file (`frontend-config.json`) located in the public directory. This file contains important configuration parameters including the backend URL. To customize this configuration in a production environment:

1. Create your custom `frontend-config.json` file with the appropriate settings for your environment:
   ```json
   {
     "default": {
       "VITE_HUMAN_DEFECT_TYPES": "Scratch,Dent,Stain,Crack,Chip,Discoloration",
       "VITE_SERVICE_CONTRACT": "gold",
       "VITE_THRESHOLD": "0.5",
       "VITE_DISABLE_STATISTICS": "false",
       "VITE_BACKEND_HOST": "your-backend-host",
       "VITE_BACKEND_PORT": "5000",
       "VITE_OEE_MOCK": {
         "oee": {
           "value": 87.5,
           "trend": [82.1, 83.5, 84.2, 85.1, 86.3, 87.5]
         },
         "availability": {
           "value": 92.3,
           "trend": [88.5, 89.2, 90.1, 91.4, 92.0, 92.3]
         },
         "performance": {
           "value": 95.0,
           "trend": [92.1, 92.8, 93.5, 94.2, 94.8, 95.0]
         },
         "quality": {
           "value": 98.8,
           "trend": [96.5, 97.0, 97.4, 97.8, 98.4, 98.8]
         }
       }
     }
   }
   ```

2. Mount it as a volume to the Docker container:
   ```bash
   docker run -v /path/to/your/frontend-config.json:/app/dist/frontend-config.json your-image-name
   ```

3. Alternatively, you can build a new Docker image that includes your custom configuration:
   ```dockerfile
   FROM your-base-image
   COPY your-custom-frontend-config.json /app/dist/frontend-config.json
   ```

#### Mocking OEE Metrics

The application supports mocking OEE (Overall Equipment Effectiveness) metrics, which is useful for demonstrations, development, and testing. You can selectively mock individual metrics (OEE, availability, performance, quality) independently. When metrics are mocked, the frontend will display the mocked values instead of fetching those specific metrics from the backend.

To use this feature:

1. Add the `VITE_OEE_MOCK` section to your `frontend-config.json`:
   ```json
   "VITE_OEE_MOCK": {
     "oee": {
       "value": 87.5,
       "trend": [82.1, 83.5, 84.2, 85.1, 86.3, 87.5]
     },
     "availability": {
       "value": 92.3,
       "trend": [88.5, 89.2, 90.1, 91.4, 92.0, 92.3]
     },
     "performance": {
       "value": 95.0,
       "trend": [92.1, 92.8, 93.5, 94.2, 94.8, 95.0]
     },
     "quality": {
       "value": 98.8,
       "trend": [96.5, 97.0, 97.4, 97.8, 98.4, 98.8]
     }
   }
   ```

2. Configure each OEE metric you want to mock:
   - The `"oee"` key mocks the main OEE percentage
   - Each metric has a `"value"` (current percentage) and a `"trend"` (historical data)
   - You can include any combination of metrics - only the metrics you specify will be mocked
   - If all four metrics are mocked, no backend request will be made

   
4. To disable mocking, simply remove the `VITE_OEE_MOCK` section from your configuration.

This approach allows you to modify the application's configuration without rebuilding the entire application, making it easier to deploy the same image across different environments.

### Custom Logo

To use a custom logo after deployment:

1. Prepare your light theme logo image file (should be named `logo.png`)
2. Optionally prepare a dark theme logo by adding the `-dark` postfix before the file extension (`logo-dark.png`)
3. Mount the logo file or files as volumes to the Docker container:
   ```
   docker run -v /path/to/your/logo.png:/app/dist/customerLogos/logo.png your-image-name
   ```

Example with separate light and dark theme logos:
```
docker run \
  -v /path/to/your/logo.png:/app/dist/customerLogos/logo.png \
  -v /path/to/your/logo-dark.png:/app/dist/customerLogos/logo-dark.png \
  your-image-name
```

The light theme logo path remains `/customerLogos/logo.png`. In dark theme, the frontend first tries `/customerLogos/logo-dark.png`; if it is not available, it falls back to `/customerLogos/logo.png`. If no custom logo is available, the built-in fallback logo is shown.

### Heatmap Images

To use custom heatmap images after deployment:

1. Prepare your heatmap images
2. Mount them as a volume to the Docker container:
   ```
   docker run -v /path/to/your/heatmap/images/heatmap-backdrop.png:/app/dist/heatmap/heatmap-backdrop.png your-image-name
   ```

For more detailed instructions, see the README files in the respective directories:
- `/public/customerLogos/README.md`
- `/public/heatmap/README.md`

# Example Environment Variables

```env
VITE_BACKEND_PORT=5001
VITE_HISTORY_IMAGES=24
VITE_HUMAN_DEFECT_TYPES="Zero,Scratch,Dent,Discoloration"
VITE_CUSTOMER_LOGO="/customerLogos/siemens.png"
VITE_SERVICE_CONTRACT=gold
VITE_THRESHOLD=0.6
```

## Related Services

- **aisee-assist-backend**: Backend API for sequences, camera settings, and inspection data
- **camera-orchestrator**: Executes sequences with precise timing across multiple cameras
- **genicam-adapter**: GigE Vision camera interface (one instance per camera)
