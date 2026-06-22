import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNumber, Max, Min } from 'class-validator';

export class ThresholdDefectClassDto {
    @ApiProperty({
        description: 'Name of the defect class',
        example: 'Scratch',
    })
    defectClass!: string;

    @ApiProperty({
        description: 'Current effective threshold value (0.0 - 1.0)',
        example: 0.7,
    })
    threshold!: number;

    @ApiProperty({
        description: 'Whether this defect class is active for detection',
        example: true,
    })
    active!: boolean;

    @ApiProperty({
        description: 'Whether an admin override exists for this class',
        example: false,
    })
    isOverridden!: boolean;
}

export class ThresholdConfigResponseDto {
    @ApiProperty({
        description: 'List of all defect class threshold configurations',
        type: [ThresholdDefectClassDto],
    })
    defectClasses!: ThresholdDefectClassDto[];
}

export class UpdateThresholdDto {
    @ApiProperty({
        description: 'Threshold value between 0.0 and 1.0',
        example: 0.7,
        minimum: 0,
        maximum: 1,
    })
    @IsNumber()
    @Min(0)
    @Max(1)
    threshold!: number;

    @ApiProperty({
        description: 'Whether this defect class should be active for detection',
        example: true,
    })
    @IsBoolean()
    active!: boolean;
}
