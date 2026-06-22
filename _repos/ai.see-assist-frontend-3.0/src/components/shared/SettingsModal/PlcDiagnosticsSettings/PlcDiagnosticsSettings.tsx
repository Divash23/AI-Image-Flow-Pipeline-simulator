import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getApiClient } from '../../../../api/apiClient';
import { IoControlMatrix } from './IoControlMatrix';
import { LiveProtocolLog } from './LiveProtocolLog';
import './PlcDiagnosticsSettings.css';

interface PlcDiagnosticsSettingsProps {
  onSettingChange?: (key: string, value: string | number | boolean) => void;
  isPresetMode?: boolean;
}

interface SignalConfig {
  name: string;
  direction: 'inbound' | 'outbound';
  type: 'boolean' | 'number' | 'string';
  description?: string;
  address?: string;
}

interface PlcConfiguration {
  signals: SignalConfig[];
  connected: boolean;
  protocol?: string;
}

interface SignalState {
  [signalName: string]: boolean | number | string;
}

const fetchPlcConfiguration = async (): Promise<PlcConfiguration> => {
  const api = await getApiClient();
  const response = await api.get<PlcConfiguration>('/api/hub/configuration');
  return response.data;
};

// Signal states are now received via WebSocket, no polling needed

const fetchForceModeStatus = async (): Promise<{ enabled: boolean }> => {
  const api = await getApiClient();
  const response = await api.get<{ enabled: boolean }>('/api/hub/force-mode');
  return response.data;
};

const enableForceMode = async (
  enabled: boolean
): Promise<{ enabled: boolean }> => {
  const api = await getApiClient();
  const response = await api.post<{ enabled: boolean }>('/api/hub/force-mode', {
    enabled,
  });
  return response.data;
};

const forceSignal = async (
  signalName: string,
  value: boolean | number | string
): Promise<void> => {
  const api = await getApiClient();
  await api.post('/api/hub/force-signal', { signalName, value });
};

export const PlcDiagnosticsSettings: React.FC<PlcDiagnosticsSettingsProps> = ({
  // onSettingChange,
  isPresetMode = false,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [forceModeEnabled, setForceModeEnabled] = useState(false);
  const [signalStates, setSignalStates] = useState<SignalState>({});

  // Handler for signal state updates from WebSocket
  const handleSignalStateUpdate = (
    update: SignalState | ((prev: SignalState) => SignalState)
  ) => {
    if (typeof update === 'function') {
      setSignalStates(update);
    } else {
      setSignalStates(update);
    }
  };

  // Fetch PLC configuration
  const { data: configuration, isLoading: isLoadingConfig } = useQuery({
    queryKey: ['plc-configuration'],
    queryFn: fetchPlcConfiguration,
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Fetch force mode status
  const { data: forceModeStatus } = useQuery({
    queryKey: ['plc-force-mode'],
    queryFn: fetchForceModeStatus,
    refetchInterval: 1000,
  });

  useEffect(() => {
    if (forceModeStatus) {
      setForceModeEnabled(forceModeStatus.enabled);
    }
  }, [forceModeStatus]);

  // Force mode toggle mutation
  const forceModeMutation = useMutation({
    mutationFn: enableForceMode,
    onSuccess: data => {
      setForceModeEnabled(data.enabled);
      queryClient.invalidateQueries({ queryKey: ['plc-force-mode'] });
    },
  });

  // Force signal mutation
  const forceSignalMutation = useMutation({
    mutationFn: ({
      signalName,
      value,
    }: {
      signalName: string;
      value: boolean | number | string;
    }) => forceSignal(signalName, value),
    onSuccess: (_, variables) => {
      // Optimistically update local state
      setSignalStates(prev => ({
        ...prev,
        [variables.signalName]: variables.value,
      }));
    },
    onError: (error: unknown) => {
      // eslint-disable-next-line no-console
      console.error('Failed to force signal:', error);
      // You could add a toast notification here if you have one
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to force signal: ${errorMessage}`);
    },
  });

  const handleForceModeToggle = () => {
    forceModeMutation.mutate(!forceModeEnabled);
  };

  const handleForceSignal = (
    signalName: string,
    value: boolean | number | string
  ) => {
    if (!forceModeEnabled) {
      // eslint-disable-next-line no-console
      console.warn('Force mode is not enabled');
      return;
    }
    // eslint-disable-next-line no-console
    console.log('Force signal:', { signalName, value });
    forceSignalMutation.mutate(
      { signalName, value },
      {
        onSuccess: () => {
          // eslint-disable-next-line no-console
          console.log('Force signal success:', signalName, value);
        },
        onError: (error: unknown) => {
          // eslint-disable-next-line no-console
          console.error('Force signal error:', error);
        },
      }
    );
  };

  if (isLoadingConfig) {
    return (
      <div className="plc-diagnostics-loading">
        <p>
          {t(
            'settings.modal.plcDiagnostics.loading',
            'Loading PLC configuration...'
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="plc-diagnostics-container">
      {/* Force Mode Warning Banner */}
      {forceModeEnabled && (
        <div className="force-mode-warning">
          <span className="warning-icon">⚠️</span>
          <span className="warning-text">
            {t(
              'settings.modal.plcDiagnostics.forceModeWarning',
              'DIAGNOSTIC MODE: PLC OUTPUTS ARE OVERRIDDEN'
            )}
          </span>
        </div>
      )}

      {/* Force Mode Toggle */}
      <div className="force-mode-control">
        <label className="force-mode-toggle">
          <input
            type="checkbox"
            checked={forceModeEnabled}
            onChange={handleForceModeToggle}
            disabled={isPresetMode || forceModeMutation.isPending}
          />
          <span className="toggle-label">
            {t(
              'settings.modal.plcDiagnostics.enableForceMode',
              'Enable Signal Injection / Force Mode'
            )}
          </span>
        </label>
      </div>

      {/* Split View Layout */}
      <div className="plc-diagnostics-split-view">
        {/* Left Panel: I/O Control Matrix */}
        <div className="plc-panel-left">
          <IoControlMatrix
            configuration={configuration}
            signalStates={signalStates || {}}
            forceModeEnabled={forceModeEnabled}
            onForceSignal={handleForceSignal}
            isLoading={false}
          />
        </div>

        {/* Right Panel: Live Protocol Log */}
        <div className="plc-panel-right">
          <LiveProtocolLog onSignalStateUpdate={handleSignalStateUpdate} />
        </div>
      </div>
    </div>
  );
};

import { Cpu } from 'lucide-react';

export const plcDiagnosticsMenuItem = {
  id: 'plcDiagnostics',
  title: 'PLC Diagnostics',
  icon: Cpu,
  description: 'PLC Diagnostics & I/O Control Panel',
  content: {
    sections: [],
  },
};

export default PlcDiagnosticsSettings;
