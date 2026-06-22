import axios from 'axios';
import { useQuery } from '@tanstack/react-query';

export interface FrontendConfig {
  VITE_HISTORY_IMAGES?: string;
  VITE_CUSTOMER_LOGO?: string;
  VITE_SERVICE_CONTRACT?: string;
  VITE_VIEW_BUTTONS?: string;
  GRAFANA_URL?: string;
  VITE_DISABLE_RULE_ENGINE?: string;
  VITE_THRESHOLD?: string;
  VITE_BACKEND_HOST?: string;
  VITE_BACKEND_PORT?: string;
  VITE_DEFAULT_LANGUAGE?: string;
  VITE_DISPLAY_DETECTION_SCORE?: string;
  VITE_FEATURE_MULTI_LANGUAGE?: string;
  VITE_CAMERA_SELECTOR?: string;
  [key: string]: string | number | object | undefined;
}

// Query keys
export const configKeys = {
  all: ['config'] as const,
  default: () => [...configKeys.all, 'default'] as const,
};

// API calls
/**
 * Fetches the default configuration from the static frontend-config.json file
 * @returns A promise that resolves to the frontend configuration
 */
export const getDefaultConfig = async (): Promise<FrontendConfig> => {
  try {
    // Add cache-busting query parameter to prevent browser caching
    const timestamp = new Date().getTime();
    const response = await axios.get<{ default: FrontendConfig }>(
      `/frontend-config.json?t=${timestamp}`
    );
    console.log('Fetched config:', response.data.default);
    return response.data.default;
  } catch (error) {
    console.error('Error fetching default config:', error);
    return {};
  }
};

// Hooks
export const useDefaultConfig = () => {
  return useQuery({
    queryKey: configKeys.default(),
    queryFn: getDefaultConfig,
    staleTime: 0, // Always consider data stale to force refetch
    refetchOnWindowFocus: true, // Refetch when window regains focus
  });
};
