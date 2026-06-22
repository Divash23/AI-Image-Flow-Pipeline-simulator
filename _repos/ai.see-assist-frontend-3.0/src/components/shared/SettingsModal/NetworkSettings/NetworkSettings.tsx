import React, { useState, useEffect } from 'react';
import { Network, Globe, LucideIcon, Server, Shield } from 'lucide-react';
import { SettingsMenuItem } from '../types';
import { Spinner } from '../../Spinner/Spinner';
import { NetworkCheckConfig } from '../../../../types/networkTypes';
import {
  getNetworkCheckConfig,
  updateNetworkCheckConfig,
} from '../../../../services/networkService';
import './NetworkSettings.css';
import { useTranslation } from 'react-i18next';

interface NetworkSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
  settings: {
    autoReconnect: boolean;
    connectionType: string;
  };
  networkStatus?: {
    status: {
      connectivity?: {
        isOperational: boolean;
        details: StatusDetails;
      };
      internet?: {
        isOperational: boolean;
        details: StatusDetails;
      };
      dns?: {
        isOperational: boolean;
        details: StatusDetails;
      };
      tailscale?: {
        isOperational: boolean;
        details: StatusDetails;
      };
    };
    timestamp: string;
  };
}

interface StatusDetails {
  activeInterface?: string;
  addressType?: string;
  ipAddress?: string;
  subnetMask?: string;
  latency?: string;
  gateway?: string;
  packetLoss?: string;
  primaryDNS?: string;
  secondaryDNS?: string;
  error?: string;
  lastAttempt?: string;
}

interface CheckItemProps {
  icon: LucideIcon;
  name: string;
  status: string;
  isOperational: boolean;
  isEnabled: boolean;
  onToggle: () => void;
  isLoading?: boolean;
}

const CheckItem: React.FC<CheckItemProps> = ({
  icon: Icon,
  name,
  status,
  isOperational,
  isEnabled,
  onToggle,
  isLoading,
}) => {
  const getStatusClass = () => {
    if (!isEnabled) {
      return 'disabled';
    }
    return isOperational ? 'ok' : 'nok';
  };

  return (
    <div className={`check-item ${getStatusClass()}`}>
      <div className="check-info">
        <div className={`status-icon-wrapper ${getStatusClass()}`}>
          {isLoading ? <div className="icon-spinner" /> : <Icon size={18} />}
        </div>
        <div className="text-group">
          <span className="service-name">{name}</span>
          <span className="service-status">{status}</span>
        </div>
      </div>
      <label className="toggle-switch">
        <input
          type="checkbox"
          checked={isEnabled}
          onChange={onToggle}
          disabled={isLoading}
        />
        <span className="toggle-slider"></span>
      </label>
    </div>
  );
};

export const NetworkSettings: React.FC<NetworkSettingsProps> = ({
  networkStatus,
}) => {
  const { t } = useTranslation();
  const [config, setConfig] = useState<NetworkCheckConfig>({
    internetCheckEnabled: true,
    dnsCheckEnabled: true,
    tailscaleCheckEnabled: true,
  });
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [loadingStates, setLoadingStates] = useState({
    internet: false,
    dns: false,
    tailscale: false,
  });

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const fetchedConfig = await getNetworkCheckConfig();
        setConfig(fetchedConfig);
      } catch (error) {
        console.error('Failed to load network check config:', error);
      } finally {
        setIsLoadingConfig(false);
      }
    };
    loadConfig();
  }, []);

  const handleToggle = async (
    key: keyof NetworkCheckConfig,
    loadingKey: 'internet' | 'dns' | 'tailscale'
  ) => {
    const newValue = !config[key];

    // Optimistic update
    setConfig(prev => ({ ...prev, [key]: newValue }));
    setLoadingStates(prev => ({ ...prev, [loadingKey]: true }));

    try {
      const updatedConfig = await updateNetworkCheckConfig({ [key]: newValue });
      setConfig(updatedConfig);
    } catch (error) {
      // Revert on error
      setConfig(prev => ({ ...prev, [key]: !newValue }));
      console.error('Failed to update config:', error);
    } finally {
      setLoadingStates(prev => ({ ...prev, [loadingKey]: false }));
    }
  };

  const getInternetStatus = () => {
    if (!config.internetCheckEnabled) {
      return 'Disabled';
    }
    if (!networkStatus?.status?.internet) {
      return 'Checking...';
    }
    const { isOperational, details } = networkStatus.status.internet;
    if (isOperational) {
      const latency = details?.latency?.replace('ms', '').trim() || '';
      return latency ? `Connected \u2022 ${latency}ms` : 'Connected';
    }
    return 'Unreachable';
  };

  const getDnsStatus = () => {
    if (!config.dnsCheckEnabled) {
      return 'Disabled';
    }
    if (!networkStatus?.status?.dns) {
      return 'Checking...';
    }
    return networkStatus.status.dns.isOperational ? 'Operational' : 'Failed';
  };

  const getTailscaleStatus = () => {
    if (!config.tailscaleCheckEnabled) {
      return 'Disabled';
    }
    if (!networkStatus?.status?.tailscale) {
      return 'Checking...';
    }
    const { isOperational, details } = networkStatus.status.tailscale;
    if (isOperational) {
      const latency = details?.latency || '';
      return latency ? `Connected \u2022 ${latency}` : 'Connected';
    }
    return 'Timeout';
  };

  if (!networkStatus || isLoadingConfig) {
    return (
      <div className="network-settings loading">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="network-settings">
      {/* <div className="content-header">
        <h2>Network Connectivity</h2>
      </div> */}

      <div className="check-list">
        <CheckItem
          icon={Globe}
          name={t('settings.network.internetConnection')}
          status={getInternetStatus()}
          isOperational={networkStatus.status.internet?.isOperational ?? false}
          isEnabled={config.internetCheckEnabled}
          onToggle={() => handleToggle('internetCheckEnabled', 'internet')}
          isLoading={loadingStates.internet}
        />
        <CheckItem
          icon={Server}
          name="DNS Resolution"
          status={getDnsStatus()}
          isOperational={networkStatus.status.dns?.isOperational ?? false}
          isEnabled={config.dnsCheckEnabled}
          onToggle={() => handleToggle('dnsCheckEnabled', 'dns')}
          isLoading={loadingStates.dns}
        />
        <CheckItem
          icon={Shield}
          name="Tailscale Remote Access"
          status={getTailscaleStatus()}
          isOperational={networkStatus.status.tailscale?.isOperational ?? false}
          isEnabled={config.tailscaleCheckEnabled}
          onToggle={() => handleToggle('tailscaleCheckEnabled', 'tailscale')}
          isLoading={loadingStates.tailscale}
        />
      </div>
    </div>
  );
};

export const networkMenuItem: SettingsMenuItem = {
  id: 'network',
  title: 'Network',
  icon: Network,
  description: 'Configure network and connectivity settings',
  content: {
    sections: [],
  },
};
