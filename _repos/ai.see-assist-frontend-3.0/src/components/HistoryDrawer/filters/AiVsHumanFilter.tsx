import React from 'react';
import { AiVsHumanValue } from '../../../utils/historyFilters';
import { useTranslation } from 'react-i18next';

interface AiVsHumanFilterProps {
  value: AiVsHumanValue;
  onChange: (value: AiVsHumanValue) => void;
}

const options: { labelKey: string; value: AiVsHumanValue; status: string }[] = [
  { labelKey: 'history.filters.all', value: 'all', status: 'all' },
  {
    labelKey: 'history.filters.mismatch',
    value: 'mismatch',
    status: 'warning',
  },
  { labelKey: 'history.filters.agreement', value: 'agreement', status: 'ok' },
];

const AiVsHumanFilter: React.FC<AiVsHumanFilterProps> = ({
  value,
  onChange,
}) => {
  const { t } = useTranslation();

  return (
    <div className="filter-group">
      <span className="filter-group-label">
        {t('history.filters.aiVsHuman')}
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

export default AiVsHumanFilter;
