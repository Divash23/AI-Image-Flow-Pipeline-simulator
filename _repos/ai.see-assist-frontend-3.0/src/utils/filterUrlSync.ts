/**
 * URL synchronization utilities for history filters
 * Handles conversion between filter state and URL query parameters
 */

import { DateRangeValue } from './historyFilters';

/**
 * Convert filter values to URL query parameters
 */
export function serializeFiltersToUrl(
  filterValues: Record<string, unknown>
): URLSearchParams {
  const params = new URLSearchParams();

  // Date range filter
  const dateRange = filterValues.dateRange as DateRangeValue;
  if (dateRange?.from) {
    params.set('dateFrom', dateRange.from);
  }
  if (dateRange?.to) {
    params.set('dateTo', dateRange.to);
  }

  // Component ID filter
  const componentId = filterValues.componentId as string;
  if (componentId?.trim()) {
    params.set('component', componentId.trim());
  }

  // Defect types filter (comma-separated)
  const defectTypes = filterValues.defectType as string[];
  if (defectTypes?.length > 0) {
    params.set('defectTypes', defectTypes.join(','));
  }

  // AI Defect filter
  const aiDefect = filterValues.aiDefect as string;
  if (aiDefect && aiDefect !== 'all') {
    params.set('aiDefect', aiDefect);
  }

  // Annotation filter
  const annotation = filterValues.annotation as string;
  if (annotation && annotation !== 'all') {
    params.set('annotation', annotation);
  }

  // AI vs Human filter
  const aiVsHuman = filterValues.aiVsHuman as string;
  if (aiVsHuman && aiVsHuman !== 'all') {
    params.set('aiVsHuman', aiVsHuman);
  }

  return params;
}

/**
 * Convert URL query parameters to filter values
 */
export function deserializeFiltersFromUrl(
  searchParams: URLSearchParams
): Record<string, unknown> {
  const filterValues: Record<string, unknown> = {};

  // Date range filter
  const dateFrom = searchParams.get('dateFrom');
  const dateTo = searchParams.get('dateTo');
  if (dateFrom || dateTo) {
    filterValues.dateRange = {
      from: dateFrom || null,
      to: dateTo || null,
    };
  }

  // Component ID filter
  const componentId = searchParams.get('component');
  if (componentId) {
    filterValues.componentId = componentId;
  }

  // Defect types filter
  const defectTypesParam = searchParams.get('defectTypes');
  if (defectTypesParam) {
    filterValues.defectType = defectTypesParam
      .split(',')
      .map(type => type.trim())
      .filter(type => type !== '');
  }

  // AI Defect filter
  const aiDefect = searchParams.get('aiDefect');
  if (aiDefect === 'defect' || aiDefect === 'no-defect') {
    filterValues.aiDefect = aiDefect;
  }

  // Annotation filter
  const annotation = searchParams.get('annotation');
  if (annotation === 'annotated' || annotation === 'not-annotated') {
    filterValues.annotation = annotation;
  }

  // AI vs Human filter
  const aiVsHuman = searchParams.get('aiVsHuman');
  if (aiVsHuman === 'mismatch' || aiVsHuman === 'agreement') {
    filterValues.aiVsHuman = aiVsHuman;
  }

  return filterValues;
}
