import {
    IsString,
    IsNotEmpty,
    MaxLength,
    Matches,
    IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Clone recipe request DTO
 */
export class CloneRecipeDto {
    @ApiProperty({
        example: 'my-cloned-recipe',
        description: 'New unique ID for cloned recipe',
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(64)
    @Matches(/^[a-zA-Z0-9-]+$/, {
        message: 'ID must be alphanumeric with hyphens only',
    })
    newId!: string;

    @ApiProperty({
        example: 'My Cloned Recipe',
        description: 'New display name',
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    newName!: string;

    @ApiPropertyOptional({
        example: 'Cloned from factory recipe for customization',
    })
    @IsString()
    @IsOptional()
    @MaxLength(512)
    description?: string;
}
