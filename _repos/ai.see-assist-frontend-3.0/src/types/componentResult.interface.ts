import { ImageResult } from './imageResult.interface';

export interface ComponentResultData {
  id: number | string;
  componentId: string;
  resultCode: number;
  processedImages: number;
  totalImages: number;
  inspectionCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  sequenceName?: string;
  predictedImageResults: ImageResult[];
  manualImageResults: ImageResult[];
}
