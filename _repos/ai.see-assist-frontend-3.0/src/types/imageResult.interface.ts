export interface ImageResultLabel {
  id: number;
  imageResultId: number;
  xy: number[];
  label: string;
  confidence: number;
  createdAt: string;
  // Override fields (legacy - may be removed in future)
  overrideStatus?: 'none' | 'dismissed' | 'reclassified';
  originalLabel?: string;
  manualLabel?: string;
  overrideTimestamp?: string;
  // Clone reference (new)
  originalLabelId?: number;
  comment?: string;
}

export interface ImageResult {
  id: number;
  inspectionResultId: number;
  imageId?: number; // not required if captureId is available
  captureDate: string;
  resultCode: number;
  createdAt: string;
  imageResultLabels: ImageResultLabel[];
  image?: Pick<
    ImageInterface,
    | 'id'
    | 'filename'
    | 'componentId'
    | 'captureId'
    | 'captureDate'
    | 'filepath'
    | 'cameraId'
  >;
}

export interface ImageInterface {
  id: number;
  filename: string;
  componentId: string;
  captureId: string;
  captureDate: string;
  filepath: string;
  cameraId?: string;
  createdAt: string;
  status?: 'uploading' | 'ready' | 'error';
  storageLocation?: 'local' | 'azure';
  predictedImageResult: ImageResult;
  manualImageResult: ImageResult;
}

export interface InspectionResult {
  predictedImageResults: ImageResult[];
  manualImageResults: ImageResult[];
  id: number;
  componentId: string;
  resultCode: number;
  processedImages: number;
  totalImages: number;
  inspectionCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Component {
  id: string;
  timestamp: string;
  createdAt: string;
  updatedAt: string;
  inspectionResult: InspectionResult;
  images: ImageInterface[];
  componentType?: 'L' | 'R';
}

export interface ImageResultResponse {
  id: number;
  filename: string;
  componentId: string;
  captureId: string;
  captureDate: string;
  filepath: string;
  createdAt: string;
  status?: 'uploading' | 'ready' | 'error';
  storageLocation?: 'local' | 'azure';
  manualImageResult?: ImageResult;
  predictedImageResult?: ImageResult;
}
