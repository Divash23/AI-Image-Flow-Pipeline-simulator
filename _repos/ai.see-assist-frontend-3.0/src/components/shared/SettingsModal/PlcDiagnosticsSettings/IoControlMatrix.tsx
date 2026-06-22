import React from 'react';
import { useTranslation } from 'react-i18next';
import './IoControlMatrix.css';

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

interface IoControlMatrixProps {
  configuration?: PlcConfiguration;
  signalStates: Record<string, boolean | number | string>;
  forceModeEnabled: boolean;
  onForceSignal: (signalName: string, value: boolean | number | string) => void;
  isLoading: boolean;
}

export const IoControlMatrix: React.FC<IoControlMatrixProps> = ({
  configuration,
  signalStates,
  forceModeEnabled,
  onForceSignal,
  isLoading,
}) => {
  const { t } = useTranslation();

  if (!configuration) {
    return (
      <div className="io-matrix-empty">
        <p>
          {t(
            'settings.modal.plcDiagnostics.noConfiguration',
            'No PLC configuration available'
          )}
        </p>
      </div>
    );
  }

  const inboundSignals = configuration.signals.filter(
    s => s.direction === 'inbound'
  );
  const outboundSignals = configuration.signals.filter(
    s => s.direction === 'outbound'
  );

  const renderInboundSignal = (signal: SignalConfig) => {
    const currentValue = signalStates[signal.name];
    const isActive =
      signal.type === 'boolean'
        ? Boolean(currentValue)
        : currentValue !== undefined;

    return (
      <div key={signal.name} className="io-signal-item io-signal-inbound">
        <div className="signal-header">
          <span className="signal-name">{signal.name}</span>
          {signal.description && (
            <span className="signal-description">{signal.description}</span>
          )}
        </div>
        <div className="signal-indicator">
          <div className={`led-indicator ${isActive ? 'led-on' : 'led-off'}`}>
            <div className="led-glow"></div>
          </div>
          <span className="signal-value">
            {currentValue !== undefined ? String(currentValue) : '---'}
          </span>
        </div>
      </div>
    );
  };

  const renderOutboundSignal = (signal: SignalConfig) => {
    const currentValue = signalStates[signal.name];

    return (
      <div key={signal.name} className="io-signal-item io-signal-outbound">
        <div className="signal-header">
          <span className="signal-name">{signal.name}</span>
          {signal.description && (
            <span className="signal-description">{signal.description}</span>
          )}
        </div>
        <div className="signal-control">
          {signal.type === 'boolean' ? (
            <div className="boolean-controls">
              <button
                className={`control-btn ${currentValue === true ? 'active' : ''}`}
                onClick={() => onForceSignal(signal.name, true)}
                disabled={!forceModeEnabled}
                title={
                  forceModeEnabled ? undefined : 'Enable Force Mode to control'
                }
              >
                ON
              </button>
              <button
                className={`control-btn ${currentValue === false ? 'active' : ''}`}
                onClick={() => onForceSignal(signal.name, false)}
                disabled={!forceModeEnabled}
                title={
                  forceModeEnabled ? undefined : 'Enable Force Mode to control'
                }
              >
                OFF
              </button>
            </div>
          ) : signal.type === 'number' ? (
            <input
              type="number"
              className="number-input"
              value={typeof currentValue === 'number' ? currentValue : 0}
              onChange={e => onForceSignal(signal.name, Number(e.target.value))}
              disabled={!forceModeEnabled}
            />
          ) : (
            <input
              type="text"
              className="text-input"
              value={typeof currentValue === 'string' ? currentValue : ''}
              onChange={e => onForceSignal(signal.name, e.target.value)}
              disabled={!forceModeEnabled}
            />
          )}
          <span className="current-value-display">
            {currentValue !== undefined ? String(currentValue) : '---'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="io-control-matrix">
      <div className="io-matrix-header">
        <h3>
          {t('settings.modal.plcDiagnostics.ioMatrix', 'I/O Control Matrix')}
        </h3>
        <div
          className={`connection-status ${configuration.connected ? 'connected' : 'disconnected'}`}
        >
          <span
            className={`status-indicator ${configuration.connected ? 'connected' : 'disconnected'}`}
          ></span>
          <span>{configuration.connected ? 'Connected' : 'Disconnected'}</span>
        </div>
      </div>

      {isLoading && (
        <div className="io-matrix-loading">
          <p>
            {t(
              'settings.modal.plcDiagnostics.loadingStates',
              'Loading signal states...'
            )}
          </p>
        </div>
      )}

      {/* Inbound Signals (Status Indicators) */}
      {inboundSignals.length > 0 && (
        <div className="io-signal-group">
          <h4 className="signal-group-title">
            {t(
              'settings.modal.plcDiagnostics.inboundSignals',
              'Inbound (PLC → AI)'
            )}
          </h4>
          <div className="signal-list">
            {inboundSignals.map(renderInboundSignal)}
          </div>
        </div>
      )}

      {/* Outbound Signals (Interactive Controls) */}
      {outboundSignals.length > 0 && (
        <div className="io-signal-group">
          <h4 className="signal-group-title">
            {t(
              'settings.modal.plcDiagnostics.outboundSignals',
              'Outbound (AI → PLC)'
            )}
          </h4>
          <div className="signal-list">
            {outboundSignals.map(renderOutboundSignal)}
          </div>
        </div>
      )}

      {configuration.signals.length === 0 && (
        <div className="io-matrix-empty">
          <p>
            {t(
              'settings.modal.plcDiagnostics.noSignals',
              'No signals configured'
            )}
          </p>
        </div>
      )}
    </div>
  );
};
