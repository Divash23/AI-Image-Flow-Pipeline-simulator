import React from 'react';
import { useTranslation } from 'react-i18next';

interface ComponentIdFilterProps {
  value: string;
  onChange: (value: string) => void;
}

const ComponentIdFilter: React.FC<ComponentIdFilterProps> = ({
  value,
  onChange,
}) => {
  const { t } = useTranslation();

  return (
    <div className="filter-group">
      <span className="filter-group-label">
        {t('history.filters.componentId')}
      </span>
      <input
        type="text"
        className="component-id-input"
        placeholder={t('history.filters.componentIdPlaceholder')}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  );
};

export default ComponentIdFilter;
