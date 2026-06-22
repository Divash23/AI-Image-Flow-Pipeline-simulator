import React from 'react';
import { ComponentResultData } from '../../../types/componentResult.interface';
import { useAvailableFilters } from '../../../queries/components.query';
import { useTranslation } from 'react-i18next';

interface DefectTypeFilterProps {
  value: string[];
  onChange: (value: string[]) => void;
  /** Components prop kept for interface compatibility but not used */
  components: ComponentResultData[];
}

const DefectTypeFilter: React.FC<DefectTypeFilterProps> = ({
  value,
  onChange,
}) => {
  const { t } = useTranslation();
  // Fetch available defect types from backend
  const { data: availableFilters, isLoading } = useAvailableFilters();
  const availableTypes = availableFilters?.defectTypes || [];

  const toggle = (type: string) => {
    if (value.includes(type)) {
      onChange(value.filter(v => v !== type));
    } else {
      onChange([...value, type]);
    }
  };

  if (isLoading) {
    return (
      <div className="filter-group">
        <span className="filter-group-label">
          {t('history.filters.defectType')}
        </span>
        <span className="defect-type-empty">
          {t('history.filters.loading')}
        </span>
      </div>
    );
  }

  if (availableTypes.length === 0) {
    return (
      <div className="filter-group">
        <span className="filter-group-label">
          {t('history.filters.defectType')}
        </span>
        <span className="defect-type-empty">
          {t('history.filters.noDefectsFound')}
        </span>
      </div>
    );
  }

  return (
    <div className="filter-group">
      <span className="filter-group-label">
        {t('history.filters.defectType')}
      </span>
      <div className="defect-type-chips">
        {availableTypes.map((type: string) => (
          <button
            key={type}
            className={`defect-type-chip ${value.includes(type) ? 'selected' : ''}`}
            onClick={() => toggle(type)}
          >
            {type}
          </button>
        ))}
      </div>
    </div>
  );
};

export default DefectTypeFilter;
