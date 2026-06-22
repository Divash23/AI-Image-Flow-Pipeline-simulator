export interface LabelInterface {
    vid: string;
    flg: number;
    z: [];
    is_grid: boolean;
    name?: string;
    xy: number[];
    av: {
        '1': string; // defect label id
    };
    confidence?: number;
}

export interface LabelsInterface {
    [key: string]: LabelInterface;
}

export interface MetaDataDto {
    filename: string;
    componentId: string;
    captureId: string;
    inspection_result: 'OK' | 'NOK';
    inspectionJson: {
        version?: number;
        labels?: LabelsInterface;
    };
    timestamp: number;
    confidence: number;
    confidenceThreshold: number;
    height: number;
    width: number;
    image_type: string;
    channels: 1 | 2 | 3 | 4;
    originalWidth?: number;
    originalHeight?: number;
}

export interface ImageSaveZMQDto {
    channels?: number;
    cols?: number;
    meta: {
        camIndex?: number;
        captureId: string;
        captureTimestamp?: number;
        componentId: string;
        componentTypeId?: string;
        confidence: number;
        createdAt: number;
        datestring?: string;
        imageCount?: number;
        inferenceResults?: string[];
        maxConfidence: number;
        prio?: boolean;
        result?: number;
        selectedForInference?: boolean;
    };
    rows?: number;
    timestamp: number;
    type: string;
}

export type BinaryBuffer = Buffer;
export type PngBuffer = Buffer;

export interface ResultRouterEventDto {
    image: BinaryBuffer;
    metaData: MetaDataDto;
}

export type BackendEventDto = ['BCK', Buffer, MetaDataDto];
export type ImageSaverEventDto = ['IMS', Buffer, MetaDataDto];
export type TCPResultPusherEventDto = ['TRP', MetaDataDto];
export type PLCHubEventDto = ['HUB', MetaDataDto];

export interface ManualAnnotationsDto {
    filename: string;
    componentId: string;
    captureId: string;
    manualInspectionResult: 'MOK' | 'MNOK';
    inspection_result: 'OK' | 'NOK';
}
