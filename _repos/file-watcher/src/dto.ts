export interface FileWatcherMessage {
    filename: string;
    rows: number;
    cols: number;
    channels?: 1 | 2 | 3 | 4;
    componentId: string;
    captureId: string | number;
    timestamp: number;
}

export interface InputZmqMessage {
    componentId: string;
    captureId: string | number;
    timestamp: number;
    [x: string | number | symbol]: string | number | boolean;
    componentType: string;
}

export interface ComponentDataDto {
    imagePath?: string;
    componentId?: string;
    barcode?: string;
    metadata?: Record<string, unknown>;
    componentType?: string;
}
