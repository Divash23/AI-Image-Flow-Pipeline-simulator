import axios, { AxiosInstance } from 'axios';
import { useConfigStore } from '../store/configStore';
import { useAuthStore } from '../store/authStore';
import { useComponentResultsStore } from '../store/componentResultsStore';

// Global request interceptor — covers all axios instances including raw axios.get/post calls
axios.interceptors.request.use(config => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global response interceptor — handles 401/403 for ALL axios calls (including raw axios)
axios.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      const { token } = useAuthStore.getState();
      if (token) {
        useComponentResultsStore.getState().reset();
        useAuthStore.getState().logout();
        // ProtectedRoute handles redirect to /login when token is null
      }
    }
    return Promise.reject(error);
  }
);

let apiClientInstance: AxiosInstance | null = null;

export const getApiClient = async (): Promise<AxiosInstance> => {
  if (apiClientInstance) {
    return apiClientInstance;
  }

  const backendUrl = await useConfigStore.getState().getBackendUrl();

  apiClientInstance = axios.create({
    baseURL: backendUrl,
    timeout: 60000,
    withCredentials: false,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor - add auth token
  apiClientInstance.interceptors.request.use(
    config => {
      const token = useAuthStore.getState().token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    error => Promise.reject(error)
  );

  return apiClientInstance;
};

// Reset client (useful for testing or when backend URL changes)
export const resetApiClient = () => {
  apiClientInstance = null;
};
