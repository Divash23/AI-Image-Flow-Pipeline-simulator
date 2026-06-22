export interface InputEngineVisionConnectorMessage {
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
