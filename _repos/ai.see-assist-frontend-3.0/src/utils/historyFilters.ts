/**
 * History Drawer Filter System
 *
 * Modular, extensible filter architecture for the history drawer.
 * Each filter is a self-contained definition with an id, label, default value,
 * and a predicate function that determines if a component matches.
 *
 * ## Adding a new filter
 *
 * 1. Define the filter value type (or use a primitive).
 * 2. Add a `HistoryFilterDefinition` entry to the `historyFilterRegistry` array below.
 * 3. Create a React component for the filter UI in `components/HistoryDrawer/filters/`.
 *    The component receives `value` and `onChange` props matching the filter's value type.
 * 4. Register the UI component in `FilterPanel.tsx` by mapping the filter `id` to the component.
 *
 * No other files need to change — `applyFilters()` automatically picks up the new entry.
 */

import { ComponentResultData } from '../types/componentResult.interface';
import { getAIDefects } from './getAIDefects';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single filter definition in the registry. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface HistoryFilterDefinition<T = any> {
  /** Unique identifier, used as key in filter values record. */
  id: string;
  /** Human-readable label shown in the UI. */
  label: string;
  /** Initial / reset value. When the filter equals this, it is considered inactive. */
  defaultValue: T;
  /**
   * Return `true` to keep the component, `false` to filter it out.
   * Called for every component in the list when the filter is active.
   */
  predicate: (component: ComponentResultData, value: T) => boolean;
  /**
   * Returns `true` when the given value means "no filtering" (i.e. show all).
   * Used to determine active filter count and to skip unnecessary predicate calls.
   * Defaults to strict equality with `defaultValue` if not provided.
   */
  isDefault?: (value: T) => boolean;
}

/** Defect status filter value. */
export type DefectStatusValue = 'all' | 'ok' | 'nok';

/** AI defect filter value. */
export type AiDefectValue = 'all' | 'defect' | 'no-defect';

/** Annotation filter value. */
export type AnnotationValue = 'all' | 'annotated' | 'not-annotated';

/** AI vs Human filter value. */
export type AiVsHumanValue = 'all' | 'mismatch' | 'agreement';

/** Date range filter value. */
export interface DateRangeValue {
  from: string | null;
  to: string | null;
}

// ---------------------------------------------------------------------------
// Filter definitions
// ---------------------------------------------------------------------------

const dateRangeFilter: HistoryFilterDefinition<DateRangeValue> = {
  id: 'dateRange',
  label: 'Date Range',
  defaultValue: { from: null, to: null },
  isDefault: value => !value.from && !value.to,
  predicate: (component, value) => {
    if (!value.from && !value.to) {
      return true;
    }
    const created = new Date(component.createdAt).getTime();
    if (value.from && created < new Date(value.from).getTime()) {
      return false;
    }
    if (value.to && created > new Date(value.to).getTime()) {
      return false;
    }
    return true;
  },
};

const defectTypeFilter: HistoryFilterDefinition<string[]> = {
  id: 'defectType',
  label: 'Defect Type',
  defaultValue: [],
  isDefault: value => value.length === 0,
  predicate: (component, value) => {
    if (value.length === 0) {
      return true;
    }
    const defects = getAIDefects(component);
    return value.some(selected => defects.includes(selected));
  },
};

const componentIdFilter: HistoryFilterDefinition<string> = {
  id: 'componentId',
  label: 'Component ID',
  defaultValue: '',
  isDefault: value => value.trim() === '',
  // Note: Filtering for componentId happens on the backend via captureIds parameter.
  // This predicate is a no-op placeholder since backend already filtered the results.
  predicate: () => true,
};

// Note: aiDefect, annotation, aiVsHuman are handled server-side.
// Predicates are no-ops — filtering happens in the backend query.
const aiDefectFilter: HistoryFilterDefinition<AiDefectValue> = {
  id: 'aiDefect',
  label: 'AI Defects',
  defaultValue: 'all',
  isDefault: value => value === 'all',
  predicate: () => true,
};

const annotationFilter: HistoryFilterDefinition<AnnotationValue> = {
  id: 'annotation',
  label: 'Annotations',
  defaultValue: 'all',
  isDefault: value => value === 'all',
  predicate: () => true,
};

const aiVsHumanFilter: HistoryFilterDefinition<AiVsHumanValue> = {
  id: 'aiVsHuman',
  label: 'AI vs Human',
  defaultValue: 'all',
  isDefault: value => value === 'all',
  predicate: () => true,
};

// ---------------------------------------------------------------------------
// Registry — add new filters here
// ---------------------------------------------------------------------------

export const historyFilterRegistry: HistoryFilterDefinition[] = [
  dateRangeFilter,
  defectTypeFilter,
  componentIdFilter,
  aiDefectFilter,
  annotationFilter,
  aiVsHumanFilter,
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a default filter values record from the registry. */
export function getDefaultFilterValues(
  registry: HistoryFilterDefinition[] = historyFilterRegistry
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const filter of registry) {
    values[filter.id] = filter.defaultValue;
  }
  return values;
}

/** Count how many filters are currently active (not at their default value). */
export function countActiveFilters(
  filterValues: Record<string, unknown>,
  registry: HistoryFilterDefinition[] = historyFilterRegistry
): number {
  let count = 0;
  for (const filter of registry) {
    const value = filterValues[filter.id];
    const isDefault = filter.isDefault
      ? filter.isDefault(value)
      : JSON.stringify(value) === JSON.stringify(filter.defaultValue);
    if (!isDefault) {
      count++;
    }
  }
  return count;
}

/**
 * Apply all active filters to a list of components.
 * Filters compose with AND logic — a component must pass every active filter.
 */
export function applyFilters(
  components: ComponentResultData[],
  filterValues: Record<string, unknown>,
  registry: HistoryFilterDefinition[] = historyFilterRegistry
): ComponentResultData[] {
  // Collect only active filters to avoid unnecessary predicate calls.
  const activeFilters = registry.filter(filter => {
    const value = filterValues[filter.id];
    const isDefault = filter.isDefault
      ? filter.isDefault(value)
      : JSON.stringify(value) === JSON.stringify(filter.defaultValue);
    return !isDefault;
  });

  if (activeFilters.length === 0) {
    return components;
  }

  return components.filter(component =>
    activeFilters.every(filter =>
      filter.predicate(component, filterValues[filter.id])
    )
  );
}
