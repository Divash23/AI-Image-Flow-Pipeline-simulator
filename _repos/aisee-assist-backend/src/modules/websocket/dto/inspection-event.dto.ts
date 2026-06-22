import { ImageResultEntity } from '../../inspection-result/image-result.entity';

export class InspectionBaseEventDto {
    componentId!: string;
    captureId!: string;
}

export class InspectionStartEventDto extends InspectionBaseEventDto {
    timestamp!: number;
    totalImages!: number;
    sequenceName?: string;
}

export class InspectionProgressEventDto extends InspectionBaseEventDto {
    processedImages!: number;
    totalImages!: number;
    resultCode!: number;
    timestamp!: number;
}

export class InspectionCompleteEventDto extends InspectionProgressEventDto {
    manualImageResults!: ImageResultEntity[]; // Manual inspection results
    predictedImageResults!: ImageResultEntity[]; // AI-predicted results
    componentType!: string;
}

type Base64String = string;

export type FrontendEventDto = [Base64String, MetaDataDto];

export interface MetaDataDto {
    componentId: string;
    captureId: string;
    cameraId?: string;
    timestamp: string;
    filename: string;
    inspection_result: 'OK' | 'NOK';
    inspectionJson: Record<string, any>;
    detectedDefectClasses?: string[];
    componentType: string;
    recipeId?: string;
    recipeName?: string;
    sequenceName?: string;
}
