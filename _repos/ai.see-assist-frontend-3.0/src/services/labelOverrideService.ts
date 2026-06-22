import { getApiClient } from '../api/apiClient';
import { ImageResultLabel } from '../types/imageResult.interface';

export async function dismissLabel(labelId: number): Promise<ImageResultLabel> {
  const api = await getApiClient();
  const response = await api.post(
    `/manual-inspection/ai-label/${labelId}/dismiss`
  );
  return response.data;
}

export async function reclassifyLabel(
  labelId: number,
  newLabel: string
): Promise<ImageResultLabel> {
  const api = await getApiClient();
  const response = await api.post(
    `/manual-inspection/ai-label/${labelId}/reclassify`,
    {
      newLabel,
    }
  );
  return response.data;
}

/**
 * Undoes a label correction by deleting the cloned label from the manual result.
 * This restores the original AI-predicted label in the predicted result.
 */
export async function undoLabelCorrection(labelId: number): Promise<void> {
  const api = await getApiClient();
  await api.delete(`/manual-inspection/image-result/label/${labelId}`);
}

/**
 * Updates an existing cloned label's classification.
 * Used for re-reclassifying or dismissing an already-corrected label.
 */
export async function updateCloneLabel(
  labelId: number,
  newLabel: string
): Promise<ImageResultLabel> {
  const api = await getApiClient();
  const response = await api.patch(
    `/manual-inspection/clone-label/${labelId}`,
    {
      newLabel,
    }
  );
  return response.data;
}
