import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  dismissLabel,
  reclassifyLabel,
  undoLabelCorrection,
  updateCloneLabel,
} from '../services/labelOverrideService';
import { ImageResultLabel } from '../types/imageResult.interface';

// Query key factory
export const labelOverrideKeys = {
  all: ['labelOverride'] as const,
};

// Mutation Hooks
export const useDismissLabel = (callbacks?: {
  onSuccess?: (data: ImageResultLabel) => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (labelId: number) => dismissLabel(labelId),
    onSuccess: data => {
      // Invalidate relevant queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['componentResults'] });
      callbacks?.onSuccess?.(data);
    },
    onError: error => {
      console.error('Label dismiss failed:', error);
      callbacks?.onError?.(error as Error);
    },
  });
};

export const useReclassifyLabel = (callbacks?: {
  onSuccess?: (data: ImageResultLabel) => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      labelId,
      newLabel,
    }: {
      labelId: number;
      newLabel: string;
    }) => reclassifyLabel(labelId, newLabel),
    onSuccess: data => {
      // Invalidate relevant queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['componentResults'] });
      callbacks?.onSuccess?.(data);
    },
    onError: error => {
      console.error('Label reclassify failed:', error);
      callbacks?.onError?.(error as Error);
    },
  });
};

export const useUndoLabelCorrection = (callbacks?: {
  onSuccess?: (deletedLabelId: number) => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (labelId: number) => {
      await undoLabelCorrection(labelId);
      return labelId; // Return the ID so we can pass it to onSuccess
    },
    onSuccess: deletedLabelId => {
      // Invalidate relevant queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['componentResults'] });
      callbacks?.onSuccess?.(deletedLabelId);
    },
    onError: error => {
      console.error('Label correction undo failed:', error);
      callbacks?.onError?.(error as Error);
    },
  });
};

export const useUpdateCloneLabel = (callbacks?: {
  onSuccess?: (data: ImageResultLabel) => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      labelId,
      newLabel,
    }: {
      labelId: number;
      newLabel: string;
    }) => updateCloneLabel(labelId, newLabel),
    onSuccess: data => {
      // Invalidate relevant queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['componentResults'] });
      callbacks?.onSuccess?.(data);
    },
    onError: error => {
      console.error('Clone label update failed:', error);
      callbacks?.onError?.(error as Error);
    },
  });
};
