import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsNotEmpty } from 'class-validator';

export class Point {
    @ApiProperty({ description: 'X coordinate of the point' })
    @IsNumber()
    x!: number;

    @ApiProperty({ description: 'Y coordinate of the point' })
    @IsNumber()
    y!: number;

    @ApiProperty({ description: 'Defect class of the point' })
    @IsString()
    defectClass!: string;
}

export class ManualInspectionDto {
    @ApiProperty({ description: 'ID of the component being inspected' })
    @IsString()
    componentId!: string;

    @ApiProperty({ description: 'Capture id of the image' })
    @IsNotEmpty()
    captureId!: string;

    @ApiProperty({ description: 'The defect point', type: Point })
    @IsNotEmpty()
    defectPoint!: Point;

    @ApiProperty({ description: 'Additional comments', required: false })
    @IsString()
    @IsOptional()
    comments?: string;
}

export class ManualInspectionResponseDto extends ManualInspectionDto {
    @ApiProperty({ description: 'ID of the created ImageResultLabelEntity' })
    @IsNumber()
    id!: number;
}
