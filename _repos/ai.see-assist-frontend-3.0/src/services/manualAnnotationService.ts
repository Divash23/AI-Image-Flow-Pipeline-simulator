import axios from 'axios';
import { useConfigStore } from '../store/configStore';
import { HumanDefects } from '../types/updateInspection.interface';

export const labelAsDefect = async (
  componentId: string,
  captureId: string
): Promise<HumanDefects> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.post(
      `${backendUrl}/manual-inspection/${componentId}/${captureId}/image-result/label/defect`
    );
    return response.data;
  } catch (error) {
    console.error('Failed to label as defect:', error);
    throw error;
  }
};

export const labelAsOk = async (
  componentId: string,
  captureId: string
): Promise<void> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    await axios.post(
      `${backendUrl}/manual-inspection/${componentId}/${captureId}/image-result/label/ok`
    );
  } catch (error) {
    console.error('Failed to label as OK:', error);
    throw error;
  }
};
