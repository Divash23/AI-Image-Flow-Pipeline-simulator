import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Edit2,
  Copy,
  Save,
  Gauge,
} from 'lucide-react';
import { SettingsMenuItem } from '../types';
import { useTranslation } from 'react-i18next';
import './RuleEngineSettings.css';
import {
  useRuleEngineSettings,
  addNewPresetMutation,
  deletePresetMutation,
  addNewRuleMutation,
  updateRuleConditionMutation,
  addNewRuleConditionMutation,
  updateRuleMutation,
  deleteRuleMutation,
  RulePreset,
  Rule,
  Condition,
  deleteRuleConditionMutation,
} from '../../../../queries/ruleEngineSettings.query';
import { Spinner } from '../../Spinner/Spinner';
import { produce } from 'immer';

interface RuleEngineSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
}

// Sample data for the mockup
const sampleSegmentationClasses = [
  'scratch',
  'dent',
  'object',
  'chip',
  'crack',
  'debris',
];
const sampleFeatures = [
  'width',
  'height',
  'area',
  'perimeter',
  'span',
  'count',
];

interface PresetDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (presetName: string) => void;
  initialName?: string;
}

const PresetDialog: React.FC<PresetDialogProps> = ({
  isOpen,
  onClose,
  onSave,
  initialName = '',
}) => {
  const { t } = useTranslation();
  const [presetName, setPresetName] = useState(initialName);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog" onClick={e => e.stopPropagation()}>
        <h4>{t('settings.modal.ruleEngine.presets.dialogTitle')}</h4>
        <div className="dialog-content">
          <label htmlFor="preset-name">
            {t('settings.modal.ruleEngine.presets.presetName')}
          </label>
          <input
            id="preset-name"
            type="text"
            value={presetName}
            onChange={e => setPresetName(e.target.value)}
            placeholder={t(
              'settings.modal.ruleEngine.presets.presetNamePlaceholder'
            )}
            autoFocus
          />
        </div>
        <div className="dialog-buttons">
          <button className="cancel-button" onClick={onClose}>
            {t('common.buttons.cancel')}
          </button>
          <button
            className="save-button"
            onClick={() => onSave(presetName)}
            disabled={!presetName.trim()}
          >
            {t('settings.modal.ruleEngine.presets.savePreset')}
          </button>
        </div>
      </div>
    </div>
  );
};

export const RuleEngineSettings: React.FC<RuleEngineSettingsProps> = ({
  onSettingChange: _onSettingChange,
  isPresetMode: _isPresetMode,
}) => {
  const { t } = useTranslation();
  const [presets, setPresets] = useState<RulePreset[]>([
    {
      id: 'preset-1',
      name: 'Default Quality Check',
      rules: [
        {
          id: 'rule-1',
          name: 'Scratch Length Check',
          active: true,
          conditions: [
            {
              id: 'condition-1',
              segmentationClass: 'scratch',
              feature: 'span',
              comparisonType: 'absolute',
              operator: '>',
              value: 50,
            },
          ],
          operator: 'AND',
        },
        {
          id: 'rule-2',
          name: 'Dent Size Analysis',
          active: true,
          conditions: [
            {
              id: 'condition-2',
              segmentationClass: 'dent',
              feature: 'area',
              comparisonType: 'relative',
              operator: '>=',
              value: 0.01,
              relativeSegmentationClass: 'object',
              relativeFeature: 'area',
              multiplier: 1,
            },
          ],
          operator: 'AND',
        },
      ],
    },
  ]);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    presets[0]?.id || ''
  );
  const [expandedRuleIds, setExpandedRuleIds] = useState<string[]>(['rule-1']);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editingConditionId, setEditingConditionId] = useState<string | null>(
    null
  );
  const [conditionData, setConditionData] = useState<Condition | null>(null);
  const [presetDialogOpen, setPresetDialogOpen] = useState(false);
  const addNewPresetData = addNewPresetMutation();
  const deletePresetData = deletePresetMutation();
  const { data: ruleEngineSettings, isLoading } = useRuleEngineSettings();
  const addNewRuleData = addNewRuleMutation(selectedPresetId);
  const deleteRuleData = deleteRuleMutation(selectedPresetId);
  const updateRuleData = updateRuleMutation(selectedPresetId);
  const addNewRuleConditionData = addNewRuleConditionMutation(selectedPresetId);
  const deleteRuleConditionData = deleteRuleConditionMutation(selectedPresetId);
  const updateRuleConditionData = updateRuleConditionMutation(selectedPresetId);

  useEffect(() => {
    if (ruleEngineSettings) {
      setPresets(ruleEngineSettings);
    }
  }, [ruleEngineSettings]);

  const selectedPreset = presets.find(preset => preset.id === selectedPresetId);

  // Function to toggle rule expansion
  const toggleRuleExpansion = (ruleId: string) => {
    if (expandedRuleIds.includes(ruleId)) {
      setExpandedRuleIds(expandedRuleIds.filter(id => id !== ruleId));
    } else {
      setExpandedRuleIds([...expandedRuleIds, ruleId]);
    }
  };

  // Function to toggle rule activation
  const toggleRuleActivation = (ruleId: string) => {
    const preset = presets.find(p => p.id === selectedPresetId);
    if (!preset) {
      return;
    }

    const rule = preset.rules.find(r => r.id === ruleId);
    if (!rule) {
      return;
    }

    // Make API call
    updateRuleData.mutate({
      ruleId,
      rule: { ...rule, active: !rule.active },
    });

    // Update local state
    setPresets(
      produce(draft => {
        const preset = draft.find(p => p.id === selectedPresetId);
        if (!preset) {
          return;
        }

        const rule = preset.rules.find(r => r.id === ruleId);
        if (!rule) {
          return;
        }

        rule.active = !rule.active;
      })
    );
  };

  // Function to delete a preset
  const deletePreset = (presetId: string) => {
    deletePresetData.mutate(presetId, {
      onSuccess: data => {
        setPresets(data);
        if (selectedPresetId === presetId && presets.length > 1) {
          setSelectedPresetId(presets.find(p => p.id !== presetId)?.id || '');
        }
      },
    });
  };

  // Function to add a new rule to the selected preset
  const addRule = () => {
    const preset = presets.find(preset => preset.id === selectedPresetId);
    if (!preset) {
      return;
    }
    const newRule: Rule = {
      id: `rule-${Date.now()}`,
      name: `New Rule ${preset.rules.length + 1}`,
      active: true,
      conditions: [],
      operator: 'AND',
    };
    addNewRuleData.mutate(newRule, {
      onSuccess: rule => {
        setPresets(prevPresets =>
          prevPresets.map(preset => {
            if (preset.id === selectedPresetId) {
              return {
                ...preset,
                rules: [...preset.rules, rule],
              };
            }
            return preset;
          })
        );
      },
    });
  };

  // Function to delete a rule
  const deleteRule = (ruleId: string) => {
    deleteRuleData.mutate(ruleId, {
      onSuccess: () => {
        setPresets(prevPresets =>
          prevPresets.map(preset => {
            if (preset.id === selectedPresetId) {
              return {
                ...preset,
                rules: preset.rules.filter(rule => rule.id !== ruleId),
              };
            }
            return preset;
          })
        );
        setExpandedRuleIds(expandedRuleIds.filter(id => id !== ruleId));
      },
    });
  };

  // Function to update a rule name
  const updateRuleName = (ruleId: string, name: string) => {
    // Find current state first
    const preset = presets.find(p => p.id === selectedPresetId);
    if (!preset) {
      return;
    }

    const rule = preset.rules.find(r => r.id === ruleId);
    if (!rule) {
      return;
    }

    // Make API call with the updated name
    updateRuleData.mutate({
      ruleId,
      rule: { ...rule, name },
    });

    // Update local state
    setPresets(
      produce(draft => {
        const preset = draft.find(p => p.id === selectedPresetId);
        if (!preset) {
          return;
        }

        const rule = preset.rules.find(r => r.id === ruleId);
        if (!rule) {
          return;
        }

        rule.name = name;
      })
    );
  };

  // Function to toggle rule operator (AND/OR)
  const toggleRuleOperator = (ruleId: string) => {
    const preset = presets.find(p => p.id === selectedPresetId);
    if (!preset) {
      return;
    }

    const rule = preset.rules.find(r => r.id === ruleId);
    if (!rule) {
      return;
    }

    const newOperator = rule.operator === 'AND' ? 'OR' : 'AND';

    // Make API call
    updateRuleData.mutate({
      ruleId,
      rule: { ...rule, operator: newOperator },
    });

    // Update local state
    setPresets(
      produce(draft => {
        const preset = draft.find(p => p.id === selectedPresetId);
        if (!preset) {
          return;
        }

        const rule = preset.rules.find(r => r.id === ruleId);
        if (!rule) {
          return;
        }

        rule.operator = newOperator;
      })
    );
  };

  // Function to add a condition to a rule
  const addCondition = (ruleId: string) => {
    const newCondition: Condition = {
      id: `condition-${Date.now()}`,
      segmentationClass: sampleSegmentationClasses[0],
      feature: sampleFeatures[0],
      comparisonType: 'absolute',
      operator: '>',
      value: 0,
    };

    // Make API call
    addNewRuleConditionData.mutate(
      { ruleId, condition: newCondition },
      {
        onSuccess: condition => {
          // Update local state on success
          setPresets(
            produce(draft => {
              const preset = draft.find(p => p.id === selectedPresetId);
              if (!preset) {
                return;
              }

              const rule = preset.rules.find(r => r.id === ruleId);
              if (!rule) {
                return;
              }

              rule.conditions.push(condition);
            })
          );
        },
      }
    );
  };

  // Function to delete a condition
  const deleteCondition = (ruleId: string, conditionId: string) => {
    // Find current state and make API call first
    deleteRuleConditionData.mutate({ ruleId, conditionId });

    // Update local state
    setPresets(
      produce(draft => {
        const preset = draft.find(p => p.id === selectedPresetId);
        if (!preset) {
          return;
        }

        const rule = preset.rules.find(r => r.id === ruleId);
        if (!rule) {
          return;
        }

        rule.conditions = rule.conditions.filter(
          condition => condition.id !== conditionId
        );
      })
    );
  };

  // Function to update a condition
  const updateCondition = (
    ruleId: string,
    conditionId: string,
    updates: Partial<Condition>
  ) => {
    setPresets(
      produce(draft => {
        const preset = draft.find(p => p.id === selectedPresetId);
        if (!preset) {
          return;
        }

        const rule = preset.rules.find(r => r.id === ruleId);
        if (!rule) {
          return;
        }

        const condition = rule.conditions.find(c => c.id === conditionId);
        if (!condition) {
          return;
        }

        // Update the condition
        Object.assign(condition, updates);

        // API call - can be moved outside the state update
        updateRuleConditionData.mutate({
          ruleId,
          conditionId,
          condition: { ...condition, ...updates },
        });
      })
    );
  };

  // Function to duplicate a rule
  const duplicateRule = (ruleId: string) => {
    const preset = presets.find(preset => preset.id === selectedPresetId);
    if (!preset) {
      return;
    }

    const ruleToDuplicate = preset.rules.find(rule => rule.id === ruleId);
    if (!ruleToDuplicate) {
      return;
    }

    const newRule: Rule = {
      ...JSON.parse(JSON.stringify(ruleToDuplicate)),
      id: `rule-${Date.now()}`,
      name: `${ruleToDuplicate.name} (Copy)`,
    };

    addNewRuleData.mutate(newRule, {
      onSuccess: duplicatedRule => {
        // Update local state on success
        setPresets(
          produce(draft => {
            const preset = draft.find(p => p.id === selectedPresetId);
            if (!preset) {
              return;
            }

            // Add the duplicated rule to the preset
            preset.rules.push(duplicatedRule);
          })
        );
      },
    });
  };

  // Render condition form
  const renderConditionForm = (rule: Rule, condition: Condition) => {
    const isEditing = editingConditionId === condition.id;

    return (
      <div
        className={`rule-condition ${isEditing ? 'editing' : ''}`}
        key={condition.id}
      >
        <div className="condition-header">
          <div className="condition-summary">
            {condition.comparisonType === 'absolute' ? (
              <span>
                <strong>{condition.segmentationClass}</strong>.
                {condition.feature}{' '}
                <span className="operator">{condition.operator}</span>{' '}
                {condition.value}
                {condition.feature === 'count' ? '' : 'px'}
              </span>
            ) : (
              <span>
                <strong>{condition.segmentationClass}</strong>.
                {condition.feature}{' '}
                <span className="operator">{condition.operator}</span>{' '}
                {condition.multiplier || 1} ×{' '}
                <strong>{condition.relativeSegmentationClass}</strong>.
                {condition.relativeFeature}
              </span>
            )}
          </div>
          <div className="condition-actions">
            <button
              className="icon-button"
              onClick={() => {
                setEditingConditionId(isEditing ? null : condition.id);
                if (isEditing && conditionData) {
                  updateCondition(rule.id, condition.id, conditionData);
                } else {
                  setConditionData(condition);
                }
              }}
              title={isEditing ? 'Save' : 'Edit'}
            >
              {isEditing ? <Save size={16} /> : <Edit2 size={16} />}
            </button>
            <button
              className="icon-button delete"
              onClick={() => deleteCondition(rule.id, condition.id)}
              title={t('settings.modal.ruleEngine.rules.deleteCondition')}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {isEditing && conditionData && (
          <div className="condition-form">
            <div className="comparison-type-selector">
              <div className="form-group comparison-type">
                <label>
                  {t('settings.modal.ruleEngine.rules.comparisonType')}
                </label>
                <select
                  value={conditionData.comparisonType}
                  onChange={e =>
                    setConditionData({
                      ...conditionData,
                      comparisonType: e.target.value as 'absolute' | 'relative',
                    })
                  }
                >
                  <option value="absolute">
                    {t('settings.modal.ruleEngine.rules.directValue')}
                  </option>
                  <option value="relative">
                    {t('settings.modal.ruleEngine.rules.compareFeature')}
                  </option>
                </select>
              </div>
            </div>

            <div className="condition-criteria">
              <div className="condition-segment">
                <div className="form-group segment-class">
                  <label>
                    {t('settings.modal.ruleEngine.rules.segmentationClass')}
                  </label>
                  <select
                    value={conditionData.segmentationClass}
                    onChange={e =>
                      setConditionData({
                        ...conditionData,
                        segmentationClass: e.target.value,
                      })
                    }
                  >
                    {sampleSegmentationClasses.map(className => (
                      <option key={className} value={className}>
                        {className}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group feature">
                  <label>{t('settings.modal.ruleEngine.rules.feature')}</label>
                  <select
                    value={conditionData.feature}
                    onChange={e =>
                      setConditionData({
                        ...conditionData,
                        feature: e.target.value,
                      })
                    }
                  >
                    {sampleFeatures.map(feature => (
                      <option key={feature} value={feature}>
                        {feature}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group operator">
                  <label>{t('settings.modal.ruleEngine.rules.operator')}</label>
                  <select
                    value={conditionData.operator}
                    onChange={e =>
                      setConditionData({
                        ...conditionData,
                        operator: e.target.value as
                          | '>'
                          | '<'
                          | '>='
                          | '<='
                          | '=='
                          | '!=',
                      })
                    }
                  >
                    <option value=">">&#62;</option>
                    <option value="<">&#60;</option>
                    <option value=">=">&#8805;</option>
                    <option value="<=">&#8804;</option>
                    <option value="==">=</option>
                    <option value="!=">&#8800;</option>
                  </select>
                </div>

                {conditionData.comparisonType === 'absolute' ? (
                  <div className="form-group value">
                    <label>
                      {conditionData.feature === 'count'
                        ? t('settings.modal.ruleEngine.rules.countValue')
                        : t('settings.modal.ruleEngine.rules.value')}
                    </label>
                    <input
                      type="number"
                      value={conditionData.value}
                      onChange={e =>
                        setConditionData({
                          ...conditionData,
                          value: parseFloat(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                ) : (
                  <>
                    <div className="form-group multiplier">
                      <label>
                        {t('settings.modal.ruleEngine.rules.multiplier')}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={conditionData.multiplier || 1}
                        onChange={e =>
                          setConditionData({
                            ...conditionData,
                            multiplier: parseFloat(e.target.value) || 1,
                          })
                        }
                      />
                    </div>

                    <div className="condition-segment reference">
                      <div className="form-group reference-class">
                        <label>
                          {t('settings.modal.ruleEngine.rules.referenceClass')}
                        </label>
                        <select
                          value={conditionData.relativeSegmentationClass || ''}
                          onChange={e =>
                            setConditionData({
                              ...conditionData,
                              relativeSegmentationClass: e.target.value,
                            })
                          }
                        >
                          {sampleSegmentationClasses.map(className => (
                            <option key={className} value={className}>
                              {className}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group reference-feature">
                        <label>
                          {t(
                            'settings.modal.ruleEngine.rules.referenceFeature'
                          )}
                        </label>
                        <select
                          value={conditionData.relativeFeature || ''}
                          onChange={e =>
                            setConditionData({
                              ...conditionData,
                              relativeFeature: e.target.value,
                            })
                          }
                        >
                          {sampleFeatures.map(feature => (
                            <option key={feature} value={feature}>
                              {feature}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="condition-form-buttons">
              <button
                className="cancel-button"
                onClick={() => {
                  setEditingConditionId(null);
                  setConditionData(null);
                }}
              >
                {t('common.buttons.cancel')}
              </button>
              <button
                className="save-button"
                onClick={() => {
                  setEditingConditionId(null);
                  setConditionData(null);
                  updateCondition(rule.id, condition.id, conditionData);
                }}
              >
                {t('common.buttons.applyChanges')}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Render rule card
  const renderRule = (rule: Rule) => {
    const isExpanded = expandedRuleIds.includes(rule.id);
    const isEditing = editingRuleId === rule.id;

    return (
      <div
        className={`rule-card ${isExpanded ? 'expanded' : ''} ${rule.active ? 'active' : 'inactive'}`}
        key={rule.id}
      >
        <div
          className="rule-header"
          onClick={() => toggleRuleExpansion(rule.id)}
        >
          <div className="rule-status">
            <label
              className="switch"
              onClick={e => e.stopPropagation()}
              title={
                rule.active
                  ? t('settings.modal.ruleEngine.rules.deactivateRule')
                  : t('settings.modal.ruleEngine.rules.activateRule')
              }
            >
              <input
                type="checkbox"
                checked={rule.active}
                onChange={() => toggleRuleActivation(rule.id)}
              />
              <span className="slider"></span>
            </label>
          </div>

          <div className="rule-title">
            {isEditing ? (
              <input
                type="text"
                value={rule.name}
                onChange={e => updateRuleName(rule.id, e.target.value)}
                onClick={e => e.stopPropagation()}
                autoFocus
              />
            ) : (
              <h4>{rule.name}</h4>
            )}
            <span className="rule-summary">
              {rule.conditions.length}{' '}
              {t('settings.modal.ruleEngine.rules.condition')}{' '}
              {rule.conditions.length !== 1
                ? t('settings.modal.ruleEngine.rules.conditions')
                : ''}
            </span>
          </div>

          <div className="rule-actions">
            <button
              className="icon-button"
              onClick={e => {
                e.stopPropagation();
                setEditingRuleId(isEditing ? null : rule.id);
              }}
              title={
                isEditing
                  ? t('common.buttons.save')
                  : t('settings.modal.ruleEngine.rules.editName')
              }
            >
              {isEditing ? <Save size={16} /> : <Edit2 size={16} />}
            </button>

            <button
              className="icon-button"
              onClick={e => {
                e.stopPropagation();
                duplicateRule(rule.id);
              }}
              title={t('settings.modal.ruleEngine.rules.duplicateRule')}
            >
              <Copy size={16} />
            </button>

            <button
              className="icon-button visibility"
              onClick={e => {
                e.stopPropagation();
                toggleRuleExpansion(rule.id);
              }}
              title={
                isExpanded
                  ? t('settings.modal.ruleEngine.rules.collapse')
                  : t('settings.modal.ruleEngine.rules.expand')
              }
            >
              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            <button
              className="icon-button delete"
              onClick={e => {
                e.stopPropagation();
                deleteRule(rule.id);
              }}
              title={t('settings.modal.ruleEngine.rules.deleteRule')}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="rule-content">
            <div className="rule-logic-selector">
              <span className="logic-label">
                {t('settings.modal.ruleEngine.rules.ruleLogic')}:
              </span>
              <div className="logic-options">
                <button
                  className={`logic-option ${rule.operator === 'AND' ? 'selected' : ''}`}
                  onClick={() => toggleRuleOperator(rule.id)}
                >
                  {t('settings.modal.ruleEngine.rules.and')}
                </button>
                <button
                  className={`logic-option ${rule.operator === 'OR' ? 'selected' : ''}`}
                  onClick={() => toggleRuleOperator(rule.id)}
                >
                  {t('settings.modal.ruleEngine.rules.or')}
                </button>
              </div>
            </div>

            <div className="rule-conditions">
              {rule.conditions.map(condition =>
                renderConditionForm(rule, condition)
              )}
            </div>

            <button
              className="add-condition"
              onClick={() => addCondition(rule.id)}
            >
              <Plus size={18} />{' '}
              {t('settings.modal.ruleEngine.rules.addCondition')}
            </button>
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="network-settings loading">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="rule-engine-settings">
      <div className="rule-engine-header">
        <p className="rule-engine-description">
          {t('settings.modal.ruleEngine.description')}
        </p>
      </div>

      <div className="preset-manager">
        <div className="preset-selector">
          <label>{t('settings.modal.ruleEngine.presets.title')}:</label>
          <div className="preset-dropdown-container">
            <select
              value={selectedPresetId}
              onChange={e => setSelectedPresetId(e.target.value)}
              disabled={presets.length === 0}
            >
              {presets.map(preset => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
            {selectedPreset && (
              <button
                className="icon-button delete preset-delete"
                onClick={() => deletePreset(selectedPresetId)}
                title={t('settings.modal.ruleEngine.presets.deletePreset')}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>

        <button
          className="add-preset"
          onClick={() => setPresetDialogOpen(true)}
        >
          <Plus size={16} /> {t('settings.modal.ruleEngine.presets.addPreset')}
        </button>
      </div>

      {presetDialogOpen && (
        <PresetDialog
          isOpen={presetDialogOpen}
          onClose={() => setPresetDialogOpen(false)}
          onSave={name => {
            addNewPresetData.mutate(name, {
              onSuccess: data => {
                if (data) {
                  setPresets([...presets, data]);
                  setSelectedPresetId(data?.id || '');
                  setPresetDialogOpen(false);
                }
              },
            });
          }}
        />
      )}

      {selectedPreset && (
        <div className="rules-container">
          <div className="rules-header">
            <h4>{t('settings.modal.ruleEngine.rules.title')}</h4>
            <p className="rules-description">
              {t('settings.modal.ruleEngine.rules.description')}
            </p>
            <button className="add-rule" onClick={addRule}>
              <Plus size={16} /> {t('settings.modal.ruleEngine.rules.addRule')}
            </button>
          </div>

          {selectedPreset.rules.length > 0 ? (
            <div className="rules-list">
              {selectedPreset.rules.map(rule => renderRule(rule))}
            </div>
          ) : (
            <div className="no-rules">
              <p>{t('settings.modal.ruleEngine.rules.noRules')}</p>
              <p>{t('settings.modal.ruleEngine.rules.addRulePrompt')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ruleEngineMenuItem: SettingsMenuItem = {
  id: 'ruleEngine',
  title: 'Rule Engine',
  icon: Gauge,
  description: 'Configure rule engine settings for automated quality control',
  content: {
    sections: [],
  },
};

export default RuleEngineSettings;
