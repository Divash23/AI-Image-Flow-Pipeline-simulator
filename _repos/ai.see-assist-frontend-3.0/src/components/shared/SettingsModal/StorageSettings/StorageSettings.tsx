import React, { useState, useEffect } from 'react';
import {
  HardDrive,
  Download,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { SettingsMenuItem } from '../types';
import { DataRetentionService } from '../../../../services/dataRetentionService';
import {
  downloadResults,
  exportResultsJson,
  clearHistory,
} from '../../../../queries/components.query';
import './StorageSettings.css';
import { Spinner } from '../../Spinner/Spinner';
import { useTranslation } from 'react-i18next';
import { useComponentResultsStore } from '../../../../store/componentResultsStore';
import { toast } from 'react-toastify';
import {
  useAzureConfig,
  useSaveAzureConfig,
  useTestAzureConnection,
  useStorageMode,
  useSetStorageMode,
  useUploadMode,
  useSetUploadMode,
} from '../../../../queries/settings.query';
import { useSocket } from '../../../../hooks/useSocket';
import { useAuthStore } from '../../../../store/authStore';
import { useFeatureFlagsStore } from '../../../../store/featureFlagsStore';

interface StorageSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
}

interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
}

const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
}) => {
  const { t } = useTranslation();

  if (!isOpen) {
    return null;
  }

  return (
    <div className="confirmation-dialog-overlay" onClick={onClose}>
      <div className="confirmation-dialog" onClick={e => e.stopPropagation()}>
        <h4>{title}</h4>
        <p>{message}</p>
        <div className="confirmation-dialog-buttons">
          <button className="cancel" onClick={onClose}>
            {t('common.buttons.cancel')}
          </button>
          <button className="confirm" onClick={onConfirm}>
            {t('common.buttons.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
};

export const StorageSettings: React.FC<StorageSettingsProps> = ({
  onSettingChange,
  isPresetMode,
}) => {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const { isFeatureEnabled } = useFeatureFlagsStore();
  const isAuthEnabled = isFeatureEnabled('assist.authentication');
  const canManageAzure = !isAuthEnabled || user?.role === 'admin';
  const [isLoading, setIsLoading] = useState(true);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeExportTab, setActiveExportTab] = useState<'csv' | 'json'>('csv');
  const [isExporting, setIsExporting] = useState(false);
  const [settings, setSettings] = useState({
    retentionDays: 90,
    autoCleanup: true,
    storageLimit: 1000,
    storageUsed: 0,
    availableSpace: 0,
    volumeTotalGb: 0,
    volumeUsedGb: 0,
    currentInspectionsCount: 0,
    maxInspectionsCount: 0,
  });
  const [localRetentionDays, setLocalRetentionDays] = useState(90);
  const [localStorageLimit, setLocalStorageLimit] = useState(1000);
  const { reset: resetComponentStore } = useComponentResultsStore();
  const [azureForm, setAzureForm] = useState({
    accountName: '',
    accountKey: '',
    containerName: '',
  });
  const [showAccountKey, setShowAccountKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [showAzureCredentialWarning, setShowAzureCredentialWarning] =
    useState(false);

  const { data: azureConfigData } = useAzureConfig();
  const { data: storageModeData } = useStorageMode();
  const { data: uploadModeData } = useUploadMode();

  const MASKED_KEY = '••••••••';

  // Populate Azure form — show masked key when credentials are already saved
  useEffect(() => {
    if (azureConfigData) {
      setAzureForm(prev => ({
        ...prev,
        accountName: azureConfigData.accountName ?? '',
        containerName: azureConfigData.containerName ?? '',
        accountKey: azureConfigData.accountName ? MASKED_KEY : '',
      }));
    }
  }, [azureConfigData]);

  const { mutate: saveAzureConfig, isPending: isSavingAzure } =
    useSaveAzureConfig({
      onSuccess: () => {
        toast.success(t('settings.modal.storage.azure.saveSuccess'));
      },
      onError: () => {
        toast.error(t('settings.modal.storage.azure.saveError'));
      },
    });

  const { mutate: testAzureConnection, isPending: isTestingAzure } =
    useTestAzureConnection({
      onSuccess: result => {
        setTestResult(result);
      },
      onError: () => {
        setTestResult({
          success: false,
          message: t('settings.modal.storage.azure.saveError'),
        });
      },
    });

  const { mutate: setStorageMode } = useSetStorageMode({
    onSuccess: () => {
      toast.success(t('settings.modal.storage.azure.modeSuccess'));
    },
    onError: () => {
      toast.error(t('settings.modal.storage.azure.modeError'));
    },
  });

  const { mutate: setUploadMode } = useSetUploadMode({
    onSuccess: () => {
      toast.success(t('settings.modal.storage.uploadMode.updateSuccess'));
    },
    onError: () => {
      toast.error(t('settings.modal.storage.uploadMode.updateError'));
    },
  });

  const hasAzureCredentials = !!(
    azureConfigData?.accountName && azureConfigData?.containerName
  );
  const isAzureEnabled = storageModeData?.mode === 'azure';
  const currentUploadMode = uploadModeData?.mode || 'instant';

  const handleAzureFormChange = (field: string, value: string) => {
    setAzureForm(prev => ({ ...prev, [field]: value }));
    setTestResult(null);
    if (hasAzureCredentials) {
      setShowAzureCredentialWarning(true);
    }
  };

  const resolvedKey =
    azureForm.accountKey === MASKED_KEY ? '***' : azureForm.accountKey;

  const handleSaveAzure = () => {
    setShowAzureCredentialWarning(false);
    saveAzureConfig({
      accountName: azureForm.accountName,
      accountKey: resolvedKey,
      containerName: azureForm.containerName,
      isEnabled: isAzureEnabled,
    });
  };

  const handleTestAzure = () => {
    setTestResult(null);
    testAzureConnection({
      accountName: azureForm.accountName,
      accountKey: resolvedKey,
      containerName: azureForm.containerName,
    });
  };

  const handleSettingChange = async (
    id: string,
    value: string | number | boolean
  ) => {
    // Update local state immediately for responsive UI
    setSettings(prev => ({ ...prev, [id]: value }));

    // Map settings to API format and update
    const apiUpdate: Record<string, unknown> = {};
    if (id === 'storageLimit') {
      apiUpdate.maxStorageSizeGb = value;
    } else if (id === 'retentionDays' || id === 'autoCleanup') {
      apiUpdate[id] = value;
    }

    try {
      if (Object.keys(apiUpdate).length > 0) {
        const response = await DataRetentionService.updateConfig(apiUpdate);
        // Update local state with server response
        setSettings(prev => ({
          ...prev,
          retentionDays: response.config.retentionDays,
          autoCleanup: response.config.autoCleanup,
          storageLimit: response.config.maxStorageSizeGb,
          storageUsed: response.currentSizeGb,
          availableSpace: response.availableSpaceGb,
          volumeTotalGb: response.volumeTotalGb ?? prev.volumeTotalGb,
          volumeUsedGb: response.volumeUsedGb ?? prev.volumeUsedGb,
          currentInspectionsCount:
            response.currentInspectionsCount ?? prev.currentInspectionsCount,
          maxInspectionsCount:
            response.maxInspectionsCount ?? prev.maxInspectionsCount,
        }));
        // Notify parent component of changes
        onSettingChange(id, value);
      }
    } catch (error) {
      // console.error('Failed to update data retention config:', error);
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      setErrorMessage(`Failed to update setting: ${errorMessage}`);
      // Revert to previous state on error by fetching current config
      loadDataRetentionConfig();
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearHistory();
      // Reset the component results store to clear data on the main page
      resetComponentStore();
      setShowConfirmDialog(false);
      // Refresh data retention config after clearing history
      loadDataRetentionConfig();
      toast.success('Inspection history cleared successfully');
    } catch (error) {
      // console.error('Failed to clear inspection history:', error);
      toast.error('Failed to clear inspection history');
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      if (activeExportTab === 'json') {
        await exportResultsJson();
      } else {
        await downloadResults();
      }
    } catch (error) {
      // Error handling is done in the API functions
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const loadDataRetentionConfig = async () => {
    setIsLoading(true);
    try {
      const response = await DataRetentionService.getConfig();
      setSettings(prev => ({
        ...prev,
        retentionDays: response.config.retentionDays,
        autoCleanup: response.config.autoCleanup,
        storageLimit: response.config.maxStorageSizeGb,
        storageUsed: response.currentSizeGb,
        availableSpace: response.availableSpaceGb,
        volumeTotalGb: response.volumeTotalGb ?? 0,
        volumeUsedGb: response.volumeUsedGb ?? 0,
        currentInspectionsCount: response.currentInspectionsCount || 0,
        maxInspectionsCount: response.maxInspectionsCount || 0,
      }));
      setLocalRetentionDays(response.config.retentionDays);
      const volumeTotal = response.volumeTotalGb ?? 0;
      const clampedLimit =
        volumeTotal > 0
          ? Math.min(response.config.maxStorageSizeGb, Math.floor(volumeTotal))
          : response.config.maxStorageSizeGb;
      setLocalStorageLimit(clampedLimit);
    } catch (error) {
      // console.error('Failed to load data retention config:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const { subscribe } = useSocket();

  useEffect(() => {
    loadDataRetentionConfig();
  }, []);

  // Listen for storage notifications via WebSocket
  useEffect(() => {
    const unsubscribe = subscribe([
      {
        event: 'storage:notification',
        handler: (data: {
          message: string;
          componentId?: string;
          imagesDeleted?: number;
          spaceFreedGb?: number;
        }) => {
          toast.warning(data.message, {
            position: 'top-right',
            autoClose: 5000,
            hideProgressBar: false,
            closeOnClick: true,
            pauseOnHover: true,
            draggable: true,
          });
          // Refresh storage stats after deletion
          loadDataRetentionConfig();
        },
      },
    ]);

    return () => {
      unsubscribe();
    };
  }, [subscribe]);

  if (isLoading) {
    return (
      <div className="settings-sections">
        <div className="settings-loading">
          <Spinner />
          <span>{t('settings.modal.storage.loading')}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="settings-sections">
      {errorMessage && (
        <div className="error-message">
          <span>{errorMessage}</span>
          <button onClick={() => setErrorMessage(null)} className="error-close">
            ×
          </button>
        </div>
      )}
      <div className="setting-section">
        <h3>{t('settings.modal.storage.export.title')}</h3>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.modal.storage.export.downloadHistory')}
            </span>
            <span className="setting-description">
              {activeExportTab === 'json'
                ? t('settings.modal.storage.export.downloadJSON_description')
                : t(
                    'settings.modal.storage.export.downloadHistory_description'
                  )}
            </span>
          </div>
          <div className="setting-control">
            <div className="export-tabs-container">
              <div className="export-tabs">
                <button
                  className={`export-tab ${activeExportTab === 'json' ? 'active' : ''}`}
                  onClick={() => setActiveExportTab('json')}
                  disabled={isExporting}
                >
                  {t('settings.modal.storage.export.tabJson')}
                </button>
                <button
                  className={`export-tab ${activeExportTab === 'csv' ? 'active' : ''}`}
                  onClick={() => setActiveExportTab('csv')}
                  disabled={isExporting}
                >
                  {t('settings.modal.storage.export.tabCsv')}
                </button>
              </div>
              <button
                onClick={handleExport}
                className="download-button action-button"
                disabled={isExporting}
                title={
                  activeExportTab === 'json'
                    ? t('settings.modal.storage.export.downloadJSON')
                    : t('settings.modal.storage.export.downloadCSV')
                }
              >
                {isExporting ? (
                  <>
                    <Spinner />
                    <span>
                      {t('settings.modal.storage.export.downloading')}
                    </span>
                  </>
                ) : (
                  <>
                    <Download size={20} />
                    <span>
                      {activeExportTab === 'json'
                        ? t('settings.modal.storage.export.downloadJSON')
                        : t('settings.modal.storage.export.downloadCSV')}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.modal.storage.export.clearHistory')}
            </span>
            <span className="setting-description">
              {t('settings.modal.storage.export.clearHistory_description')}
            </span>
          </div>
          <div className="setting-control">
            <button
              onClick={() => setShowConfirmDialog(true)}
              className="clear-button action-button"
              title={t('settings.modal.storage.export.clearHistoryButton')}
            >
              <Trash2 size={20} />
              <span>
                {t('settings.modal.storage.export.clearHistoryButton')}
              </span>
            </button>
          </div>
        </div>
      </div>

      {canManageAzure && (
        <div className="setting-section">
          <h3>{t('settings.modal.storage.azure.title')}</h3>

          {/* Enable toggle */}
          <div className="setting-item">
            <div className="setting-item-text">
              <span className="setting-item-title">
                {t('settings.modal.storage.azure.enable')}
              </span>
              <span className="setting-description">
                {!hasAzureCredentials
                  ? t('settings.modal.storage.azure.noCredentials')
                  : t('settings.modal.storage.azure.enable_description')}
              </span>
            </div>
            <div className="setting-control">
              <label
                className={`switch ${!hasAzureCredentials ? 'disabled' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={isAzureEnabled}
                  disabled={!hasAzureCredentials}
                  onChange={e =>
                    setStorageMode(e.target.checked ? 'azure' : 'local')
                  }
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>

          {/* Account Name */}
          <div className="setting-item">
            <div className="setting-item-text">
              <span className="setting-item-title">
                {t('settings.modal.storage.azure.accountName')}
              </span>
            </div>
            <div className="setting-control">
              <input
                type="text"
                className="number-input"
                style={{ width: '260px' }}
                value={azureForm.accountName}
                placeholder={t(
                  'settings.modal.storage.azure.accountName_placeholder'
                )}
                onChange={e =>
                  handleAzureFormChange('accountName', e.target.value)
                }
              />
            </div>
          </div>

          {/* Account Key */}
          <div className="setting-item">
            <div className="setting-item-text">
              <span className="setting-item-title">
                {t('settings.modal.storage.azure.accountKey')}
              </span>
            </div>
            <div className="setting-control" style={{ gap: '8px' }}>
              <input
                type={showAccountKey ? 'text' : 'password'}
                className="number-input"
                style={{ width: '260px' }}
                value={azureForm.accountKey}
                placeholder={t(
                  'settings.modal.storage.azure.accountKey_placeholder'
                )}
                onChange={e =>
                  handleAzureFormChange('accountKey', e.target.value)
                }
              />
              {azureForm.accountKey !== MASKED_KEY && (
                <button
                  className="update-button"
                  onClick={() => setShowAccountKey(v => !v)}
                  title={showAccountKey ? 'Hide' : 'Show'}
                >
                  {showAccountKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              )}
            </div>
          </div>

          {/* Container Name */}
          <div className="setting-item">
            <div className="setting-item-text">
              <span className="setting-item-title">
                {t('settings.modal.storage.azure.containerName')}
              </span>
            </div>
            <div className="setting-control">
              <input
                type="text"
                className="number-input"
                style={{ width: '260px' }}
                value={azureForm.containerName}
                placeholder={t(
                  'settings.modal.storage.azure.containerName_placeholder'
                )}
                onChange={e =>
                  handleAzureFormChange('containerName', e.target.value)
                }
              />
            </div>
          </div>

          {/* Credential change warning */}
          {showAzureCredentialWarning && (
            <div className="azure-credential-warning">
              ⚠️ {t('settings.modal.storage.azure.credentialChangeWarning')}
            </div>
          )}

          {/* Actions row */}
          <div className="setting-item">
            <div className="setting-item-text">
              {testResult && (
                <span
                  className="setting-description"
                  style={{
                    color: testResult.success
                      ? 'var(--color-success, #22c55e)'
                      : 'var(--color-error, #ef4444)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {testResult.success ? (
                    <CheckCircle size={14} />
                  ) : (
                    <XCircle size={14} />
                  )}
                  {testResult.success
                    ? t('settings.modal.storage.azure.testSuccess')
                    : testResult.message}
                </span>
              )}
            </div>
            <div className="setting-control" style={{ gap: '8px' }}>
              <button
                className="update-button"
                onClick={handleTestAzure}
                disabled={
                  isTestingAzure ||
                  !azureForm.accountName ||
                  !azureForm.accountKey ||
                  !azureForm.containerName
                }
              >
                {isTestingAzure ? (
                  <>
                    <Spinner />
                    <span>{t('settings.modal.storage.azure.testing')}</span>
                  </>
                ) : (
                  t('settings.modal.storage.azure.testButton')
                )}
              </button>
              <button
                className="update-button"
                onClick={handleSaveAzure}
                disabled={isSavingAzure || !testResult?.success}
              >
                {isSavingAzure ? (
                  <>
                    <Spinner />
                    <span>{t('settings.modal.storage.azure.saving')}</span>
                  </>
                ) : (
                  t('settings.modal.storage.azure.saveButton')
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="setting-section">
        <h3>{t('settings.modal.storage.uploadMode.title')}</h3>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.modal.storage.uploadMode.label')}
            </span>
            <span className="setting-description">
              {currentUploadMode === 'instant'
                ? t('settings.modal.storage.uploadMode.instant_description')
                : t('settings.modal.storage.uploadMode.deferred_description')}
            </span>
          </div>
          <div className="setting-control">
            <label className="switch">
              <input
                type="checkbox"
                checked={currentUploadMode === 'deferred'}
                onChange={e =>
                  setUploadMode(e.target.checked ? 'deferred' : 'instant')
                }
              />
              <span className="slider"></span>
            </label>
            <span
              style={{
                marginLeft: '12px',
                fontSize: '14px',
                color: 'var(--color-text-secondary)',
              }}
            >
              {currentUploadMode === 'deferred'
                ? t('settings.modal.storage.uploadMode.deferred')
                : t('settings.modal.storage.uploadMode.instant')}
            </span>
          </div>
        </div>
      </div>

      <div className="setting-section">
        <h3>{t('settings.modal.storage.retention.title')}</h3>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.modal.storage.retention.autoCleanup')}
            </span>
            <span className="setting-description">
              {t('settings.modal.storage.retention.autoCleanup_description')}
            </span>
            <span
              className="setting-description"
              style={{ color: 'var(--color-error, #ef4444)', display: 'block' }}
            >
              Note: If storage usage exceeds 90% of the volume, cleanup runs
              automatically regardless of this setting.
            </span>
          </div>
          <div className="setting-control">
            <label className={`switch ${isPresetMode ? 'disabled' : ''}`}>
              <input
                type="checkbox"
                checked={settings.autoCleanup}
                onChange={e =>
                  handleSettingChange('autoCleanup', e.target.checked)
                }
                disabled={isPresetMode}
              />
              <span className="slider"></span>
            </label>
          </div>
        </div>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.modal.storage.retention.retentionPeriod')}
            </span>
            <span className="setting-description">
              {t(
                'settings.modal.storage.retention.retentionPeriod_description'
              )}
            </span>
          </div>
          <div className="setting-control">
            <input
              type="number"
              value={localRetentionDays}
              onChange={e => setLocalRetentionDays(parseInt(e.target.value))}
              min={1}
              max={365}
              className={`number-input ${isPresetMode ? 'disabled' : ''}`}
              disabled={isPresetMode}
            />
            <button
              onClick={() =>
                handleSettingChange('retentionDays', localRetentionDays)
              }
              disabled={isPresetMode}
              className="update-button"
            >
              Update
            </button>
          </div>
        </div>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.modal.storage.retention.storageLimit')}
            </span>
            <span className="setting-description">
              {t('settings.modal.storage.retention.storageLimit_description')}
              <br />
              {settings.volumeTotalGb > 0
                ? `Volume size: ${settings.volumeTotalGb.toFixed(1)} GB`
                : `Available space: ${settings.availableSpace?.toFixed(1) || '0'} GB`}
            </span>
            {settings.volumeTotalGb > 0 &&
              localStorageLimit > settings.volumeTotalGb && (
                <span
                  className="setting-description"
                  style={{
                    color: 'var(--color-error, #ef4444)',
                    display: 'block',
                  }}
                >
                  {'Cannot exceed volume size of '}
                  {settings.volumeTotalGb.toFixed(1)} GB
                </span>
              )}
          </div>
          <div className="setting-control">
            <input
              type="number"
              value={localStorageLimit}
              onChange={e => setLocalStorageLimit(parseInt(e.target.value))}
              min={1}
              max={
                settings.volumeTotalGb > 0
                  ? Math.floor(settings.volumeTotalGb)
                  : 1000
              }
              className={`number-input ${isPresetMode ? 'disabled' : ''}`}
              disabled={isPresetMode}
            />
            <button
              onClick={() =>
                handleSettingChange('storageLimit', localStorageLimit)
              }
              disabled={
                isPresetMode ||
                (settings.volumeTotalGb > 0 &&
                  localStorageLimit > settings.volumeTotalGb)
              }
              className="update-button"
            >
              Update
            </button>
          </div>
        </div>
      </div>

      <div className="setting-section">
        <h3>{t('settings.modal.storage.status.title')}</h3>

        {/* Volume Bar */}
        {settings.volumeTotalGb > 0 && (
          <div className="storage-utilization">
            <div className="storage-info">
              <span className="storage-used">
                {settings.volumeUsedGb.toFixed(1)} GB used
              </span>
              <span className="storage-total">
                of {settings.volumeTotalGb.toFixed(1)} GB (total volume)
              </span>
            </div>
            <div className="storage-bar-container">
              <div
                className="storage-bar"
                style={{
                  width: `${Math.min((settings.volumeUsedGb / settings.volumeTotalGb) * 100, 100)}%`,
                  backgroundColor:
                    settings.volumeUsedGb / settings.volumeTotalGb > 0.9
                      ? '#ff4757'
                      : '#0090D4',
                }}
              >
                <div className="storage-bar-shine"></div>
              </div>
            </div>
            <div className="storage-info" style={{ marginTop: '6px' }}>
              <span
                className="storage-used"
                style={{ fontSize: '12px', opacity: 0.7 }}
              >
                {'Line Inspector images: '}
                {settings.storageUsed?.toFixed(1) || '0'} GB
              </span>
              <span
                className="storage-total"
                style={{ fontSize: '12px', opacity: 0.7 }}
              >
                {'Available: '}
                {settings.availableSpace?.toFixed(1) || '0'} GB
              </span>
            </div>
          </div>
        )}

        {/* Inspections Bar */}
        {settings.maxInspectionsCount > 0 && (
          <div className="storage-utilization" style={{ marginTop: '20px' }}>
            <div className="storage-info">
              <span className="storage-used">
                {settings.currentInspectionsCount || 0} Inspections stored
              </span>
              <span className="storage-total">
                of {settings.maxInspectionsCount} Inspections
              </span>
            </div>
            <div className="storage-bar-container">
              <div
                className="storage-bar"
                style={{
                  width: `${Math.min(((settings.currentInspectionsCount || 0) / settings.maxInspectionsCount) * 100, 100)}%`,
                  backgroundColor:
                    (settings.currentInspectionsCount || 0) /
                      settings.maxInspectionsCount >
                    0.9
                      ? '#ff4757'
                      : '#0090D4',
                }}
              >
                <div className="storage-bar-shine"></div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmationDialog
        isOpen={showConfirmDialog}
        onClose={() => setShowConfirmDialog(false)}
        onConfirm={handleClearHistory}
        title={t('settings.modal.storage.export.confirmTitle')}
        message={t('settings.modal.storage.export.confirmMessage')}
      />
    </div>
  );
};

export const storageMenuItem: SettingsMenuItem = {
  id: 'storage',
  title: 'Storage',
  icon: HardDrive,
  description: 'Manage data storage and retention settings',
  content: {
    sections: [],
  },
};

export default StorageSettings;
