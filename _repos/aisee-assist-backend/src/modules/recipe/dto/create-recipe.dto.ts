import {
    IsString,
    IsNotEmpty,
    IsOptional,
    MaxLength,
    Matches,
    ValidateNested,
    IsArray,
    IsNumber,
    Min,
    Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Label rules for evaluation profile (inline within recipe)
 */
export class CreateLabelRulesDto {
    @ApiProperty({
        example: ['scratch', 'dent', 'crack'],
        description: 'Labels that indicate defects (trigger NOK)',
    })
    @IsArray()
    @IsString({ each: true })
    nokLabels!: string[];

    @ApiPropertyOptional({
        example: { scratch: 0.7, dent: 0.6 },
        description: 'Per-label confidence thresholds',
    })
    @IsOptional()
    labelThresholds?: Record<string, number>;

    @ApiProperty({
        example: 0.5,
        description: 'Default confidence threshold (0-1)',
    })
    @IsNumber()
    @Min(0)
    @Max(1)
    defaultThreshold!: number;
}

/**
 * Inline evaluation profile for recipe creation
 */
export class CreateEvaluationProfileDto {
    @ApiProperty({ example: 'my-custom-profile' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(64)
    @Matches(/^[a-zA-Z0-9-]+$/, {
        message: 'ID must be alphanumeric with hyphens only',
    })
    id!: string;

    @ApiProperty({ example: 'My Custom Profile' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    name!: string;

    @ApiPropertyOptional({
        example: 'Custom thresholds for specific use case',
    })
    @IsString()
    @IsOptional()
    @MaxLength(512)
    description?: string;

    @ApiProperty({ type: CreateLabelRulesDto })
    @ValidateNested()
    @Type(() => CreateLabelRulesDto)
    labelRules!: CreateLabelRulesDto;
}

/**
 * Create recipe request DTO
 */
export class CreateRecipeDto {
    @ApiProperty({
        example: 'my-custom-recipe',
        description: 'Unique ID (alphanumeric, hyphens, max 64 chars)',
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(64)
    @Matches(/^[a-zA-Z0-9-]+$/, {
        message: 'ID must be alphanumeric with hyphens only',
    })
    id!: string;

    @ApiProperty({
        example: 'My Custom Recipe',
        description: 'Display name (max 128 chars)',
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    name!: string;

    @ApiPropertyOptional({
        example: 'Custom inspection for special products',
        maxLength: 512,
    })
    @IsString()
    @IsOptional()
    @MaxLength(512)
    description?: string;

    @ApiProperty({
        example: 'maxion-black',
        description: 'Sequence name for camera acquisition',
    })
    @IsString()
    @IsNotEmpty()
    sequenceName!: string;

    @ApiProperty({
        example: 'strict-quality',
        description: 'Existing evaluation profile ID',
    })
    @IsString()
    @IsNotEmpty()
    evaluationProfileId!: string;
}
