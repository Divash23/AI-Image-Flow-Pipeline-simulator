export interface UploaderEventDto {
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
        image_type?: string;
    };
    rows?: number;
    timestamp: number;
    type: string;
}

export interface LabelInterface {
    vid: string;
    flg: number;
    z: [];
    is_grid: boolean;
    name?: string;
    xy: [number, number, number, number, number];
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
    detectedDefectClasses: string[]; // all defect types recognized by the engine, e.g. ["scratch", "dent"]
    inspection_result: 'OK' | 'NOK';
    inspectionJson: {
        version?: number;
        labels?: LabelsInterface;
    };
    timestamp: number;
    confidence: number;
    confidenceThreshold: number;
    storageFilename: string;
    height: number;
    width: number;
    channels: 1 | 2 | 3 | 4;
    image_type?: string;
}

export type PngBuffer = Buffer;

export interface ImageSaverEventDto {
    image: PngBuffer;
    metaData: MetaDataDto;
}

export interface UploaderNotificationDto {
    captureId: string;
    componentId: string;
    componentTypeId?: number;
    createdAt: number;
    isManualAnnotation?: boolean; // True when triggered by manual annotation (bypasses upload mode check)
}

export interface ManualAnnotationsDto {
    filename: string;
    storageFilename: string;
    componentId: string;
    captureId: string;
    manualInspectionResult: string[]; // all annotated defect types, e.g. ["scratch", "dent"]
    inspection_result: 'OK' | 'NOK';
    isPin?: boolean; // only used for pin events
    labels: Array<{
        labelData: { xy: number[]; av: { '1': string }; z: [] };
        defectClass: string;
        type: 1;
    }>;
}

export interface ILabelEvent {
    isPin?: boolean; // only used for pin events
    componentId: string;
    captureId: string;
    labels: Array<{
        type: ILabelType;
        defectClass: string; // annotated defect type, e.g. "scratch"
        defectClassId?: number; // numeric core class ID, derived from label.av['1']
        classification?: number;
        confidence?: number;
        labelData?: unknown;
        modelUuid?: string;
        modelEpoch?: number;
    }>;
}

export enum ILabelType {
    manual = 1,
    automatic = 2,
}

export interface ConfigurationRequestDto {
    action: 'GET' | 'SET';
    key: string;
    value?: boolean | string | number;
}

export interface ConfigurationResponseDto {
    success: boolean;
    key: string;
    value?: boolean | string | number;
    error?: string;
}
