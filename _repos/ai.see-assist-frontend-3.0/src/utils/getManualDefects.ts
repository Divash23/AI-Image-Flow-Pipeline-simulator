import { ComponentResultData } from '../types/componentResult.interface';

/**
 * Returns unique manual defect labels (excludes 'Ok' labels).
 * An empty array means no manual defect annotations exist.
 */
export const getManualDefects = (component: ComponentResultData): string[] => {
  if (!component?.manualImageResults) {
    return [];
  }

  const allLabels = component.manualImageResults.flatMap(
    result =>
      result.imageResultLabels
        ?.map(label => label.label)
        .filter((label): label is string => !!label && label !== 'Ok') || []
  );

  return [...new Set(allLabels)];
};

/**
 * Returns true if any manual annotation (OK or NOK) exists for this component.
 */
export const hasManualAnnotation = (
  component: ComponentResultData
): boolean => {
  if (!component?.manualImageResults) {
    return false;
  }
  return component.manualImageResults.some(
    result => (result.imageResultLabels?.length || 0) > 0
  );
};
