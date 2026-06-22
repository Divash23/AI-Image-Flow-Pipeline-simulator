import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import { ComponentFilters } from '../types/component-filters.interface';
import { ComponentResultData } from '../types/componentResult.interface';
import { toast } from 'react-toastify';
import { getApiClient } from '../api/apiClient';

const getApi = getApiClient;

// Query keys
export const componentKeys = {
  all: ['components'] as const,
  lists: () => [...componentKeys.all, 'list'] as const,
  list: (filters: ComponentFilters) =>
    [...componentKeys.lists(), filters] as const,
  details: () => [...componentKeys.all, 'detail'] as const,
  detail: (id: string) => [...componentKeys.details(), id] as const,
};

// API functions
export const getComponents = async (filters?: ComponentFilters) => {
  const api = await getApi();
  // Default parameters
  const limit = filters?.limit || 25; // Default to 25 items per page
  const offset = filters?.offset || 0;

  // Build query parameters
  const params: Record<string, unknown> = {
    limit,
    offset,
  };

  // Add optional filters if they exist
  if (filters?.captureIds && filters.captureIds.length > 0) {
    params.captureIds = filters.captureIds.join(',');
  }
  if (filters?.componentIds && filters.componentIds.length > 0) {
    params.componentIds = filters.componentIds.join(',');
  }
  if (filters?.defectTypes && filters.defectTypes.length > 0) {
    params.defectTypes = filters.defectTypes.join(',');
  }
  if (filters?.resultCode !== undefined) {
    params.resultCode = filters.resultCode;
  }
  if (filters?.startDate) {
    params.startDate = filters.startDate;
  }
  if (filters?.endDate) {
    params.endDate = filters.endDate;
  }
  if (filters?.sort) {
    params.sort = filters.sort;
  }
  if (filters?.order) {
    params.order = filters.order;
  }
  if (filters?.aiDefect && filters.aiDefect !== 'all') {
    params.aiDefect = filters.aiDefect;
  }
  if (filters?.annotation && filters.annotation !== 'all') {
    params.annotation = filters.annotation;
  }
  if (filters?.aiVsHuman && filters.aiVsHuman !== 'all') {
    params.aiVsHuman = filters.aiVsHuman;
  }
  try {
    const { data } = await api.get('/components', { params });

    // Extract data for pagination
    const results = (data.results || []).map(
      (
        comp: ComponentResultData & {
          inspectionResult?: { sequenceName?: string };
        }
      ) => ({
        ...comp,
        sequenceName:
          comp.sequenceName || comp.inspectionResult?.sequenceName || undefined,
      })
    );
    const totalCount = data.total || results.length;
    const hasMore = offset + results.length < totalCount;

    return {
      results,
      totalCount,
      hasMore,
    };
  } catch (error) {
    console.error('Error fetching components:', error);
    throw error;
  }
};

export const getAvailableFilters = async () => {
  const api = await getApi();
  try {
    const { data } = await api.get('/components/filters');
    return data;
  } catch (error) {
    console.error('Error fetching available filters:', error);
    throw error;
  }
};

export const getComponent = async (id: string) => {
  const api = await getApi();
  try {
    const { data } = await api.get(`/components/${id}`);
    console.log('Component data received:', data);
    return {
      ...data,
      sequenceName:
        data.sequenceName || data.inspectionResult?.sequenceName || undefined,
    };
  } catch (error) {
    console.error('Error fetching component:', error);
    throw error;
  }
};

export const getNextComponent = async (
  componentId: string,
  filters?: ComponentFilters
) => {
  const api = await getApi();
  try {
    // Build query parameters based on filters
    const params: Record<string, unknown> = {};

    if (filters?.captureIds && filters.captureIds.length > 0) {
      params.captureIds = filters.captureIds.join(',');
    }

    if (filters?.defectTypes && filters.defectTypes.length > 0) {
      params.defectTypes = filters.defectTypes.join(',');
    }

    const { data } = await api.get(`/components/${componentId}/next`, {
      params,
    });
    return data;
  } catch (error) {
    console.error(`Error fetching next component after ${componentId}:`, error);
    // Re-throw to allow proper handling at the caller's level
    throw error;
  }
};

export const getComponentImageResult = async (
  componentId: string,
  captureId: string,
  signal?: AbortSignal
) => {
  const api = await getApi();
  const { data } = await api.get(`/components/${componentId}/${captureId}`, {
    signal,
  });
  return data;
};

export const getComponentImageFile = async (
  componentId: string,
  captureId: string,
  signal?: AbortSignal
) => {
  const api = await getApi();
  const { data } = await api.get(
    `/components/${componentId}/${captureId}/file`,
    {
      responseType: 'blob',
      signal,
      timeout: 0, // No timeout for image file downloads — can take time on slow connections
    }
  );
  return data;
};

/**
 * Generate filename with timestamp
 */
const generateFilename = (type: 'csv' | 'json'): string => {
  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5);
  return `inspection-results-${timestamp}.${type}`;
};

/**
 * Download CSV export
 */
export const downloadResults = async (componentIds?: string[]) => {
  const api = await getApi();
  try {
    const params: Record<string, unknown> = {};
    if (componentIds && componentIds.length > 0) {
      params.componentIds = componentIds.join(',');
    }

    const { data } = await api.get('/exports/csv', {
      params,
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', generateFilename('csv'));
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    toast.success('CSV export completed successfully');
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      toast.error('No data found');
    } else {
      toast.error('Failed to export CSV');
    }
    throw error;
  }
};

/**
 * Download JSON export
 */
export const exportResultsJson = async (componentIds?: string[]) => {
  const api = await getApi();
  try {
    const params: Record<string, unknown> = {};
    if (componentIds && componentIds.length > 0) {
      params.componentIds = componentIds.join(',');
    }

    const { data } = await api.get('/exports/json', { params });

    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', generateFilename('json'));
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    toast.success('JSON export completed successfully');
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      toast.error('No data found');
    } else {
      toast.error('Failed to export JSON');
    }
    throw error;
  }
};

export const clearHistory = async () => {
  const api = await getApi();
  try {
    await api.delete('/components/clear-history');
  } catch (error) {
    console.error('Error clearing history:', error);
    throw error;
  }
};

// Hooks
export const useComponents = (filters: ComponentFilters = {}) => {
  return useQuery({
    queryKey: componentKeys.list(filters),
    queryFn: () => getComponents(filters),
    refetchOnWindowFocus: false,
  });
};

export const useAvailableFilters = () => {
  return useQuery({
    queryKey: ['components', 'filters'],
    queryFn: getAvailableFilters,
    refetchOnWindowFocus: false,
  });
};

export const useComponent = (id: string) => {
  return useQuery({
    queryKey: componentKeys.detail(id),
    queryFn: () => getComponent(id),
    refetchOnWindowFocus: false,
  });
};

export const useNextComponent = (
  componentId: string,
  filters: ComponentFilters = {}
) => {
  return useQuery({
    queryKey: [...componentKeys.detail(componentId), 'next', filters],
    queryFn: () => getNextComponent(componentId, filters),
    refetchOnWindowFocus: false,
    enabled: !!componentId, // Only run query if componentId is provided
  });
};
