import { ApiProperty } from '@nestjs/swagger';

export class DefectExportDataDto {
    @ApiProperty({
        description: 'Defect class name',
        example: 'Scratch',
    })
    class!: string;

    @ApiProperty({
        description: 'Confidence score',
        example: 0.95,
    })
    confidence!: number;

    @ApiProperty({
        description: 'Bounding box coordinates [format, x, y, width, height]',
        example: [2, 100, 200, 50, 50],
    })
    xy!: number[];
}

export class ImageExportDataDto {
    @ApiProperty({
        description: 'Source camera identifier',
        example: 'Cam1',
    })
    sourceCamera!: string;

    @ApiProperty({
        description: 'Image index per camera (1-based)',
        example: 1,
    })
    imageIdxPerCamera!: number;

    @ApiProperty({
        description: 'Image result status',
        enum: ['OK', 'NOK'],
        example: 'NOK',
    })
    result!: 'OK' | 'NOK';

    @ApiProperty({
        description: 'File path to the image (null for azure-stored images)',
        example: '/results/images/comp_001/comp_001_cam1_001.png',
        required: false,
    })
    filePath?: string;

    @ApiProperty({
        description: 'Capture ID',
        example: 'capture_001_1',
    })
    captureId!: string;

    @ApiProperty({
        description: 'List of defects found in this image',
        type: [DefectExportDataDto],
        required: false,
    })
    defects?: DefectExportDataDto[];
}

export class ComponentStatsDto {
    @ApiProperty({
        description: 'Total number of images',
        example: 4,
    })
    totalImages!: number;

    @ApiProperty({
        description: 'Number of images with NOK result',
        example: 1,
    })
    imagesNok!: number;

    @ApiProperty({
        description: 'Total number of defects across all images',
        example: 3,
    })
    defectsTotal!: number;

    @ApiProperty({
        description: 'Breakdown of defects by class',
        example: { Scratch: 2, Dent: 1 },
    })
    defectsBreakdown!: Record<string, number>;

    @ApiProperty({
        description:
            'Number of images processed (from InspectionResult entity)',
        example: 4,
    })
    processedImages!: number;

    @ApiProperty({
        description: 'Expected total images (from InspectionResult entity)',
        example: 35,
    })
    expectedImages!: number;

    @ApiProperty({
        description:
            'Threshold value used (first threshold found from image result labels)',
        example: 0.7,
        required: false,
    })
    threshold?: number;
}

export class ComponentExportDataDto {
    @ApiProperty({
        description: 'Component ID',
        example: 'comp_001',
    })
    componentId!: string;

    @ApiProperty({
        description: 'Overall inspection result',
        enum: ['OK', 'NOK'],
        example: 'NOK',
    })
    resultOverall!: 'OK' | 'NOK';

    @ApiProperty({
        description: 'Component timestamp (ISO 8601)',
        example: '2025-01-27T10:00:00Z',
    })
    timestamp!: string;

    @ApiProperty({
        description: 'Component statistics',
        type: ComponentStatsDto,
    })
    stats!: ComponentStatsDto;

    @ApiProperty({
        description: 'List of images for this component',
        type: [ImageExportDataDto],
    })
    images!: ImageExportDataDto[];
}
