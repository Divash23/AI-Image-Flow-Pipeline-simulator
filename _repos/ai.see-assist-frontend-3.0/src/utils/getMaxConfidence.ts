import { ComponentResultData } from '../types/componentResult.interface';

export const getMaxConfidence = (data: ComponentResultData | null): number => {
  if (
    !data ||
    !data.predictedImageResults ||
    !data.predictedImageResults.length
  ) {
    return 0;
  }

  let maxConfidence = 0;

  data.predictedImageResults.forEach(result => {
    if (result.imageResultLabels) {
      result.imageResultLabels.forEach(label => {
        if (label.confidence > maxConfidence) {
          maxConfidence = label.confidence;
        }
      });
    }
  });

  return maxConfidence;
};
