import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';
import { Info, Monitor, Play, Pause } from 'lucide-react';

import './ThumbnailGridHeader.css';

import SettingsIcon from '../../../assets/icons/SettingsIcon';
import { UseHealthCheck } from '../../../hooks/useHealthCheck';
import { useNetworkStatus } from '../../../hooks/useNetworkStatus';
import { useEngineStatus } from '../../../queries/health.query';
import SettingsModal from '../SettingsModal/SettingsModal';
import AboutModal from '../AboutModal/AboutModal';
import { useComponentResultsStore } from '../../../store/componentResultsStore';

interface ThumbnailGridHeaderProps {
  getLatestComponent?: () => void;
}

const ThumbnailGridHeader: React.FC<ThumbnailGridHeaderProps> = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isAnalyticsPage = location.pathname === '/analytics';

  const [engineStatus, setEngineStatus] = useState<string | undefined>(
    'disconnect'
  );
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState('');
  const { data: networkStatus } = useNetworkStatus();

  const { data: healthcheck } = UseHealthCheck();
  const { data: engineData } = useEngineStatus();

  // Auto-jump to newest feature
  // Use the store hook to get the state value
  const autoJumpToNewest = useComponentResultsStore(
    state => state?.autoJumpToNewest ?? false
  );

  // Get the action directly from getState to avoid any hydration issues
  const handleToggleAutoJump = () => {
    const currentState = useComponentResultsStore.getState();
    if (currentState?.setAutoJumpToNewest) {
      const newValue = !currentState.autoJumpToNewest;
      currentState.setAutoJumpToNewest(newValue);
    }
  };

  useEffect(() => {
    setEngineStatus(healthcheck?.status || 'disconnect');
  }, [healthcheck]);

  const getNetworkOperationalStatus = () => {
    if (!networkStatus?.status) {
      return null;
    }

    const status = networkStatus.status;

    const internetEnabled = status.internet !== undefined;
    const dnsEnabled = status.dns !== undefined;
    const tailscaleEnabled = status.tailscale !== undefined;

    if (!internetEnabled || !dnsEnabled || !tailscaleEnabled) {
      return null;
    }

    const allOperational =
      status.internet.isOperational &&
      status.dns.isOperational &&
      status.tailscale.isOperational;

    return allOperational;
  };

  const allNetworkStatusesOperational = getNetworkOperationalStatus();

  const engineStatusClass =
    engineStatus === 'ok'
      ? 'status-ok'
      : engineStatus === 'Degraded'
        ? 'status-degraded'
        : engineStatus === 'disconnect' || !engineStatus
          ? 'status-disconnect'
          : 'status-unknown';

  const inferenceStatusClass =
    engineData === undefined
      ? 'status-degraded'
      : engineData.status === 'ready'
        ? 'status-ok'
        : 'status-unknown';

  const networkStatusClass =
    allNetworkStatusesOperational === true
      ? 'status-ok'
      : allNetworkStatusesOperational === false
        ? 'status-disconnect'
        : 'status-degraded';

  return (
    <div className="thumbnail-header-wrapper">
      {/* Left: Settings + About + Auto-Jump Toggle */}
      <div className="header-left-controls animate-fade-in stagger-2">
        <button
          className="icons-button settings-button"
          onClick={() => setIsSettingsModalOpen(true)}
          aria-label={t('statusbar.openSettings')}
        >
          <SettingsIcon color="currentColor" />
        </button>
        <button
          className="icons-button"
          onClick={() => setIsAboutModalOpen(true)}
          aria-label={t('header.about', 'About')}
          title={t('header.about', 'About')}
        >
          <Info size={20} />
        </button>
        <button
          className={`icons-button auto-jump-toggle ${autoJumpToNewest ? 'active' : ''}`}
          onClick={handleToggleAutoJump}
          aria-label={
            autoJumpToNewest
              ? t(
                  'header.autoJumpEnabled',
                  'Auto-jump enabled (click to pause)'
                )
              : t(
                  'header.autoJumpDisabled',
                  'Auto-jump disabled (click to enable)'
                )
          }
          title={
            autoJumpToNewest
              ? t(
                  'header.autoJumpEnabled',
                  'Auto-jump enabled (click to pause)'
                )
              : t(
                  'header.autoJumpDisabled',
                  'Auto-jump disabled (click to enable)'
                )
          }
        >
          {autoJumpToNewest ? <Pause size={20} /> : <Play size={20} />}
        </button>
      </div>

      {/* Right: Engine + Network */}
      <div className="header-right-actions header-right-status-chips animate-fade-in stagger-4">
        <div className={`status-chip ${engineStatusClass}`}>
          <div className={`outer-indicator ${engineStatusClass}`}>
            <div
              className={`inner-indicator ${engineStatusClass}${engineStatus === 'ok' ? ' pulse' : ''}`}
            />
          </div>
          <span className="status-chip-label">
            {t('statusbar.systemRunning')}
          </span>
        </div>

        <div className={`status-chip ${inferenceStatusClass}`}>
          <div className={`outer-indicator ${inferenceStatusClass}`}>
            <div
              className={`inner-indicator ${inferenceStatusClass}${engineData?.status === 'ready' ? ' pulse' : ''}`}
            />
          </div>
          <span className="status-chip-label">
            {t('statusbar.engineStatus')}
          </span>
        </div>

        <button
          className={`status-chip clickable ${networkStatusClass}`}
          onClick={() => {
            setIsSettingsModalOpen(true);
            setActiveSettingsTab('network');
          }}
        >
          <div className={`outer-indicator ${networkStatusClass}`}>
            <div className={`inner-indicator ${networkStatusClass}`} />
          </div>
          <span className="status-chip-label">
            {t('statusbar.networkConnection')}
          </span>
        </button>

        {isAnalyticsPage && (
          <button
            className="hmi-view-toggle-button"
            onClick={() => navigate('/')}
          >
            <Monitor size={14} />
            <span>
              {t('statusbar.liveInspectionView', 'Live Inspection View')}
            </span>
          </button>
        )}
      </div>

      {isAboutModalOpen && (
        <AboutModal
          isOpen={isAboutModalOpen}
          onClose={() => setIsAboutModalOpen(false)}
        />
      )}

      {isSettingsModalOpen && (
        <SettingsModal
          isOpen={isSettingsModalOpen}
          onClose={() => setIsSettingsModalOpen(false)}
          initialTab={activeSettingsTab}
        />
      )}
    </div>
  );
};

export default ThumbnailGridHeader;
