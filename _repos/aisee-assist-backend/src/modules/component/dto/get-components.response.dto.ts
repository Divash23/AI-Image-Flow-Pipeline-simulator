import { ApiProperty } from '@nestjs/swagger';

export class ImageResultLabelDto {
    @ApiProperty({
        description: 'Unique identifier of the label',
        example: 20,
    })
    id!: number;

    @ApiProperty({
        description: 'ID of the image result this label belongs to',
        example: 6,
    })
    imageResultId!: number;

    @ApiProperty({
        description:
            'Coordinates of the label annotation [type, x, y, width, height]',
        example: [2, 0, 0, 3008, 4128],
        type: [Number],
    })
    xy!: number[];

    @ApiProperty({
        description: 'Type of defect or feature detected',
        example: 'Stain',
        enum: ['Scratch', 'Dent', 'Stain', 'Crack', 'Chip', 'Discoloration'],
    })
    label!: string;

    @ApiProperty({
        description: 'Confidence score of the detection (0-1)',
        example: 1,
        minimum: 0,
        maximum: 1,
    })
    confidence!: number;

    @ApiProperty({
        description: 'Timestamp when the label was created',
        example: '2025-01-27T08:39:00.000Z',
    })
    createdAt!: Date;
}

export class ImageResultDto {
    @ApiProperty({
        description: 'Unique identifier of the image result',
        example: 6,
    })
    id!: number;

    @ApiProperty({
        description: 'ID of the inspection result this image belongs to',
        example: 1,
    })
    inspectionResultId!: number;

    @ApiProperty({
        description: 'ID of the image being analyzed',
        example: 1,
    })
    imageId!: number;

    @ApiProperty({
        description: 'Date when the image was captured',
        example: '2025-01-27T10:39:00.000Z',
    })
    captureDate!: Date;

    @ApiProperty({
        description: 'Result code of the image analysis',
        example: 2,
    })
    resultCode!: number;

    @ApiProperty({
        description: 'Timestamp when the image result was created',
        example: '2025-01-27T08:32:20.000Z',
    })
    createdAt!: Date;

    @ApiProperty({
        description: 'Labels and annotations for this image result',
        type: [ImageResultLabelDto],
    })
    imageResultLabels!: ImageResultLabelDto[];
}

export class InspectionResultDto {
    @ApiProperty({
        description: 'Unique identifier of the inspection result',
        example: 1,
    })
    id!: number;

    @ApiProperty({
        description: 'ID of the component being inspected',
        example: '12345',
    })
    componentId!: string;

    @ApiProperty({
        description: 'Overall result code of the inspection',
        example: 2,
    })
    resultCode!: number;

    @ApiProperty({
        description: 'Number of images that have been processed',
        example: 3,
    })
    processedImages!: number;

    @ApiProperty({
        description: 'Total number of images expected for this inspection',
        example: 35,
    })
    totalImages!: number;

    @ApiProperty({
        description: 'Whether the inspection is complete',
        example: false,
    })
    inspectionCompleted!: boolean;

    @ApiProperty({
        description: 'Timestamp when the inspection result was created',
        example: '2025-01-21T08:04:41.000Z',
    })
    createdAt!: Date;

    @ApiProperty({
        description: 'Timestamp when the inspection result was last updated',
        example: '2025-01-27T07:08:00.000Z',
    })
    updatedAt!: Date;

    @ApiProperty({
        description: 'Results from manual inspection of images',
        type: [ImageResultDto],
    })
    manualImageResults!: ImageResultDto[];

    @ApiProperty({
        description: 'Results from automated inspection of images',
        type: [ImageResultDto],
    })
    predictedImageResults!: ImageResultDto[];
}

export class GetComponentsResponseDto {
    @ApiProperty({
        description: 'List of inspection results',
        type: [InspectionResultDto],
    })
    results!: InspectionResultDto[];

    @ApiProperty({
        description: 'Total number of results available',
        example: 1,
    })
    total!: number;

    @ApiProperty({
        description: 'Number of results per page',
        example: 10,
    })
    limit!: number;

    @ApiProperty({
        description: 'Number of results skipped',
        example: 0,
    })
    offset!: number;
}
