import React, { useState, useMemo } from 'react';
import {
  ClipboardList,
  Search,
  Plus,
  Copy,
  Trash2,
  Edit,
  Shield,
  AlertTriangle,
  ChevronRight,
  X,
  Info,
  CheckCircle,
  Play,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { SettingsMenuItem } from '../types';
import { Spinner } from '../../Spinner/Spinner';
import {
  useRecipes,
  useDeleteRecipe,
  useCloneRecipe,
  useCreateRecipe,
  useUpdateRecipe,
  useEvaluationProfiles,
  useActiveRecipe,
  useActivateRecipe,
} from '../../../../queries/recipe.query';
import {
  Recipe,
  CreateRecipeRequest,
  UpdateRecipeRequest,
  CloneRecipeRequest,
} from '../../../../types/recipe';
import { useFeatureFlagsStore } from '../../../../store/featureFlagsStore';
import './RecipeSettings.css';

interface RecipeSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
}

type ViewMode = 'list' | 'detail' | 'edit' | 'create' | 'clone';

export const RecipeSettings: React.FC<RecipeSettingsProps> = () => {
  const { t } = useTranslation();
  const { isFeatureEnabled } = useFeatureFlagsStore();
  const canEditCustomRecipes = isFeatureEnabled('assist.customRecipes');

  // State
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCloneModal, setShowCloneModal] = useState(false);

  // Form state
  const [formData, setFormData] = useState<Partial<CreateRecipeRequest>>({});
  const [cloneData, setCloneData] = useState<CloneRecipeRequest>({
    newId: '',
    newName: '',
    description: '',
  });

  // Queries
  const { data: recipes, isLoading: recipesLoading } = useRecipes();
  const { data: evaluationProfiles } = useEvaluationProfiles();
  const { data: activeRecipe } = useActiveRecipe();

  // Activation
  const { mutate: activateRecipe, isPending: isActivating } = useActivateRecipe(
    {
      onSuccess: () =>
        toast.success(
          t(
            'settings.recipe.activateSuccess',
            'Recipe activated for manual uploads'
          )
        ),
      onError: () =>
        toast.error(
          t('settings.recipe.activateError', 'Failed to activate recipe')
        ),
    }
  );

  // Mutations
  const { mutate: deleteRecipe, isPending: isDeleting } = useDeleteRecipe({
    onSuccess: () => {
      toast.success(t('settings.recipe.deleteSuccess', 'Recipe deleted'));
      setShowDeleteConfirm(false);
      setSelectedRecipe(null);
      setViewMode('list');
    },
    onError: () =>
      toast.error(t('settings.recipe.deleteError', 'Failed to delete recipe')),
  });

  const { mutate: cloneRecipe, isPending: isCloning } = useCloneRecipe({
    onSuccess: () => {
      toast.success(t('settings.recipe.cloneSuccess', 'Recipe cloned'));
      setShowCloneModal(false);
      setCloneData({ newId: '', newName: '', description: '' });
    },
    onError: () =>
      toast.error(t('settings.recipe.cloneError', 'Failed to clone recipe')),
  });

  const { mutate: createRecipe, isPending: isCreating } = useCreateRecipe({
    onSuccess: () => {
      toast.success(t('settings.recipe.createSuccess', 'Recipe created'));
      setViewMode('list');
      setFormData({});
    },
    onError: () =>
      toast.error(t('settings.recipe.createError', 'Failed to create recipe')),
  });

  const { mutate: updateRecipe, isPending: isUpdating } = useUpdateRecipe({
    onSuccess: () => {
      toast.success(t('settings.recipe.updateSuccess', 'Recipe updated'));
      setViewMode('list');
      setFormData({});
    },
    onError: () =>
      toast.error(t('settings.recipe.updateError', 'Failed to update recipe')),
  });

  // Filtered and sorted recipes
  const filteredRecipes = useMemo(() => {
    if (!recipes) {
      return [];
    }

    let result = [...recipes];

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        r =>
          r.name.toLowerCase().includes(query) ||
          r.id.toLowerCase().includes(query) ||
          r.description?.toLowerCase().includes(query)
      );
    }

    // Sort: factory first, then custom, then alphabetically
    result.sort((a, b) => {
      // Factory before custom
      if (a.source === 'factory' && b.source === 'custom') {
        return -1;
      }
      if (a.source === 'custom' && b.source === 'factory') {
        return 1;
      }
      // Alphabetically by name
      return a.name.localeCompare(b.name);
    });

    return result;
  }, [recipes, searchQuery]);

  // Handlers
  const handleSelectRecipe = (recipe: Recipe) => {
    setSelectedRecipe(recipe);
    setViewMode('detail');
  };

  const handleDeleteRecipe = () => {
    if (selectedRecipe) {
      deleteRecipe(selectedRecipe.id);
    }
  };

  const handleCloneRecipe = () => {
    if (selectedRecipe && cloneData.newId && cloneData.newName) {
      cloneRecipe({ id: selectedRecipe.id, dto: cloneData });
    }
  };

  const handleEditRecipe = () => {
    if (selectedRecipe) {
      setFormData({
        name: selectedRecipe.name,
        description: selectedRecipe.description,
        sequenceName: selectedRecipe.sequenceName,
        evaluationProfileId: selectedRecipe.evaluationProfileId,
      });
      setViewMode('edit');
    }
  };

  const handleCreateNew = () => {
    setFormData({
      id: '',
      name: '',
      description: '',
      sequenceName: '',
      evaluationProfileId: evaluationProfiles?.[0]?.id || '',
    });
    setViewMode('create');
  };

  const handleSaveRecipe = () => {
    if (viewMode === 'create') {
      if (
        formData.id &&
        formData.name &&
        formData.sequenceName &&
        formData.evaluationProfileId
      ) {
        createRecipe(formData as CreateRecipeRequest);
      }
    } else if (viewMode === 'edit' && selectedRecipe) {
      const updateData: UpdateRecipeRequest = {
        name: formData.name,
        description: formData.description,
        sequenceName: formData.sequenceName,
        evaluationProfileId: formData.evaluationProfileId,
      };
      updateRecipe({ id: selectedRecipe.id, dto: updateData });
    }
  };

  const handleBackToList = () => {
    setViewMode('list');
    setSelectedRecipe(null);
    setFormData({});
  };

  // Loading state
  if (recipesLoading) {
    return (
      <div className="settings-sections">
        <div className="settings-loading">
          <Spinner />
          <span>{t('settings.recipe.loading', 'Loading recipes...')}</span>
        </div>
      </div>
    );
  }

  // Render list view
  const renderListView = () => (
    <>
      <div className="recipe-info-banner">
        <Info size={18} />
        <span>
          {activeRecipe
            ? t(
                'settings.recipe.activeNote',
                'Active recipe for manual uploads: {{name}}',
                { name: activeRecipe.name }
              )
            : t(
                'settings.recipe.noActiveNote',
                'No recipe activated. Manual image uploads use default thresholds.'
              )}
        </span>
      </div>
      <div className="recipe-toolbar">
        <div className="recipe-search">
          <Search size={18} />
          <input
            type="text"
            placeholder={t(
              'settings.recipe.searchPlaceholder',
              'Search recipes...'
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
        {canEditCustomRecipes && (
          <button className="recipe-create-btn" onClick={handleCreateNew}>
            <Plus size={18} />
            <span>{t('settings.recipe.createNew', 'New Recipe')}</span>
          </button>
        )}
      </div>

      <div className="recipe-list">
        {filteredRecipes.length === 0 ? (
          <div className="recipe-empty">
            {searchQuery
              ? t(
                  'settings.recipe.noResults',
                  'No recipes found matching your search'
                )
              : t('settings.recipe.noRecipes', 'No recipes available')}
          </div>
        ) : (
          filteredRecipes.map(recipe => (
            <div
              key={recipe.id}
              className="recipe-item"
              onClick={() => handleSelectRecipe(recipe)}
            >
              <div className="recipe-item-icon">
                {recipe.source === 'factory' ? (
                  <Shield size={20} className="factory-badge" />
                ) : (
                  <AlertTriangle size={20} className="custom-badge" />
                )}
              </div>
              <div className="recipe-item-content">
                <div className="recipe-item-header">
                  <span className="recipe-item-name">{recipe.name}</span>
                  {activeRecipe?.id === recipe.id && (
                    <span className="recipe-active-badge">
                      <CheckCircle size={14} />
                      {t('settings.recipe.active', 'Active')}
                    </span>
                  )}
                </div>
                <span className="recipe-item-id">ID: {recipe.id}</span>
                {recipe.description && (
                  <span className="recipe-item-description">
                    {recipe.description}
                  </span>
                )}
                <div className="recipe-item-meta">
                  <span className={`source-badge ${recipe.source}`}>
                    {recipe.source === 'factory'
                      ? t('settings.recipe.certified', 'Certified')
                      : t('settings.recipe.custom', 'Custom')}
                  </span>
                </div>
              </div>
              <ChevronRight size={20} className="recipe-item-arrow" />
            </div>
          ))
        )}
      </div>
    </>
  );

  // Render detail view
  const renderDetailView = () => {
    if (!selectedRecipe) {
      return null;
    }

    const profile = evaluationProfiles?.find(
      p => p.id === selectedRecipe.evaluationProfileId
    );

    return (
      <>
        <div className="recipe-detail-header">
          <button className="back-btn" onClick={handleBackToList}>
            <ChevronRight size={20} style={{ transform: 'rotate(180deg)' }} />
            {t('common.back', 'Back')}
          </button>
          <div className="recipe-detail-actions">
            <button
              className={`action-btn activate ${activeRecipe?.id === selectedRecipe.id ? 'active' : ''}`}
              onClick={() => activateRecipe(selectedRecipe.id)}
              disabled={isActivating || activeRecipe?.id === selectedRecipe.id}
            >
              <Play size={18} />
              {activeRecipe?.id === selectedRecipe.id
                ? t('settings.recipe.activated', 'Activated')
                : isActivating
                  ? t('settings.recipe.activating', 'Activating...')
                  : t('settings.recipe.activate', 'Activate')}
            </button>
            {canEditCustomRecipes && (
              <button
                className="action-btn clone"
                onClick={() => {
                  setCloneData({
                    newId: `${selectedRecipe.id}-copy`,
                    newName: `${selectedRecipe.name} (Copy)`,
                    description: selectedRecipe.description || '',
                  });
                  setShowCloneModal(true);
                }}
              >
                <Copy size={18} />
                {t('settings.recipe.clone', 'Clone')}
              </button>
            )}
            {!selectedRecipe.isLocked && canEditCustomRecipes && (
              <>
                <button className="action-btn edit" onClick={handleEditRecipe}>
                  <Edit size={18} />
                  {t('settings.recipe.edit', 'Edit')}
                </button>
                <button
                  className="action-btn delete"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 size={18} />
                  {t('settings.recipe.delete', 'Delete')}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="recipe-detail-content">
          <div className="recipe-detail-title">
            <h3>{selectedRecipe.name}</h3>
            <div className="recipe-badges">
              {selectedRecipe.source === 'factory' ? (
                <span className="badge factory">
                  <Shield size={14} />
                  {t('settings.recipe.certified', 'Certified')}
                </span>
              ) : (
                <span className="badge custom">
                  <AlertTriangle size={14} />
                  {t('settings.recipe.noWarranty', 'No Warranty')}
                </span>
              )}
            </div>
          </div>

          {selectedRecipe.description && (
            <p className="recipe-description">{selectedRecipe.description}</p>
          )}

          <div className="recipe-detail-section">
            <h4>{t('settings.recipe.details', 'Recipe Details')}</h4>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">
                  {t('settings.recipe.id', 'Recipe ID')}
                </span>
                <span className="detail-value">{selectedRecipe.id}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">
                  {t('settings.recipe.sequence', 'Acquisition Sequence')}
                </span>
                <span className="detail-value">
                  {selectedRecipe.sequenceName}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">
                  {t('settings.recipe.evalProfile', 'Evaluation Profile')}
                </span>
                <span className="detail-value">
                  {selectedRecipe.evaluationProfileId}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">
                  {t('settings.recipe.createdAt', 'Created')}
                </span>
                <span className="detail-value">
                  {new Date(selectedRecipe.createdAt).toLocaleDateString(
                    'en-GB'
                  )}
                </span>
              </div>
            </div>
          </div>

          {profile && (
            <div className="recipe-detail-section">
              <h4>
                {t('settings.recipe.evaluationRules', 'Evaluation Rules')}
              </h4>
              <div className="eval-rules">
                <div className="detail-item">
                  <span className="detail-label">
                    {t('settings.recipe.defaultThreshold', 'Default Threshold')}
                  </span>
                  <span className="detail-value">
                    {(profile.labelRules.defaultThreshold * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="detail-item full-width">
                  <span className="detail-label">
                    {t('settings.recipe.nokLabels', 'NOK Labels (Defects)')}
                  </span>
                  <div className="label-chips">
                    {profile.labelRules.nokLabels.length > 0 ? (
                      profile.labelRules.nokLabels.map(label => (
                        <span key={label} className="label-chip">
                          {label}
                          {profile.labelRules.labelThresholds?.[label] && (
                            <span className="threshold">
                              {(
                                profile.labelRules.labelThresholds[label] * 100
                              ).toFixed(0)}
                              %
                            </span>
                          )}
                        </span>
                      ))
                    ) : (
                      <span className="no-labels">
                        {t(
                          'settings.recipe.noNokLabels',
                          'No NOK labels defined'
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </>
    );
  };

  // Render edit/create form
  const renderFormView = () => (
    <>
      <div className="recipe-detail-header">
        <button className="back-btn" onClick={handleBackToList}>
          <ChevronRight size={20} style={{ transform: 'rotate(180deg)' }} />
          {t('common.cancel', 'Cancel')}
        </button>
        <h3>
          {viewMode === 'create'
            ? t('settings.recipe.createTitle', 'Create New Recipe')
            : t('settings.recipe.editTitle', 'Edit Recipe')}
        </h3>
      </div>

      <div className="recipe-form">
        {viewMode === 'create' && (
          <div className="form-group">
            <label>{t('settings.recipe.id', 'Recipe ID')}</label>
            <input
              type="text"
              value={formData.id || ''}
              onChange={e =>
                setFormData({
                  ...formData,
                  id: e.target.value.replace(/[^a-zA-Z0-9-]/g, ''),
                })
              }
              placeholder="my-recipe-id"
              maxLength={64}
            />
            <span className="form-hint">
              {t('settings.recipe.idHint', 'Alphanumeric and hyphens only')}
            </span>
          </div>
        )}

        <div className="form-group">
          <label>{t('settings.recipe.name', 'Name')}</label>
          <input
            type="text"
            value={formData.name || ''}
            onChange={e => setFormData({ ...formData, name: e.target.value })}
            placeholder={t('settings.recipe.namePlaceholder', 'Recipe name')}
            maxLength={128}
          />
        </div>

        <div className="form-group">
          <label>{t('settings.recipe.description', 'Description')}</label>
          <textarea
            value={formData.description || ''}
            onChange={e =>
              setFormData({ ...formData, description: e.target.value })
            }
            placeholder={t(
              'settings.recipe.descriptionPlaceholder',
              'Optional description'
            )}
            maxLength={512}
            rows={3}
          />
        </div>

        <div className="form-group">
          <label>{t('settings.recipe.sequence', 'Acquisition Sequence')}</label>
          <input
            type="text"
            value={formData.sequenceName || ''}
            onChange={e =>
              setFormData({ ...formData, sequenceName: e.target.value })
            }
            placeholder={t(
              'settings.recipe.sequencePlaceholder',
              'Sequence name'
            )}
          />
        </div>

        <div className="form-group">
          <label>
            {t('settings.recipe.evalProfile', 'Evaluation Profile')}
          </label>
          <select
            value={formData.evaluationProfileId || ''}
            onChange={e =>
              setFormData({ ...formData, evaluationProfileId: e.target.value })
            }
          >
            <option value="">
              {t('settings.recipe.selectProfile', '-- Select Profile --')}
            </option>
            {evaluationProfiles?.map(profile => (
              <option key={profile.id} value={profile.id}>
                {profile.name}{' '}
                {profile.source === 'factory' ? '(Certified)' : '(Custom)'}
              </option>
            ))}
          </select>
        </div>

        <div className="form-actions">
          <button className="cancel-btn" onClick={handleBackToList}>
            {t('common.cancel', 'Cancel')}
          </button>
          <button
            className="save-btn"
            onClick={handleSaveRecipe}
            disabled={
              isCreating ||
              isUpdating ||
              !formData.name ||
              !formData.sequenceName ||
              !formData.evaluationProfileId ||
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
    <div className="settings-sections recipe-settings">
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
            <h4>{t('settings.recipe.confirmDelete', 'Delete Recipe')}</h4>
            <p>
              {t(
                'settings.recipe.confirmDeleteMessage',
                'Are you sure you want to delete this recipe? This action cannot be undone.'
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
                onClick={handleDeleteRecipe}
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

      {/* Clone Modal */}
      {showCloneModal && selectedRecipe && (
        <div className="modal-overlay" onClick={() => setShowCloneModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h4>{t('settings.recipe.cloneTitle', 'Clone Recipe')}</h4>
            <div className="clone-warning">
              <AlertTriangle size={18} />
              <span>
                {t(
                  'settings.recipe.cloneWarning',
                  'Custom recipes are not covered by performance warranties.'
                )}
              </span>
            </div>
            <div className="form-group">
              <label>{t('settings.recipe.newId', 'New Recipe ID')}</label>
              <input
                type="text"
                value={cloneData.newId}
                onChange={e =>
                  setCloneData({
                    ...cloneData,
                    newId: e.target.value.replace(/[^a-zA-Z0-9-]/g, ''),
                  })
                }
                maxLength={64}
              />
            </div>
            <div className="form-group">
              <label>{t('settings.recipe.newName', 'New Recipe Name')}</label>
              <input
                type="text"
                value={cloneData.newName}
                onChange={e =>
                  setCloneData({ ...cloneData, newName: e.target.value })
                }
                maxLength={128}
              />
            </div>
            <div className="modal-actions">
              <button
                className="cancel-btn"
                onClick={() => setShowCloneModal(false)}
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                className="save-btn"
                onClick={handleCloneRecipe}
                disabled={isCloning || !cloneData.newId || !cloneData.newName}
              >
                {isCloning
                  ? t('common.cloning', 'Cloning...')
                  : t('settings.recipe.clone', 'Clone')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const recipeMenuItem: SettingsMenuItem = {
  id: 'recipes',
  title: 'Recipes',
  icon: ClipboardList,
  description: 'Manage inspection recipes and evaluation profiles',
  content: {
    sections: [],
  },
};

export default RecipeSettings;
