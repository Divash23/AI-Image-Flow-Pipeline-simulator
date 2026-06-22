import { ComponentResultData } from '../types/componentResult.interface';

export type ClassificationType =
  | 'Defect'
  | 'No Defect'
  | 'False Positive'
  | 'False Negative';

const hasPredictedDefects = (component: ComponentResultData): boolean => {
  return component.predictedImageResults.some(
    result => result.imageResultLabels && result.imageResultLabels.length > 0
  );
};

export const hasManualLabels = (component: ComponentResultData): boolean => {
  return (
    component.manualImageResults?.some(
      result => (result.imageResultLabels?.length || 0) > 0
    ) ?? false
  );
};

const hasManualOkLabel = (component: ComponentResultData): boolean => {
  return (
    component.manualImageResults?.some(result =>
      result.imageResultLabels?.some(label => label.label === 'Ok')
    ) ?? false
  );
};

const hasManualNokLabel = (component: ComponentResultData): boolean => {
  return (
    component.manualImageResults?.some(result =>
      result.imageResultLabels?.some(label => label.label !== 'Ok')
    ) ?? false
  );
};

export const getClassification = (
  component: ComponentResultData
): ClassificationType => {
  if (!component) {
    return 'No Defect';
  }

  const hasPredicted = hasPredictedDefects(component);
  const hasManual = hasManualLabels(component);
  const hasManualOk = hasManualOkLabel(component);
  const hasManualNok = hasManualNokLabel(component);

  // No predicted labels and no manual labels -> No Defect
  if (!hasPredicted && !hasManual) {
    return 'No Defect';
  }

  // Predicted defect labels and no manual labels -> Defect
  if (hasPredicted && !hasManual) {
    return 'Defect';
  }

  // No predicted labels and manual has NOK labels (with or without Ok) -> False Negative
  if (!hasPredicted && hasManualNok) {
    return 'False Negative';
  }

  // No predicted labels and manual has only Ok labels -> No Defect
  if (!hasPredicted && hasManualOk) {
    return 'No Defect';
  }

  // Predicted labels and manual has Ok labels but NO NOK labels -> False Positive
  if (hasPredicted && hasManualOk && !hasManualNok) {
    return 'False Positive';
  }

  // Default: predicted and manual NOK labels -> Defect
  return 'Defect';
};

// Keep the old function for backward compatibility, but base it on the new logic
export const defineInspectionResult = (
  component: ComponentResultData
): boolean => {
  const classification = getClassification(component);
  return classification === 'Defect' || classification === 'False Negative';
};
