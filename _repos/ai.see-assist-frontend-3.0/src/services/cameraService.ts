import axios from 'axios';
import { useConfigStore } from '../store/configStore';

export interface SequenceSettings {
  setNr: number;
  sequencerSetNext: number;
  exposureTime_us: number;
  frameCount: number;
  horizontalBinningOrDecimation: number;
  verticalBinningOrDecimation: number;
}

export interface CameraSettings {
  preset: boolean;
  exposureTime: number;
  pixelFormat: string;
  userSet: string;
  exposureTimeTrigger: boolean;
  exposureAuto: boolean;
  gain: number;
  mtu: number;
  gainAuto: boolean;
  triggerSource: string;
  triggerMode: boolean;
  binningHorizontal: number;
  binningVertical: number;
  acquisitionFrameRate: number;
  reverseX: boolean;
  reverseY: boolean;
  sequencer: boolean;
  sequences: SequenceSettings[];
  liveView: boolean;
}

export interface DiscoveredCamera {
  cameraId: string;
  cameraIp?: string;
  statusPort: string;
  containerName: string;
  state?: number;
  lastStatusUpdate?: number;
  websocketClients?: boolean;
}

export interface DiscoverCamerasResponse {
  cameras: DiscoveredCamera[];
}

export const triggerAllCameras = async (): Promise<unknown> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.post(
      `${backendUrl}/manual-inspection/camera/all/trigger`
    );
    return response.data;
  } catch (error) {
    console.error('Failed to trigger all cameras:', error);
    throw error;
  }
};

export const getCameraIds = async (): Promise<string[]> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.get(`${backendUrl}/camera-settings/ids`);
    return response.data.ids || [];
  } catch (error) {
    console.error('Failed to fetch camera IDs:', error);
    return [];
  }
};

/**
 * Discovers active camera adapters by querying Docker for running containers
 * and subscribing to their ZMQ status ports
 * @returns Array of discovered cameras with their current status
 */
export const discoverCameras = async (): Promise<DiscoveredCamera[]> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.get<DiscoverCamerasResponse>(
      `${backendUrl}/camera-settings/discover`
    );
    return response.data.cameras || [];
  } catch (error) {
    console.error('Failed to discover cameras:', error);
    throw error;
  }
};

export const getCameraSettingsById = async (
  id: string
): Promise<CameraSettings> => {
  const backendUrl = await useConfigStore.getState().getBackendUrl();
  return (await axios.get(`${backendUrl}/camera-settings/${id}/settings`)).data;
};

export const updateCameraSettingsById = async (
  id: string,
  settings: CameraSettings
): Promise<CameraSettings> => {
  const backendUrl = await useConfigStore.getState().getBackendUrl();
  return await axios.post(
    `${backendUrl}/camera-settings/${id}/settings`,
    settings
  );
};

/**
 * Starts an image sequence for the specified camera(s)
 * This enables the sequencer mode and triggers the camera(s)
 * @param cameraId Optional camera ID. If not provided, starts sequence for all cameras with sequences defined
 */
export const startSequence = async (cameraId?: string): Promise<void> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();

    if (cameraId) {
      const currentSettings = await getCameraSettingsById(cameraId);

      if (
        !currentSettings.sequences ||
        currentSettings.sequences.length === 0
      ) {
        throw new Error(`Camera ${cameraId} has no sequences defined`);
      }

      if (!currentSettings.sequencer) {
        const updatedSettings: CameraSettings = {
          ...currentSettings,
          sequencer: true,
        };
        await updateCameraSettingsById(cameraId, updatedSettings);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      await axios.get(`${backendUrl}/camera-settings/trigger/${cameraId}`);
    } else {
      const cameraIds = await getCameraIds();

      if (cameraIds.length === 0) {
        throw new Error('No cameras found');
      }

      const results: Array<{ id: string; success: boolean; error?: string }> =
        [];

      for (const id of cameraIds) {
        try {
          const currentSettings = await getCameraSettingsById(id);

          if (
            currentSettings.sequences &&
            currentSettings.sequences.length > 0
          ) {
            if (!currentSettings.sequencer) {
              const updatedSettings: CameraSettings = {
                ...currentSettings,
                sequencer: true,
              };
              await updateCameraSettingsById(id, updatedSettings);
              await new Promise(resolve => setTimeout(resolve, 2000));
            }

            await axios.get(`${backendUrl}/camera-settings/trigger/${id}`);
            results.push({ id, success: true });
          }
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : 'Unknown error';
          console.error(
            `Failed to start sequence for camera ${id}:`,
            errorMessage
          );
          results.push({ id, success: false, error: errorMessage });
        }
      }

      const successCount = results.filter(r => r.success).length;
      if (successCount === 0) {
        throw new Error('Failed to start sequence on any camera');
      }
    }
  } catch (error) {
    console.error('Failed to start sequence:', error);
    throw error;
  }
};

/**
 * Triggers the camera orchestrator sequence via Redis
 * This replicates the testscript.sh trigger functionality
 * Publishes to Redis channel 'sequence:trigger' with sequence name
 * @param sequenceName Optional sequence name. Defaults to 'comprehensive-defect-detection'
 */
export const startSequenceOrchestrator = async (
  sequenceName: string = 'comprehensive-defect-detection'
): Promise<void> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.post(
      `${backendUrl}/camera-settings/sequence/trigger`,
      { sequenceName }
    );
    console.log(
      `Orchestrator sequence '${response.data.sequenceName}' triggered successfully`
    );
  } catch (error) {
    console.error('Failed to trigger orchestrator sequence:', error);
    throw error;
  }
};

/**
 * Stops the current sequence (backend publishes to Redis; orchestrator can subscribe and stop).
 */
export const stopSequenceOrchestrator = async (): Promise<void> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    await axios.post(`${backendUrl}/sequence/stop`);
  } catch (error) {
    console.error('Failed to stop orchestrator sequence:', error);
    throw error;
  }
};

/**
 * Triggers a custom camera orchestrator sequence via Redis
 * This follows the same pattern as startSequenceOrchestrator but for custom sequences
 * Publishes to Redis channel 'sequence:trigger' with custom sequence name
 * @param sequenceName The custom sequence name to trigger
 */
export const startCustomSequenceOrchestrator = async (
  sequenceName: string
): Promise<void> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.post(
      `${backendUrl}/camera-settings/custom-sequence/trigger`,
      { sequenceName }
    );
    console.log(
      `Custom orchestrator sequence '${response.data.sequenceName}' triggered successfully`
    );
  } catch (error) {
    console.error('Failed to trigger custom orchestrator sequence:', error);
    throw error;
  }
};

/**
 * Gets the list of available orchestrator sequences
 * @returns Array of sequence names
 */
export const getOrchestratorSequences = async (): Promise<string[]> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.get(`${backendUrl}/camera-settings/sequences`);
    return response.data.sequences || [];
  } catch (error) {
    console.error('Failed to get orchestrator sequences:', error);
    throw error;
  }
};

/**
 * Gets the currently selected sequence from backend (Redis)
 * @returns The selected sequence name, or null if not set
 */
export const getSelectedSequence = async (): Promise<string | null> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.get(
      `${backendUrl}/camera-settings/sequence/selected`
    );
    return response.data.sequenceName || null;
  } catch (error) {
    console.error('Failed to get selected sequence:', error);
    return null;
  }
};

/**
 * Saves the selected sequence to backend (Redis)
 * @param sequenceName The sequence name to save
 */
export const setSelectedSequence = async (
  sequenceName: string
): Promise<void> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    await axios.post(`${backendUrl}/camera-settings/sequence/selected`, {
      sequenceName,
    });
    console.log(`Selected sequence saved: ${sequenceName}`);
  } catch (error) {
    console.error('Failed to save selected sequence:', error);
    throw error;
  }
};

/**
 * Alias for stopSequenceOrchestrator - stops the current running sequence
 */
export const stopSequence = stopSequenceOrchestrator;
