import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class UploadImageDto {
    @ApiProperty({
        description: 'Component ID for the image',
        required: false,
        example: 'component_123',
    })
    @IsOptional()
    @IsString()
    componentId?: string;

    @ApiProperty({
        description: 'Capture ID for the image',
        required: false,
        example: 'capture_ABC123',
    })
    @IsOptional()
    @IsString()
    captureId?: string;

    @ApiProperty({
        description: 'Component type for the image',
        required: false,
        example: 'sensor_type_01',
    })
    @IsOptional()
    @IsString()
    componentType?: string;
}
