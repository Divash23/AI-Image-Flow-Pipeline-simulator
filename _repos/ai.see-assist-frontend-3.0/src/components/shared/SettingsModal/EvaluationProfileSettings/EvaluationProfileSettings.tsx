import React, { useState, useMemo } from 'react';
import {
  SlidersHorizontal,
  Search,
  Plus,
  Trash2,
  Edit,
  Shield,
  AlertTriangle,
  ChevronRight,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { SettingsMenuItem } from '../types';
import { Spinner } from '../../Spinner/Spinner';
import {
  useEvaluationProfiles,
  useCreateEvaluationProfile,
  useUpdateEvaluationProfile,
  useDeleteEvaluationProfile,
} from '../../../../queries/recipe.query';
import {
  EvaluationProfile,
  CreateEvaluationProfileRequest,
  UpdateEvaluationProfileRequest,
} from '../../../../types/recipe';
import { useFeatureFlagsStore } from '../../../../store/featureFlagsStore';
import './EvaluationProfileSettings.css';

interface EvaluationProfileSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
}

type ViewMode = 'list' | 'detail' | 'edit' | 'create';

export const EvaluationProfileSettings: React.FC<
  EvaluationProfileSettingsProps
> = () => {
  const { t } = useTranslation();
  const { isFeatureEnabled } = useFeatureFlagsStore();
  const canEditCustomProfiles = isFeatureEnabled('assist.customRecipes');

  // State
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedProfile, setSelectedProfile] =
    useState<EvaluationProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Form state
  const [formData, setFormData] = useState<
    Partial<CreateEvaluationProfileRequest>
  >({});

  // Queries
  const { data: profiles, isLoading: profilesLoading } =
    useEvaluationProfiles();

  // Mutations
  const { mutate: deleteProfile, isPending: isDeleting } =
    useDeleteEvaluationProfile({
      onSuccess: () => {
        toast.success(
          t('settings.evalProfile.deleteSuccess', 'Profile deleted')
        );
        setShowDeleteConfirm(false);
        setSelectedProfile(null);
        setViewMode('list');
      },
      onError: () =>
        toast.error(
          t('settings.evalProfile.deleteError', 'Failed to delete profile')
        ),
    });

  const { mutate: createProfile, isPending: isCreating } =
    useCreateEvaluationProfile({
      onSuccess: () => {
        toast.success(
          t('settings.evalProfile.createSuccess', 'Profile created')
        );
        setViewMode('list');
        setFormData({});
      },
      onError: () =>
        toast.error(
          t('settings.evalProfile.createError', 'Failed to create profile')
        ),
    });

  const { mutate: updateProfile, isPending: isUpdating } =
    useUpdateEvaluationProfile({
      onSuccess: () => {
        toast.success(
          t('settings.evalProfile.updateSuccess', 'Profile updated')
        );
        setViewMode('list');
        setFormData({});
      },
      onError: () =>
        toast.error(
          t('settings.evalProfile.updateError', 'Failed to update profile')
        ),
    });

  // Filtered and sorted profiles
  const filteredProfiles = useMemo(() => {
    if (!profiles) {
      return [];
    }

    let result = [...profiles];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        p =>
          p.name.toLowerCase().includes(query) ||
          p.id.toLowerCase().includes(query) ||
          p.description?.toLowerCase().includes(query)
      );
    }

    result.sort((a, b) => {
      if (a.source === 'factory' && b.source === 'custom') {
        return -1;
      }
      if (a.source === 'custom' && b.source === 'factory') {
        return 1;
      }
      return a.name.localeCompare(b.name);
    });

    return result;
  }, [profiles, searchQuery]);

  // Handlers
  const handleSelectProfile = (profile: EvaluationProfile) => {
    setSelectedProfile(profile);
    setViewMode('detail');
  };

  const handleDeleteProfile = () => {
    if (selectedProfile) {
      deleteProfile(selectedProfile.id);
    }
  };

  const handleEditProfile = () => {
    if (selectedProfile) {
      setFormData({
        name: selectedProfile.name,
        description: selectedProfile.description,
        labelRules: {
          nokLabels: [...selectedProfile.labelRules.nokLabels],
          defaultThreshold: selectedProfile.labelRules.defaultThreshold,
          labelThresholds: selectedProfile.labelRules.labelThresholds
            ? { ...selectedProfile.labelRules.labelThresholds }
            : undefined,
        },
      });
      setViewMode('edit');
    }
  };

  const handleCreateNew = () => {
    setFormData({
      id: '',
      name: '',
      description: '',
      labelRules: {
        nokLabels: [],
        defaultThreshold: 0.7,
      },
    });
    setViewMode('create');
  };

  const handleSaveProfile = () => {
    const nokLabels =
      formData.labelRules?.nokLabels?.filter(l => l.trim().length > 0) || [];

    if (viewMode === 'create') {
      if (formData.id && formData.name && formData.labelRules) {
        createProfile({
          id: formData.id,
          name: formData.name,
          description: formData.description,
          labelRules: {
            nokLabels,
            labelThresholds: formData.labelRules.labelThresholds,
            defaultThreshold: formData.labelRules.defaultThreshold ?? 0.7,
          },
        } as CreateEvaluationProfileRequest);
      }
    } else if (viewMode === 'edit' && selectedProfile) {
      const updateData: UpdateEvaluationProfileRequest = {
        name: formData.name,
        description: formData.description,
        labelRules: {
          nokLabels,
          labelThresholds: formData.labelRules?.labelThresholds,
          defaultThreshold: formData.labelRules?.defaultThreshold,
        },
      };
      updateProfile({ id: selectedProfile.id, dto: updateData });
    }
  };

  const handleAddLabel = () => {
    setFormData({
      ...formData,
      labelRules: {
        ...formData.labelRules,
        nokLabels: [...(formData.labelRules?.nokLabels || []), ''],
        defaultThreshold: formData.labelRules?.defaultThreshold ?? 0.7,
      },
    });
  };

  const handleUpdateLabel = (index: number, newLabel: string) => {
    const nokLabels = [...(formData.labelRules?.nokLabels || [])];
    const oldLabel = nokLabels[index];
    nokLabels[index] = newLabel;

    // Update labelThresholds key if the label name changed
    const newLabelThresholds = formData.labelRules?.labelThresholds
      ? { ...formData.labelRules.labelThresholds }
      : undefined;

    if (newLabelThresholds && oldLabel && oldLabel !== newLabel) {
      if (newLabelThresholds[oldLabel] !== undefined) {
        newLabelThresholds[newLabel] = newLabelThresholds[oldLabel];
        delete newLabelThresholds[oldLabel];
      }
    }

    setFormData({
      ...formData,
      labelRules: {
        ...formData.labelRules,
        nokLabels,
        defaultThreshold: formData.labelRules?.defaultThreshold ?? 0.7,
        labelThresholds: newLabelThresholds,
      },
    });
  };

  const handleRemoveLabel = (index: number) => {
    const nokLabels = [...(formData.labelRules?.nokLabels || [])];
    const removedLabel = nokLabels[index];
    nokLabels.splice(index, 1);

    // Remove threshold for this label if it exists
    let newLabelThresholds = formData.labelRules?.labelThresholds
      ? { ...formData.labelRules.labelThresholds }
      : undefined;

    if (
      newLabelThresholds &&
      removedLabel &&
      newLabelThresholds[removedLabel] !== undefined
    ) {
      delete newLabelThresholds[removedLabel];
      if (Object.keys(newLabelThresholds).length === 0) {
        newLabelThresholds = undefined;
      }
    }

    setFormData({
      ...formData,
      labelRules: {
        ...formData.labelRules,
        nokLabels,
        defaultThreshold: formData.labelRules?.defaultThreshold ?? 0.7,
        labelThresholds: newLabelThresholds,
      },
    });
  };

  const handleUpdateLabelThreshold = (label: string, value: string) => {
    const newLabelThresholds = {
      ...formData.labelRules?.labelThresholds,
    };

    if (value === '' || value === null) {
      delete newLabelThresholds[label];
    } else {
      newLabelThresholds[label] = Number(value) / 100;
    }

    setFormData({
      ...formData,
      labelRules: {
        ...formData.labelRules,
        nokLabels: formData.labelRules?.nokLabels || [],
        defaultThreshold: formData.labelRules?.defaultThreshold ?? 0.7,
        labelThresholds:
          Object.keys(newLabelThresholds).length > 0
            ? newLabelThresholds
            : undefined,
      },
    });
  };

  const handleBackToList = () => {
    setViewMode('list');
    setSelectedProfile(null);
    setFormData({});
  };

  // Loading state
  if (profilesLoading) {
    return (
      <div className="settings-sections">
        <div className="settings-loading">
          <Spinner />
          <span>
            {t('settings.evalProfile.loading', 'Loading profiles...')}
          </span>
        </div>
      </div>
    );
  }

  // Render list view
  const renderListView = () => (
    <>
      <div className="profile-toolbar">
        <div className="profile-search">
          <Search size={18} />
          <input
            type="text"
            placeholder={t(
              'settings.evalProfile.searchPlaceholder',
              'Search profiles...'
            )}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button className="clear-search" onClick={() => setSearchQuery('')}>
              <X size={16} />
            </button>
          )}
        </div>
        {canEditCustomProfiles && (
          <button className="profile-create-btn" onClick={handleCreateNew}>
            <Plus size={18} />
            <span>{t('settings.evalProfile.createNew', 'New Profile')}</span>
          </button>
        )}
      </div>

      <div className="profile-list">
        {filteredProfiles.length === 0 ? (
          <div className="profile-empty">
            {searchQuery
              ? t(
                  'settings.evalProfile.noResults',
                  'No profiles found matching your search'
                )
              : t('settings.evalProfile.noProfiles', 'No profiles available')}
          </div>
        ) : (
          filteredProfiles.map(profile => (
            <div
              key={profile.id}
              className="profile-item"
              onClick={() => handleSelectProfile(profile)}
            >
              <div className="profile-item-icon">
                {profile.source === 'factory' ? (
                  <Shield size={20} className="factory-badge" />
                ) : (
                  <AlertTriangle size={20} className="custom-badge" />
                )}
              </div>
              <div className="profile-item-content">
                <div className="profile-item-header">
                  <span className="profile-item-name">{profile.name}</span>
                </div>
                <span className="profile-item-id">ID: {profile.id}</span>
                {profile.description && (
                  <span className="profile-item-description">
                    {profile.description}
                  </span>
                )}
                <div className="profile-item-meta">
                  <span className={`source-badge ${profile.source}`}>
                    {profile.source === 'factory'
                      ? t('settings.evalProfile.certified', 'Certified')
                      : t('settings.evalProfile.custom', 'Custom')}
                  </span>
                  <span className="threshold-badge">
                    {(profile.labelRules.defaultThreshold * 100).toFixed(0)}%
                  </span>
                  <span className="labels-badge">
                    {profile.labelRules.nokLabels.length}{' '}
                    {t('settings.evalProfile.nokLabelsCount', 'NOK labels')}
                  </span>
                </div>
              </div>
              <ChevronRight size={20} className="profile-item-arrow" />
            </div>
          ))
        )}
      </div>
    </>
  );

  // Render detail view
  const renderDetailView = () => {
    if (!selectedProfile) {
      return null;
    }

    return (
      <>
        <div className="profile-detail-header">
          <button className="back-btn" onClick={handleBackToList}>
            <ChevronRight size={20} style={{ transform: 'rotate(180deg)' }} />
            {t('common.back', 'Back')}
          </button>
          <div className="profile-detail-actions">
            {!selectedProfile.isLocked && canEditCustomProfiles && (
              <>
                <button className="action-btn edit" onClick={handleEditProfile}>
                  <Edit size={18} />
                  {t('settings.evalProfile.edit', 'Edit')}
                </button>
                <button
                  className="action-btn delete"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 size={18} />
                  {t('settings.evalProfile.delete', 'Delete')}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="profile-detail-content">
          <div className="profile-detail-title">
            <h3>{selectedProfile.name}</h3>
            <div className="profile-badges">
              {selectedProfile.source === 'factory' ? (
                <span className="badge factory">
                  <Shield size={14} />
                  {t('settings.evalProfile.certified', 'Certified')}
                </span>
              ) : (
                <span className="badge custom">
                  <AlertTriangle size={14} />
                  {t('settings.evalProfile.noWarranty', 'No Warranty')}
                </span>
              )}
            </div>
          </div>

          {selectedProfile.description && (
            <p className="profile-description">{selectedProfile.description}</p>
          )}

          <div className="profile-detail-section">
            <h4>{t('settings.evalProfile.details', 'Profile Details')}</h4>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">
                  {t('settings.evalProfile.id', 'Profile ID')}
                </span>
                <span className="detail-value">{selectedProfile.id}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">
                  {t(
                    'settings.evalProfile.defaultThreshold',
                    'Default Threshold'
                  )}
                </span>
                <span className="detail-value">
                  {(selectedProfile.labelRules.defaultThreshold * 100).toFixed(
                    0
                  )}
                  %
                </span>
              </div>
            </div>
          </div>

          <div className="profile-detail-section">
            <h4>
              {t('settings.evalProfile.nokLabels', 'NOK Labels (Defects)')}
            </h4>
            <div className="label-chips">
              {selectedProfile.labelRules.nokLabels.length > 0 ? (
                selectedProfile.labelRules.nokLabels.map(label => (
                  <span key={label} className="label-chip">
                    {label}
                    {selectedProfile.labelRules.labelThresholds?.[label] && (
                      <span className="threshold">
                        {(
                          selectedProfile.labelRules.labelThresholds[label] *
                          100
                        ).toFixed(0)}
                        %
                      </span>
                    )}
                  </span>
                ))
              ) : (
                <span className="no-labels">
                  {t(
                    'settings.evalProfile.noNokLabels',
                    'No NOK labels defined'
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      </>
    );
  };

  // Render edit/create form
  const renderFormView = () => (
    <>
      <div className="profile-detail-header">
        <button className="back-btn" onClick={handleBackToList}>
          <ChevronRight size={20} style={{ transform: 'rotate(180deg)' }} />
          {t('common.cancel', 'Cancel')}
        </button>
        <h3>
          {viewMode === 'create'
            ? t('settings.evalProfile.createTitle', 'Create New Profile')
            : t('settings.evalProfile.editTitle', 'Edit Profile')}
        </h3>
      </div>

      <div className="profile-form">
        {viewMode === 'create' && (
          <div className="form-group">
            <label>{t('settings.evalProfile.id', 'Profile ID')}</label>
            <input
              type="text"
              value={formData.id || ''}
              onChange={e =>
                setFormData({
                  ...formData,
                  id: e.target.value.replace(/[^a-zA-Z0-9-]/g, ''),
                })
              }
              placeholder="my-profile-id"
              maxLength={64}
            />
            <span className="form-hint">
              {t(
                'settings.evalProfile.idHint',
                'Alphanumeric and hyphens only'
              )}
            </span>
          </div>
        )}

        <div className="form-group">
          <label>{t('settings.evalProfile.name', 'Name')}</label>
          <input
            type="text"
            value={formData.name || ''}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
            placeholder={t(
              'settings.evalProfile.namePlaceholder',
              'Profile name'
            )}
            maxLength={128}
          />
        </div>

        <div className="form-group">
          <label>{t('settings.evalProfile.description', 'Description')}</label>
          <textarea
            value={formData.description || ''}
            onChange={e =>
              setFormData({ ...formData, description: e.target.value })
            }
            placeholder={t(
              'settings.evalProfile.descriptionPlaceholder',
              'Optional description'
            )}
            maxLength={512}
            rows={3}
          />
        </div>

        <div className="form-group">
          <label>
            {t('settings.evalProfile.defaultThreshold', 'Default Threshold')} (
            %)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={
              formData.labelRules?.defaultThreshold !== undefined
                ? Math.round(formData.labelRules.defaultThreshold * 100)
                : 70
            }
            onChange={e =>
              setFormData({
                ...formData,
                labelRules: {
                  ...formData.labelRules,
                  nokLabels: formData.labelRules?.nokLabels || [],
                  defaultThreshold: Number(e.target.value) / 100,
                },
              })
            }
          />
          <span className="form-hint">
            {t(
              'settings.evalProfile.thresholdHint',
              'Minimum confidence (0-100%) for a label to be considered'
            )}
          </span>
        </div>

        {/* NOK Labels Section */}
        <div className="form-group nok-labels-section">
          <div className="nok-labels-header">
            <label>
              {t('settings.evalProfile.nokLabels', 'NOK Labels (Defects)')}
            </label>
            <button
              type="button"
              className="add-label-btn"
              onClick={handleAddLabel}
            >
              <Plus size={16} />
              {t('settings.evalProfile.addLabel', 'Add Label')}
            </button>
          </div>
          <span className="form-hint">
            {t(
              'settings.evalProfile.nokLabelsHintNew',
              'Define AI labels that indicate defects. Optionally set custom thresholds per label.'
            )}
          </span>

          {(formData.labelRules?.nokLabels?.length ?? 0) === 0 ? (
            <div className="nok-labels-empty">
              {t(
                'settings.evalProfile.noLabelsYet',
                'No labels added yet. Click "Add Label" to add your first defect label.'
              )}
            </div>
          ) : (
            <div className="nok-labels-list">
              {formData.labelRules?.nokLabels?.map((label, index) => {
                const currentThreshold = label
                  ? formData.labelRules?.labelThresholds?.[label]
                  : undefined;
                return (
                  <div key={index} className="nok-label-item">
                    <div className="nok-label-name-input">
                      <input
                        type="text"
                        value={label}
                        onChange={e => handleUpdateLabel(index, e.target.value)}
                        placeholder={t(
                          'settings.evalProfile.labelNamePlaceholder',
                          'Label name (e.g., scratch)'
                        )}
                      />
                    </div>
                    <div className="nok-label-threshold-input">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        placeholder={t(
                          'settings.evalProfile.defaultPlaceholder',
                          'Default'
                        )}
                        value={
                          currentThreshold !== undefined
                            ? Math.round(currentThreshold * 100)
                            : ''
                        }
                        onChange={e =>
                          handleUpdateLabelThreshold(label, e.target.value)
                        }
                        disabled={!label.trim()}
                      />
                      <span className="threshold-unit">%</span>
                    </div>
                    <button
                      type="button"
                      className="remove-label-btn"
                      onClick={() => handleRemoveLabel(index)}
                      title={t(
                        'settings.evalProfile.removeLabel',
                        'Remove label'
                      )}
                    >
                      <X size={18} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="form-actions">
          <button className="cancel-btn" onClick={handleBackToList}>
            {t('common.cancel', 'Cancel')}
          </button>
          <button
            className="save-btn"
            onClick={handleSaveProfile}
            disabled={
              isCreating ||
              isUpdating ||
              !formData.name ||
              (viewMode === 'create' && !formData.id)
            }
          >
            {isCreating || isUpdating
              ? t('common.saving', 'Saving...')
              : t('common.save', 'Save')}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="settings-sections profile-settings">
      {viewMode === 'list' && renderListView()}
      {viewMode === 'detail' && renderDetailView()}
      {(viewMode === 'edit' || viewMode === 'create') && renderFormView()}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div
          className="modal-overlay"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h4>{t('settings.evalProfile.confirmDelete', 'Delete Profile')}</h4>
            <p>
              {t(
                'settings.evalProfile.confirmDeleteMessage',
                'Are you sure you want to delete this profile? This action cannot be undone.'
              )}
            </p>
            <div className="modal-actions">
              <button
                className="cancel-btn"
                onClick={() => setShowDeleteConfirm(false)}
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                className="delete-btn"
                onClick={handleDeleteProfile}
                disabled={isDeleting}
              >
                {isDeleting
                  ? t('common.deleting', 'Deleting...')
                  : t('common.delete', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const evaluationProfileMenuItem: SettingsMenuItem = {
  id: 'evaluationProfiles',
  title: 'Evaluation Profiles',
  icon: SlidersHorizontal,
  description: 'Manage AI evaluation rules and thresholds',
  content: {
    sections: [],
  },
};

export default EvaluationProfileSettings;
