import React from 'react';
import { AiDefectValue } from '../../../utils/historyFilters';
import { useTranslation } from 'react-i18next';

interface AiDefectFilterProps {
  value: AiDefectValue;
  onChange: (value: AiDefectValue) => void;
}

const options: { labelKey: string; value: AiDefectValue; status: string }[] = [
  { labelKey: 'history.filters.all', value: 'all', status: 'all' },
  { labelKey: 'history.filters.defect', value: 'defect', status: 'nok' },
  { labelKey: 'history.filters.noDefect', value: 'no-defect', status: 'ok' },
];

const AiDefectFilter: React.FC<AiDefectFilterProps> = ({ value, onChange }) => {
  const { t } = useTranslation();

  return (
    <div className="filter-group">
      <span className="filter-group-label">
        {t('history.filters.aiDefects')}
      </span>
      <div className="status-toggle-group">
        {options.map(opt => (
          <button
            key={opt.value}
            className={`status-toggle-btn ${value === opt.value ? 'active' : ''}`}
            data-status={opt.status}
            onClick={() => onChange(opt.value)}
          >
            {t(opt.labelKey)}
          </button>
        ))}
      </div>
    </div>
  );
};

export default AiDefectFilter;
