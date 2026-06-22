import { ComponentResultData } from '../types/componentResult.interface';

export const getAIDefects = (component: ComponentResultData): string[] => {
  if (!component?.predictedImageResults) {
    return [];
  }

  const allLabels = component.predictedImageResults.flatMap(
    result => result.imageResultLabels?.map(label => label.label) || []
  );

  return [...new Set(allLabels)];
};
