export interface ManualAnnotationsDto {
    filename: string;
    componentId: string;
    captureId: string;
    manualInspectionResult: string[];
    inspection_result: 'OK' | 'NOK';
    source?: string;
    isPin?: boolean;
    labels: Array<{
        labelData: { xy: number[]; av: { '1': string }; z: [] };
        defectClass: string;
        type: 1;
    }>;
    originalWidth: number;
    originalHeight: number;
    width: number;
    height: number;
}
