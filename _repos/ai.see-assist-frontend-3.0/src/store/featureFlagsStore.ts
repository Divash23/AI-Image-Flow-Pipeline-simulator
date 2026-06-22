import { create } from 'zustand';
import { getApiClient } from '../api/apiClient';

export interface FeatureFlags {
  assist: {
    authentication: boolean;
    analytics: {
      collect: boolean;
      ui: boolean;
    };
    /** Enable custom sequence management */
    customSequences: boolean;
    /** Enable custom recipe/evaluation profile management */
    customRecipes: boolean;
    /** Enable dynamic threshold configuration per defect class */
    dynamicThresholds: boolean;
    /** Enable PLC Diagnostics & I/O Control Panel (ADMIN only) */
    plcDiagnostics: boolean;
    /** Enable configurable component parameters (operator input fields before sequence) */
    componentParameters: boolean;
  };
}

interface FeatureFlagsState {
  flags: FeatureFlags | null;
  isLoading: boolean;
  isError: boolean;
  fetchFeatureFlags: () => Promise<void>;
  isFeatureEnabled: (path: string) => boolean;
}

const defaultFlags: FeatureFlags = {
  assist: {
    authentication: false,
    analytics: { collect: false, ui: false },
    customSequences: false,
    customRecipes: false,
    dynamicThresholds: false,
    plcDiagnostics: false,
    componentParameters: true, // TODO: remove after testing
  },
};

export const useFeatureFlagsStore = create<FeatureFlagsState>((set, get) => ({
  flags: null,
  isLoading: false,
  isError: false,

  fetchFeatureFlags: async () => {
    set({ isLoading: true, isError: false });
    try {
      const api = await getApiClient();
      const response = await api.get<FeatureFlags>('/api/config/features');
      // Merge with defaults so new flags not yet on backend still have fallback values
      const merged: FeatureFlags = {
        assist: {
          ...defaultFlags.assist,
          ...response.data.assist,
          analytics: {
            ...defaultFlags.assist.analytics,
            ...response.data.assist?.analytics,
          },
        },
      };
      set({ flags: merged, isLoading: false });
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to fetch feature flags:', error);
      set({ isError: true, isLoading: false });
      // Default to all features disabled on error
      set({ flags: defaultFlags });
    }
  },

  isFeatureEnabled: (path: string): boolean => {
    const { flags } = get();
    if (!flags) {
      return false;
    }

    // Support dot notation: "assist.authentication" or "assist.statistics.ui"
    const keys = path.split('.');
    let value: unknown = flags;

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = (value as Record<string, unknown>)[key];
      } else {
        return false;
      }
    }

    return Boolean(value);
  },
}));
