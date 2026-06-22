import React from 'react';
import { DateRangeValue } from '../../../utils/historyFilters';
import { useTranslation } from 'react-i18next';

interface DateRangeFilterProps {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
}

const DateRangeFilter: React.FC<DateRangeFilterProps> = ({
  value,
  onChange,
}) => {
  const { t } = useTranslation();

  return (
    <div className="filter-group">
      <span className="filter-group-label">
        {t('history.filters.dateRange')}
      </span>
      <div className="date-range-group">
        <input
          type="datetime-local"
          className="date-range-input"
          value={value.from ?? ''}
          onChange={e => onChange({ ...value, from: e.target.value || null })}
          placeholder={t('history.filters.from')}
        />
        <span className="date-range-separator">—</span>
        <input
          type="datetime-local"
          className="date-range-input"
          value={value.to ?? ''}
          onChange={e => onChange({ ...value, to: e.target.value || null })}
          placeholder={t('history.filters.to')}
        />
      </div>
    </div>
  );
};

export default DateRangeFilter;
