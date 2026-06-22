import axios from 'axios';
import { useConfigStore } from '../store/configStore';

export const getImageData = async (
  componentId: string,
  captureId: string
): Promise<Blob> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.get(
      `${backendUrl}/components/${componentId}/${captureId}`,
      { responseType: 'blob' }
    );
    return response.data;
  } catch (error) {
    console.error('Failed to fetch image data:', error);
    throw error;
  }
};
