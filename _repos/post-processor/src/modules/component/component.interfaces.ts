// DTOs and interfaces related to MetaDataDto for the component module
import { ProcessingStatus } from './dto/processing-result.dto';

export interface LabelInterface {
  vid: string;
  flg: number;
  z: [];
  is_grid: boolean;
  name?: string;
  xy: number[];
  av: {
    '1': string; // characteristic – use AvMappingsDto to translate to name of characteristic (e.g.: "23" -> "40-42")
  };
  confidence: number; // confThreshold
  defectClass?: string;
}

export interface LabelsInterface {
  [key: string]: LabelInterface; // n labels for n characteristics
}

// Note: InspectionJsonDto is referenced but not defined in the snippet. Add a placeholder for now.
export interface InspectionJsonDto {
  // Define fields as needed or import from elsewhere if already defined
  labels?: {
    [key: string]: {
      confidence: number;
      value?: any;
      xy?: number[];
    };
  };
  thresholdMetadata?: Record<string, { threshold: number; source: string }>;
  [key: string]: any;
}

export interface MetaDataDto {
  filename: string;
  componentId: string;
  captureId: string;
  componentType?: number; // dmc article number recognized for box
  // inspection_result: 'OK' | 'NOK' | 'NONE';
  inspectionJson: InspectionJsonDto;
  timestamp: number;
  // confidenceThreshold: number;
  height: number;
  width: number;
  /** Status of processing for this metadata */
  processingStatus?: ProcessingStatus;
  /** Recipe ID used for this inspection (added for Grafana analytics) */
  recipeId?: string;
  /** Recipe name used for this inspection (added for Grafana analytics) */
  recipeName?: string;
  /** Sequence name used for camera acquisition (added for Grafana analytics) */
  sequenceName?: string;
}

export type ImageBuffer = Buffer;
