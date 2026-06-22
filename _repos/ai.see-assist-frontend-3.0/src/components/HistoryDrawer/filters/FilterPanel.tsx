import React from 'react';
import { ComponentResultData } from '../../../types/componentResult.interface';
import { historyFilterRegistry } from '../../../utils/historyFilters';
import DateRangeFilter from './DateRangeFilter';
import DefectTypeFilter from './DefectTypeFilter';
import ComponentIdFilter from './ComponentIdFilter';
import AiDefectFilter from './AiDefectFilter';
import AnnotationFilter from './AnnotationFilter';
import AiVsHumanFilter from './AiVsHumanFilter';
import './filters.css';

/**
 * Map filter IDs to their UI components.
 * When adding a new filter, add one entry here after creating the component.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const filterComponentMap: Record<string, React.ComponentType<any>> = {
  dateRange: DateRangeFilter,
  defectType: DefectTypeFilter,
  componentId: ComponentIdFilter,
  aiDefect: AiDefectFilter,
  annotation: AnnotationFilter,
  aiVsHuman: AiVsHumanFilter,
};

interface FilterPanelProps {
  filterValues: Record<string, unknown>;
  onFilterChange: (filterId: string, value: unknown) => void;
  /** Unfiltered component list for extracting available defect types. */
  components: ComponentResultData[];
}

const FilterPanel: React.FC<FilterPanelProps> = ({
  filterValues,
  onFilterChange,
  components,
}) => {
  return (
    <div className="filter-panel">
      {historyFilterRegistry.map(filter => {
        const Component = filterComponentMap[filter.id];
        if (!Component) {
          return null;
        }
        return (
          <Component
            key={filter.id}
            value={filterValues[filter.id] ?? filter.defaultValue}
            onChange={(v: unknown) => onFilterChange(filter.id, v)}
            components={components}
          />
        );
      })}
    </div>
  );
};

export default FilterPanel;
