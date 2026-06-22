import axios from 'axios';
import { useConfigStore } from '../store/configStore';
import { NetworkStatus, NetworkCheckConfig } from '../types/networkTypes';

export const checkNetworkStatus = async (): Promise<NetworkStatus> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.get(`${backendUrl}/network/status`);
    return response.data;
  } catch (error) {
    console.error('Network check failed:', error);
    throw error;
  }
};

export const getNetworkCheckConfig = async (): Promise<NetworkCheckConfig> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.get(`${backendUrl}/network/checks/config`);
    return response.data;
  } catch (error) {
    console.error('Failed to get network check config:', error);
    throw error;
  }
};

export const updateNetworkCheckConfig = async (
  config: Partial<NetworkCheckConfig>
): Promise<NetworkCheckConfig> => {
  try {
    const backendUrl = await useConfigStore.getState().getBackendUrl();
    const response = await axios.patch(
      `${backendUrl}/network/checks/config`,
      config
    );
    return response.data;
  } catch (error) {
    console.error('Failed to update network check config:', error);
    throw error;
  }
};
