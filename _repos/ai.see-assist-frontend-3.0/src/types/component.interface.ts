export interface ComponentData {
  id: number;
  componentId: string;
  resultCode: number;
  processedImages: number;
  totalImages: number;
  inspectionCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  predictedImageResults: Array<{
    id: number;
    captureDate: string;
    resultCode: number;
    imageResultLabels: Array<{
      label: string;
      confidence: number;
    }>;
  }>;
  manualImageResults: Array<{
    id: number;
    captureDate: string;
    resultCode: number;
    imageResultLabels: Array<{
      label: string;
      confidence: number;
    }>;
  }>;
}
