import { create } from 'zustand';
import { FrontendConfig, getDefaultConfig } from '../queries/config.query';

interface ConfigState {
  config: FrontendConfig;
  isLoading: boolean;
  isError: boolean;
  fetchConfig: () => Promise<FrontendConfig>;
  getConfigValue: (key: string) => string | number | object | undefined;
  getBackendUrl: () => Promise<string>;
  getSocketConnectionConfig: () => Promise<{ url: string; path: string }>;
}

export const useConfigStore = create<ConfigState>((set, get) => ({
  config: {},
  isLoading: false,
  isError: false,

  fetchConfig: async () => {
    set({ isLoading: true, isError: false });
    try {
      const config = await getDefaultConfig();
      set({ config, isLoading: false });
      return config;
    } catch (error) {
      console.error('Failed to fetch config:', error);
      set({ isLoading: false, isError: true });
      return {};
    }
  },

  getConfigValue: (key: string) => {
    const { config } = get();
    // First try to get from loaded config (frontend-config.json)
    if (config[key]) {
      return config[key];
    }
    // Fallback to Vite environment variables (from .env file)
    // This allows using .env variables that aren't in frontend-config.json
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      const envValue = (
        import.meta.env as unknown as Record<
          string,
          string | number | object | undefined
        >
      )[key];
      if (envValue !== undefined && envValue !== null) {
        return envValue;
      }
    }
    return undefined;
  },

  getBackendUrl: async () => {
    const { getConfigValue, fetchConfig, config } = get();

    // Always fetch config first if not yet loaded
    if (Object.keys(config).length === 0) {
      await fetchConfig();
    }

    const host = getConfigValue('VITE_BACKEND_HOST') as string;
    const port = getConfigValue('VITE_BACKEND_PORT') as string;

    // Support relative URLs (e.g., '/api') - return as-is without port
    // This allows routing through a reverse proxy like nginx
    if (host && host.startsWith('/')) {
      return host;
    }

    if (!host || !port) {
      throw new Error(
        'Backend configuration is missing. Please ensure VITE_BACKEND_HOST and VITE_BACKEND_PORT are set in the frontend-config.json file.'
      );
    }

    // Use the current hostname if VITE_BACKEND_HOST is set to 'auto'
    const effectiveHost = host === 'auto' ? window.location.hostname : host;
    return `${document.location.protocol}//${effectiveHost}:${port}`;
  },

  getSocketConnectionConfig: async () => {
    const { getConfigValue, fetchConfig, config } = get();

    // Always fetch config first if not yet loaded
    if (Object.keys(config).length === 0) {
      await fetchConfig();
    }

    const host = getConfigValue('VITE_BACKEND_HOST') as string;
    const port = getConfigValue('VITE_BACKEND_PORT') as string;

    // Relative backend host means reverse-proxy mode (for example /api).
    // Socket.IO must set its engine path explicitly, otherwise it falls back
    // to /socket.io and bypasses the reverse-proxy prefix.
    if (host && host.startsWith('/')) {
      const basePath = host.replace(/\/+$/, '');
      return {
        url: window.location.origin,
        path: `${basePath}/socket.io`,
      };
    }

    if (!host || !port) {
      throw new Error(
        'Backend configuration is missing. Please ensure VITE_BACKEND_HOST and VITE_BACKEND_PORT are set in the frontend-config.json file.'
      );
    }

    const effectiveHost = host === 'auto' ? window.location.hostname : host;
    return {
      url: `${document.location.protocol}//${effectiveHost}:${port}`,
      path: '/socket.io',
    };
  },
}));
