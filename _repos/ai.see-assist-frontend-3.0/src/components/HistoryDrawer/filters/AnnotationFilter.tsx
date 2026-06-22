import React from 'react';
import { AnnotationValue } from '../../../utils/historyFilters';
import { useTranslation } from 'react-i18next';

interface AnnotationFilterProps {
  value: AnnotationValue;
  onChange: (value: AnnotationValue) => void;
}

const options: { labelKey: string; value: AnnotationValue }[] = [
  { labelKey: 'history.filters.all', value: 'all' },
  { labelKey: 'history.filters.annotated', value: 'annotated' },
  { labelKey: 'history.filters.notAnnotated', value: 'not-annotated' },
];

const AnnotationFilter: React.FC<AnnotationFilterProps> = ({
  value,
  onChange,
}) => {
  const { t } = useTranslation();

  return (
    <div className="filter-group">
      <span className="filter-group-label">
        {t('history.filters.annotations')}
      </span>
      <div className="status-toggle-group">
        {options.map(opt => (
          <button
            key={opt.value}
            className={`status-toggle-btn ${value === opt.value ? 'active' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            {t(opt.labelKey)}
          </button>
        ))}
      </div>
    </div>
  );
};

export default AnnotationFilter;
