export interface InputFileWatcherMessage {
    tilePos?: number[];
    filename: string;
    rows: number;
    cols: number;
    channels?: 1 | 2 | 3 | 4;
    componentId: string;
    captureId: string;
    timestamp: number;
    componentType?: string;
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
    confidence: number;
}

export interface LabelsInterface {
    [key: string]: LabelInterface;
}

export type BinaryBuffer = Buffer;

export interface ImageToEngineEventDto {
    image: BinaryBuffer;
    fileWatcherMessage: InputFileWatcherMessage;
}
export type ImageToDrainEventDto = [Buffer, string];
