import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ComponentParametersService } from '../services/componentParametersService';
import {
  ParameterValues,
  ParameterSchema,
} from '../types/componentParameters.interface';

// Query key factory
export const componentParametersKeys = {
  all: ['componentParameters'] as const,
  schema: () => [...componentParametersKeys.all, 'schema'] as const,
  active: () => [...componentParametersKeys.all, 'active'] as const,
};

/**
 * Get the parameter schema (field definitions)
 */
export const useParameterSchema = () => {
  return useQuery({
    queryKey: componentParametersKeys.schema(),
    queryFn: () => ComponentParametersService.getSchema(),
    refetchOnWindowFocus: false,
  });
};

/**
 * Get currently active parameters + schema
 */
export const useActiveParameters = () => {
  return useQuery({
    queryKey: componentParametersKeys.active(),
    queryFn: () => ComponentParametersService.getActiveParameters(),
    refetchOnWindowFocus: false,
  });
};

/**
 * Save parameter schema (admin - field definitions)
 */
export const useSaveSchema = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (schema: ParameterSchema) =>
      ComponentParametersService.saveSchema(schema),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: componentParametersKeys.schema(),
      });
      queryClient.invalidateQueries({
        queryKey: componentParametersKeys.active(),
      });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

/**
 * Submit parameter values for the next inspection
 */
export const useSubmitParameters = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (parameters: ParameterValues) =>
      ComponentParametersService.submitParameters(parameters),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: componentParametersKeys.active(),
      });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};
