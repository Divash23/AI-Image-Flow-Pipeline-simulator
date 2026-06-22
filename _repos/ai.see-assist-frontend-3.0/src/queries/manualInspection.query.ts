import axios from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useConfigStore } from '../store/configStore';
import { UpdateManualLabel } from '../types/updateInspection.interface';

// Query key factory
export const manualInspectionKeys = {
  all: ['manualInspection'] as const,
};

// API functions
const getBackendUrl = async () => {
  return useConfigStore.getState().getBackendUrl();
};

export const updateManualLabel = async (label: UpdateManualLabel) => {
  const backendUrl = await getBackendUrl();
  const response = await axios.post(`${backendUrl}/manual-inspection`, label);
  return response.data;
};

export const deleteManualLabel = async (defectId: number) => {
  const backendUrl = await getBackendUrl();
  const response = await axios.delete(
    `${backendUrl}/manual-inspection/image-result/label/${defectId}`
  );
  return response.data;
};

// Mutation Hooks
export const useUpdateManualLabel = (callbacks?: {
  onSuccess?: (data: unknown) => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateManualLabel,
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: ['componentResults'] });
      callbacks?.onSuccess?.(data);
    },
    onError: error => {
      console.error('Manual inspection update failed:', error);
      callbacks?.onError?.(error as Error);
    },
  });
};

export const useDeleteManualLabel = (callbacks?: {
  onSuccess?: (defectId: number) => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteManualLabel,
    onSuccess: (_, defectId) => {
      queryClient.invalidateQueries({ queryKey: ['componentResults'] });
      callbacks?.onSuccess?.(defectId);
    },
    onError: error => {
      console.error('Manual inspection deletion failed:', error);
      callbacks?.onError?.(error as Error);
    },
  });
};
