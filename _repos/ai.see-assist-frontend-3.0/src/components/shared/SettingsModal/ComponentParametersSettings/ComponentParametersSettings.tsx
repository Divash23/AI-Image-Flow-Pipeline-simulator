import React, { useState } from 'react';
import { Plus, Trash2, Save } from 'lucide-react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import {
  useParameterSchema,
  useSaveSchema,
} from '../../../../queries/componentParameters.query';
import {
  ParameterDefinition,
  ParameterSchema,
} from '../../../../types/componentParameters.interface';
import './ComponentParametersSettings.css';

interface ComponentParametersSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
}

const FIELD_TYPES = ['text', 'number', 'dropdown'] as const;

const emptyField = (): ParameterDefinition => ({
  id: `field_${Date.now()}`,
  label: '',
  type: 'text',
  required: false,
});

export const ComponentParametersSettings: React.FC<
  ComponentParametersSettingsProps
> = () => {
  const { t } = useTranslation();
  const { data: schema, isLoading } = useParameterSchema();
  const { mutate: saveSchema, isPending: isSaving } = useSaveSchema({
    onSuccess: () => toast.success(t('settings.componentParameters.saved')),
    onError: () => toast.error(t('settings.componentParameters.saveError')),
  });

  const [enabled, setEnabled] = useState<boolean>(false);
  const [fields, setFields] = useState<ParameterDefinition[]>([]);

  React.useEffect(() => {
    if (schema) {
      setEnabled(schema.enabled);
      setFields(schema.parameters);
    }
  }, [schema]);

  const handleAddField = () => setFields(prev => [...prev, emptyField()]);

  const handleRemoveField = (index: number) =>
    setFields(prev => prev.filter((_, i) => i !== index));

  const handleFieldChange = (
    index: number,
    key: keyof ParameterDefinition,
    value: unknown
  ) => {
    setFields(prev =>
      prev.map((f, i) => (i === index ? { ...f, [key]: value } : f))
    );
  };

  const handleSave = () => {
    const updatedSchema: ParameterSchema = { enabled, parameters: fields };
    saveSchema(updatedSchema);
  };

  if (isLoading)
    return <div className="cp-loading">{t('history.loading')}</div>;

  return (
    <div className="component-parameters-settings">
      <div className="cp-header">
        <div className="cp-header-text">
          <h3>{t('settings.componentParameters.title')}</h3>
          <p>{t('settings.componentParameters.intro')}</p>
        </div>
        <button
          className={`cp-toggle ${enabled ? 'enabled' : ''}`}
          onClick={() => setEnabled(prev => !prev)}
        >
          {enabled
            ? t('settings.componentParameters.enabled')
            : t('settings.componentParameters.disabled')}
        </button>
      </div>

      {enabled && (
        <div className="cp-body">
          {fields.length === 0 && (
            <p className="cp-empty">
              {t('settings.componentParameters.noFields')}
            </p>
          )}
          {fields.map((field, index) => (
            <div key={field.id} className="cp-field-row">
              <input
                className="cp-field-label-input"
                placeholder={t(
                  'settings.componentParameters.fieldLabelPlaceholder'
                )}
                value={field.label}
                onChange={e =>
                  handleFieldChange(index, 'label', e.target.value)
                }
              />
              <select
                className="cp-field-type-select"
                value={field.type}
                onChange={e => handleFieldChange(index, 'type', e.target.value)}
              >
                {FIELD_TYPES.map(t => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {field.type === 'dropdown' && (
                <input
                  className="cp-field-options-input"
                  placeholder={t(
                    'settings.componentParameters.optionsPlaceholder'
                  )}
                  value={field.options?.join(', ') ?? ''}
                  onChange={e =>
                    handleFieldChange(
                      index,
                      'options',
                      e.target.value.split(',').map(s => s.trim())
                    )
                  }
                />
              )}
              <label className="cp-field-required">
                <input
                  type="checkbox"
                  checked={field.required}
                  onChange={e =>
                    handleFieldChange(index, 'required', e.target.checked)
                  }
                />
                {t('settings.componentParameters.required')}
              </label>
              <button
                className="cp-remove-btn"
                onClick={() => handleRemoveField(index)}
                title={t('settings.componentParameters.removeField')}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <button className="cp-add-btn" onClick={handleAddField}>
            <Plus size={14} />
            {t('settings.componentParameters.addField')}
          </button>
        </div>
      )}

      <div className="cp-footer">
        <button
          className="cp-save-btn"
          onClick={handleSave}
          disabled={isSaving}
        >
          <Save size={14} />
          {isSaving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </div>
  );
};
