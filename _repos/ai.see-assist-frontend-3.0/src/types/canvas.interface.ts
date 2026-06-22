import { HumanDefects } from './updateInspection.interface';

export interface ICanvasData {
  metadata: MetaDataDto;
  base64Data: string;
}
export interface LabelInterface {
  vid: string;
  flg: number;
  z: [];
  is_grid: boolean;
  name?: string;
  xy: number[];
  av: {
    '1': string;
  };
  confidence?: number;
}

export interface HoverDefect {
  x: number;
  y: number;
  type: string;
}

export interface LabelsInterface {
  [key: string]: LabelInterface;
}

export interface MetaDataDto {
  width: number;
  height: number;
  filename: string;
  storageFilename: string;
  componentId: string;
  captureId: string;
  detectedDefectClasses: string[];
  inspection_result: 'OK' | 'NOK';
  inspectionJson: {
    version?: number;
    labels?: LabelsInterface;
  };
  timestamp: number;
  manualInspectionResult?: string[];
  humanDefects?: HumanDefects[];
  originalWidth: number;
  originalHeight: number;
}

export type ImageEventDto = [string, MetaDataDto];
