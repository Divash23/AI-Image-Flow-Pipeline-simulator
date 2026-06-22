import { ImageResult } from './imageResult.interface';

export interface InspectionStartEventDto {
  componentId: string;
  captureId: string;
  timestamp: number;
  totalImages: number;
  sequenceName?: string;
}

export interface InspectionProgressEventDto {
  componentId: string;
  captureId: string;
  processedImages: number;
  totalImages: number;
  resultCode: number;
  timestamp: number;
}

export interface ImageReadyEventDto {
  imageId: number;
  componentId: string;
  captureId: string;
}

export interface InspectionCompleteEventDto {
  manualImageResults: ImageResult[];
  predictedImageResults: ImageResult[];
  componentId: string;
  captureId: string;
  processedImages: number;
  totalImages: number;
  resultCode: number;
  timestamp: number;
}
