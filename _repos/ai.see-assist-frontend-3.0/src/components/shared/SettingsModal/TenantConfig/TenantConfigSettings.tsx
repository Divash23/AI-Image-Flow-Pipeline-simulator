import React, { useState, useEffect } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { SettingsMenuItem } from '../types';
import { Spinner } from '../../Spinner/Spinner';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import {
  useConfigHubStatus,
  useConfigHubSource,
  useSetSource,
  useTriggerRefetch,
  useConfigHubProjects,
  useConfigHubModels,
  useConfigHubRedisPayload,
  useHiddenLabels,
  useSetHiddenLabels,
} from '../../../../queries/configHub.query';
import './TenantConfigSettings.css';

interface TenantConfigSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
}

export const TenantConfigSettings: React.FC<TenantConfigSettingsProps> = () => {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    tenantUrl: '',
    username: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<
    number | undefined
  >(undefined);
  const [selectedModelUuid, setSelectedModelUuid] = useState<
    string | undefined
  >(undefined);
  const [selectedModelEpoch, setSelectedModelEpoch] = useState<
    number | undefined
  >(undefined);
  const [projectsEnabled, setProjectsEnabled] = useState(false);
  const [modelsEnabled, setModelsEnabled] = useState(false);
  const [showRedisPayload, setShowRedisPayload] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [modalProjectId, setModalProjectId] = useState<number | undefined>(
    undefined
  );
  const [modalModelUuid, setModalModelUuid] = useState<string | undefined>(
    undefined
  );
  const [modalModelEpoch, setModalModelEpoch] = useState<number | undefined>(
    undefined
  );
  const [modalModelsEnabled, setModalModelsEnabled] = useState(false);

  const {
    data: status,
    isLoading: isLoadingStatus,
    isError: isStatusError,
  } = useConfigHubStatus();
  const { data: source } = useConfigHubSource();

  const { data: redisPayload, isFetching: isFetchingRedisPayload } =
    useConfigHubRedisPayload(showRedisPayload);

  const {
    data: projects,
    isFetching: isFetchingProjects,
    isError: isProjectsError,
    error: projectsError,
  } = useConfigHubProjects(projectsEnabled);
  const {
    data: models,
    isFetching: isFetchingModels,
    isError: isModelsError,
    error: modelsError,
  } = useConfigHubModels(
    (modelsEnabled && selectedProjectId != null) ||
      (modalModelsEnabled && modalProjectId != null)
  );

  // Populate form from stored source
  useEffect(() => {
    if (source) {
      setForm(prev => ({
        ...prev,
        tenantUrl: source.tenantUrl ?? '',
        username: source.tenantUsername ?? '',
      }));
      if (source.projectId != null) {
        setSelectedProjectId(source.projectId);
      }
      if (source.selectedModelUuid) {
        setSelectedModelUuid(source.selectedModelUuid);
      }
      if (source.selectedModelEpoch != null) {
        setSelectedModelEpoch(source.selectedModelEpoch);
      }
    }
  }, [source]);

  // Enable models once a project is selected and projects have been loaded
  useEffect(() => {
    if (selectedProjectId != null) {
      setModelsEnabled(true);
    }
  }, [selectedProjectId]);

  const { mutate: setSource, isPending: isSaving } = useSetSource({});

  const { mutate: triggerRefetch, isPending: isRefetching } = useTriggerRefetch(
    {
      onSuccess: () => {
        toast.success('Data refresh triggered');
      },
      onError: () => {
        toast.error('Failed to trigger data refresh');
      },
    }
  );

  const { data: hiddenLabels = [] } = useHiddenLabels();
  const { mutate: setHiddenLabels } = useSetHiddenLabels({});

  const toggleLabelVisibility = (labelName: string) => {
    const next = hiddenLabels.includes(labelName)
      ? hiddenLabels.filter(l => l !== labelName)
      : [...hiddenLabels, labelName];
    setHiddenLabels(next);
  };

  const getErrorMessage = (error: unknown, fallback: string): string => {
    if (error && typeof error === 'object' && 'response' in error) {
      const resp = (
        error as { response?: { status?: number; data?: { message?: string } } }
      ).response;
      if (resp?.data?.message) {
        return resp.data.message;
      }
      if (resp?.status) {
        return `Request failed (HTTP ${resp.status})`;
      }
    }
    if (error instanceof Error) {
      return error.message;
    }
    return fallback;
  };

  const canSave =
    form.tenantUrl.trim() !== '' &&
    form.username.trim() !== '' &&
    form.password.trim() !== '';

  const doSave = (
    projectId?: number,
    modelUuid?: string,
    modelEpoch?: number,
    onSuccess?: () => void
  ) => {
    setSource(
      {
        tenantUrl: form.tenantUrl,
        username: form.username,
        password: form.password,
        projectId,
        modelUuid,
        modelEpoch,
      },
      {
        onSuccess: () => {
          toast.success('Tenant configuration saved. Fetching data...');
          onSuccess?.();
        },
        onError: () => {
          toast.error('Failed to save tenant configuration');
        },
      }
    );
  };

  const handleSaveAndFetch = () => {
    if (selectedProjectId != null) {
      doSave(selectedProjectId, selectedModelUuid, selectedModelEpoch);
      return;
    }
    // No project selected — save credentials first, then open modal to pick project
    doSave(undefined, undefined, undefined, () => {
      setModalProjectId(undefined);
      setModalModelUuid(undefined);
      setModalModelEpoch(undefined);
      setModalModelsEnabled(false);
      setProjectsEnabled(true);
      setShowProjectModal(true);
    });
  };

  const handleModalConfirm = () => {
    if (modalProjectId == null) {
      return;
    }
    setSelectedProjectId(modalProjectId);
    setSelectedModelUuid(modalModelUuid);
    setSelectedModelEpoch(modalModelEpoch);
    setShowProjectModal(false);
    // Save again with the selected project/model
    doSave(modalProjectId, modalModelUuid, modalModelEpoch);
  };

  const handleLoadProjects = () => {
    setProjectsEnabled(true);
  };

  const hasCredentials = !!source?.tenantUrl && !!source?.tenantUsername;

  const statusBadgeClass =
    status?.lastFetchStatus === 'success'
      ? 'tenant-status-badge tenant-status-success'
      : status?.lastFetchStatus === 'failed'
        ? 'tenant-status-badge tenant-status-failed'
        : 'tenant-status-badge tenant-status-never';

  const statusLabel =
    status?.lastFetchStatus === 'success'
      ? t('settings.tenantConfig.lastFetchSuccessful')
      : status?.lastFetchStatus === 'failed'
        ? t('settings.tenantConfig.lastFetchFailed')
        : t('settings.tenantConfig.neverFetched');

  return (
    <div className="settings-sections">
      {/* Tenant credentials section */}
      <div className="setting-section">
        <h3>{t('settings.tenantConfig.credentials')}</h3>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.tenantConfig.tenantUrl')}
            </span>
          </div>
          <div className="setting-control">
            <input
              type="text"
              className="number-input"
              style={{ width: '260px' }}
              value={form.tenantUrl}
              placeholder="https://tenant.aisee.example.com"
              onChange={e =>
                setForm(prev => ({ ...prev, tenantUrl: e.target.value }))
              }
            />
          </div>
        </div>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.tenantConfig.username')}
            </span>
          </div>
          <div className="setting-control">
            <input
              type="text"
              className="number-input"
              style={{ width: '260px' }}
              value={form.username}
              placeholder="admin"
              onChange={e =>
                setForm(prev => ({ ...prev, username: e.target.value }))
              }
            />
          </div>
        </div>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.tenantConfig.password')}
            </span>
          </div>
          <div className="setting-control" style={{ gap: '8px' }}>
            <input
              type={showPassword ? 'text' : 'password'}
              className="number-input"
              style={{ width: '260px' }}
              value={form.password}
              placeholder={t('settings.tenantConfig.enterPassword')}
              onChange={e =>
                setForm(prev => ({ ...prev, password: e.target.value }))
              }
            />
            <button
              className="update-button"
              onClick={() => setShowPassword(v => !v)}
              title={
                showPassword
                  ? t('settings.tenantConfig.hidePassword')
                  : t('settings.tenantConfig.showPassword')
              }
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.tenantConfig.saveAndFetch')}
            </span>
            <span className="setting-description">
              {t('settings.tenantConfig.saveAndFetchDescription')}
            </span>
          </div>
          <div className="setting-control">
            <button
              className="update-button"
              onClick={handleSaveAndFetch}
              disabled={!canSave || isSaving}
            >
              {isSaving ? (
                <>
                  <Spinner />
                  <span>{t('settings.tenantConfig.saving')}</span>
                </>
              ) : (
                t('settings.tenantConfig.saveAndFetch')
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Project & model selection */}
      <div
        className={`setting-section${!hasCredentials ? ' tenant-section-disabled' : ''}`}
      >
        <h3>{t('settings.tenantConfig.projectAndModel')}</h3>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.tenantConfig.project')}
            </span>
            <span className="setting-description">
              {t('settings.tenantConfig.projectDescription')}
            </span>
          </div>
          <div className="setting-control" style={{ gap: '8px' }}>
            {isFetchingProjects ? (
              <Spinner />
            ) : isProjectsError ? (
              <span className="tenant-fetch-error" style={{ margin: 0 }}>
                {getErrorMessage(
                  projectsError,
                  t('settings.tenantConfig.failedLoadProjects')
                )}
              </span>
            ) : projects && projects.length > 0 ? (
              <select
                className="select-control"
                value={selectedProjectId ?? ''}
                onChange={e => {
                  const id = parseInt(e.target.value, 10);
                  setSelectedProjectId(id);
                  setSelectedModelUuid(undefined);
                  setSelectedModelEpoch(undefined);
                }}
              >
                <option value="">
                  {t('settings.tenantConfig.selectProject')}
                </option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <button
                className="update-button"
                onClick={handleLoadProjects}
                disabled={!form.tenantUrl || !form.username || !form.password}
              >
                {t('settings.tenantConfig.loadProjects')}
              </button>
            )}
          </div>
        </div>
        <div className="setting-item">
          <div className="setting-item-text">
            <span className="setting-item-title">
              {t('settings.tenantConfig.model')}
            </span>
            <span className="setting-description">
              {t('settings.tenantConfig.modelDescription')}
            </span>
          </div>
          <div className="setting-control">
            {isFetchingModels ? (
              <Spinner />
            ) : isModelsError ? (
              <span className="tenant-fetch-error" style={{ margin: 0 }}>
                {getErrorMessage(
                  modelsError,
                  t('settings.tenantConfig.failedLoadModels')
                )}
              </span>
            ) : models && models.length > 0 ? (
              <select
                className="select-control"
                value={selectedModelUuid ?? ''}
                onChange={e => {
                  const model = models.find(m => m.uuid === e.target.value);
                  if (model && model.selectedEpoch != null) {
                    setSelectedModelUuid(model.uuid);
                    setSelectedModelEpoch(model.selectedEpoch);
                  }
                }}
                disabled={selectedProjectId == null}
              >
                <option value="">
                  {t('settings.tenantConfig.selectModel')}
                </option>
                {models.map(m => (
                  <option
                    key={m.uuid}
                    value={m.uuid}
                    disabled={m.selectedEpoch == null}
                  >
                    {m.name}
                    {m.selectedEpoch != null
                      ? ` (epoch ${m.selectedEpoch})`
                      : ` ${t('settings.tenantConfig.noEpochSelected')}`}
                  </option>
                ))}
              </select>
            ) : (
              <span className="setting-description">
                {selectedProjectId == null
                  ? t('settings.tenantConfig.selectProjectFirst')
                  : t('settings.tenantConfig.noModelsFound')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Status section */}
      <div
        className={`setting-section${!hasCredentials ? ' tenant-section-disabled' : ''}`}
      >
        <h3>{t('settings.tenantConfig.fetchStatus')}</h3>
        {isLoadingStatus ? (
          <div className="settings-loading">
            <Spinner />
            <span>{t('settings.tenantConfig.loadingStatus')}</span>
          </div>
        ) : isStatusError ? (
          <div className="setting-item">
            <div className="setting-item-text">
              <span className="setting-item-title">
                {t('settings.tenantConfig.status')}
              </span>
            </div>
            <div className="setting-control">
              <span className="tenant-status-badge tenant-status-never">
                {t('settings.tenantConfig.configHubUnavailable')}
              </span>
            </div>
          </div>
        ) : (
          <>
            <div className="setting-item">
              <div className="setting-item-text">
                <span className="setting-item-title">
                  {t('settings.tenantConfig.status')}
                </span>
                {status?.lastFetchedAt && (
                  <span className="setting-description">
                    {t('settings.tenantConfig.lastFetched')}{' '}
                    {new Date(status.lastFetchedAt).toLocaleString()}
                  </span>
                )}
              </div>
              <div className="setting-control">
                <span className={statusBadgeClass}>
                  {status?.lastFetchStatus === 'success' ? (
                    <CheckCircle size={14} />
                  ) : status?.lastFetchStatus === 'failed' ? (
                    <XCircle size={14} />
                  ) : null}
                  {statusLabel}
                </span>
              </div>
            </div>
            {status?.lastFetchError && (
              <div className="tenant-fetch-error">{status.lastFetchError}</div>
            )}
            <div className="setting-item">
              <div className="setting-item-text">
                <span className="setting-item-title">
                  {t('settings.tenantConfig.redisKeys')}
                </span>
                <span className="setting-description">
                  {t('settings.tenantConfig.redisKeysDescription', {
                    uploader: status?.redisUploaderKeyPresent
                      ? t('settings.tenantConfig.present')
                      : t('settings.tenantConfig.missing'),
                    labels: status?.redisLabelsKeyPresent
                      ? t('settings.tenantConfig.present')
                      : t('settings.tenantConfig.missing'),
                  })}
                </span>
              </div>
              <div className="setting-control" style={{ gap: '8px' }}>
                <button
                  className="update-button"
                  onClick={() => setShowRedisPayload(v => !v)}
                  title={
                    showRedisPayload
                      ? t('settings.tenantConfig.hidePayload')
                      : t('settings.tenantConfig.inspectPayload')
                  }
                >
                  {showRedisPayload ? (
                    <ChevronUp size={16} />
                  ) : (
                    <ChevronDown size={16} />
                  )}
                  <span>{t('settings.tenantConfig.inspect')}</span>
                </button>
                <button
                  className="update-button"
                  onClick={() => triggerRefetch()}
                  disabled={isRefetching}
                  title={t('settings.tenantConfig.refreshNowTitle')}
                >
                  {isRefetching ? (
                    <>
                      <Spinner />
                      <span>{t('settings.tenantConfig.refreshing')}</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw size={16} />
                      <span>{t('settings.tenantConfig.refreshNow')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            {showRedisPayload && (
              <div className="redis-payload-panel">
                {isFetchingRedisPayload ? (
                  <div className="settings-loading">
                    <Spinner />
                    <span>{t('settings.tenantConfig.loading')}</span>
                  </div>
                ) : (
                  <>
                    <div className="redis-payload-section">
                      <span className="redis-payload-label">
                        {t('settings.tenantConfig.uploaderConfig')}
                      </span>
                      <pre className="redis-payload-pre">
                        {redisPayload?.uploader
                          ? JSON.stringify(redisPayload.uploader, null, 2)
                          : t('settings.tenantConfig.notSet')}
                      </pre>
                    </div>
                    <div className="redis-payload-section">
                      <span className="redis-payload-label">
                        {t('settings.tenantConfig.labels')}
                      </span>
                      {redisPayload?.labels &&
                      Object.keys(redisPayload.labels).length > 0 ? (
                        <div className="editable-labels">
                          {Object.entries(redisPayload.labels).map(
                            ([id, name]) => (
                              <div key={id} className="editable-label-row">
                                <span className="editable-label-id">{id}</span>
                                <span className="editable-label-arrow">→</span>
                                <span className="editable-label-name-text">
                                  {name}
                                </span>
                                <button
                                  className="editable-label-visibility"
                                  onClick={() => toggleLabelVisibility(name)}
                                  title={
                                    hiddenLabels.includes(name)
                                      ? t(
                                          'settings.tenantConfig.showInAnnotation'
                                        )
                                      : t(
                                          'settings.tenantConfig.hideFromAnnotation'
                                        )
                                  }
                                >
                                  {hiddenLabels.includes(name) ? (
                                    <EyeOff size={14} />
                                  ) : (
                                    <Eye size={14} />
                                  )}
                                </button>
                              </div>
                            )
                          )}
                        </div>
                      ) : (
                        <span className="redis-payload-value">
                          {t('settings.tenantConfig.notSet')}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Project selection modal */}
      {showProjectModal && (
        <div
          className="tenant-modal-overlay"
          onClick={() => setShowProjectModal(false)}
        >
          <div className="tenant-modal" onClick={e => e.stopPropagation()}>
            <div className="tenant-modal-header">
              <h3>{t('settings.tenantConfig.selectProjectModalTitle')}</h3>
              <button
                className="tenant-modal-close"
                onClick={() => setShowProjectModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="tenant-modal-body">
              <p
                className="setting-description"
                style={{ marginBottom: '12px' }}
              >
                {t('settings.tenantConfig.projectRequiredDescription')}
              </p>
              <div className="tenant-modal-field">
                <label className="setting-item-title">
                  {t('settings.tenantConfig.projectRequired')}
                </label>
                {isFetchingProjects ? (
                  <div className="settings-loading">
                    <Spinner />
                    <span>{t('settings.tenantConfig.loadingProjects')}</span>
                  </div>
                ) : isProjectsError ? (
                  <div className="tenant-fetch-error" style={{ margin: 0 }}>
                    {getErrorMessage(
                      projectsError,
                      t('settings.tenantConfig.failedLoadProjectsLong')
                    )}
                  </div>
                ) : projects && projects.length > 0 ? (
                  <select
                    className="select-control"
                    value={modalProjectId ?? ''}
                    onChange={e => {
                      const id = parseInt(e.target.value, 10);
                      setModalProjectId(isNaN(id) ? undefined : id);
                      setModalModelUuid(undefined);
                      setModalModelEpoch(undefined);
                      setModalModelsEnabled(true);
                    }}
                  >
                    <option value="">
                      {t('settings.tenantConfig.selectProject')}
                    </option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="setting-description">
                    {t('settings.tenantConfig.noProjectsFound')}
                  </span>
                )}
              </div>
              {modalProjectId != null && (
                <div className="tenant-modal-field">
                  <label className="setting-item-title">
                    {t('settings.tenantConfig.modelOptional')}
                  </label>
                  {isFetchingModels ? (
                    <div className="settings-loading">
                      <Spinner />
                      <span>{t('settings.tenantConfig.loadingModels')}</span>
                    </div>
                  ) : isModelsError ? (
                    <div className="tenant-fetch-error" style={{ margin: 0 }}>
                      {getErrorMessage(
                        modelsError,
                        t('settings.tenantConfig.failedLoadModels')
                      )}
                    </div>
                  ) : models && models.length > 0 ? (
                    <select
                      className="select-control"
                      value={modalModelUuid ?? ''}
                      onChange={e => {
                        const model = models.find(
                          m => m.uuid === e.target.value
                        );
                        if (model && model.selectedEpoch != null) {
                          setModalModelUuid(model.uuid);
                          setModalModelEpoch(model.selectedEpoch);
                        } else if (!e.target.value) {
                          setModalModelUuid(undefined);
                          setModalModelEpoch(undefined);
                        }
                      }}
                    >
                      <option value="">
                        {t('settings.tenantConfig.noModel')}
                      </option>
                      {models.map(m => (
                        <option
                          key={m.uuid}
                          value={m.uuid}
                          disabled={m.selectedEpoch == null}
                        >
                          {m.name}
                          {m.selectedEpoch != null
                            ? ` (epoch ${m.selectedEpoch})`
                            : ` ${t('settings.tenantConfig.noEpochSelected')}`}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="setting-description">
                      {t('settings.tenantConfig.noModelsFound')}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="tenant-modal-footer">
              <button
                className="update-button"
                onClick={() => setShowProjectModal(false)}
              >
                {t('common.cancel')}
              </button>
              <button
                className="update-button tenant-modal-confirm"
                onClick={handleModalConfirm}
                disabled={modalProjectId == null}
              >
                {t('settings.tenantConfig.saveAndFetch')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const tenantConfigMenuItem: SettingsMenuItem = {
  id: 'tenantConfig',
  title: 'Tenant Config',
  icon: Cloud,
  description: 'Configure tenant credentials and AI model selection',
  content: {
    sections: [],
  },
};

export default TenantConfigSettings;
