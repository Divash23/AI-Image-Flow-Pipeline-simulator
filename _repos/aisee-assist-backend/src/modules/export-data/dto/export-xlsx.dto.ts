import {
    IsOptional,
    IsBoolean,
    IsArray,
    IsDateString,
    IsIn,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ExportXlsxDto {
    @ApiProperty({
        description: 'Start date for filtering (ISO 8601 format)',
        example: '2024-01-01T00:00:00.000Z',
        required: false,
    })
    @IsOptional()
    @IsDateString()
    dateFrom?: string;

    @ApiProperty({
        description: 'End date for filtering (ISO 8601 format)',
        example: '2024-12-31T23:59:59.999Z',
        required: false,
    })
    @IsOptional()
    @IsDateString()
    dateTo?: string;

    @ApiProperty({
        description: 'Array of component IDs to include in export',
        example: ['COMP-001', 'COMP-002'],
        required: false,
    })
    @IsOptional()
    @IsArray()
    componentIds?: string[];

    @ApiProperty({
        description: 'Whether to include images in a ZIP file',
        example: true,
        default: false,
    })
    @IsOptional()
    @IsBoolean()
    includeImages?: boolean;

    @ApiProperty({
        description: 'File format for the export',
        example: 'xlsx',
        default: 'xlsx',
        enum: ['xlsx', 'csv'],
    })
    @IsOptional()
    @IsIn(['xlsx', 'csv'])
    format?: 'xlsx' | 'csv';
}
