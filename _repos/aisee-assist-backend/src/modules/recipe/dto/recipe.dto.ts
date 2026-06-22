import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecipeSource } from '../types/recipe.types';

/**
 * Recipe response DTO
 */
export class RecipeDto {
    @ApiProperty({ example: '42', description: 'Unique recipe identifier' })
    id!: string;

    @ApiProperty({ example: 'Maxion Black Rim', description: 'Display name' })
    name!: string;

    @ApiPropertyOptional({
        example: 'Standard inspection for black painted rims',
    })
    description?: string;

    @ApiProperty({ enum: ['factory', 'custom'], example: 'factory' })
    source!: RecipeSource;

    @ApiProperty({ example: true, description: 'True for factory recipes' })
    isLocked!: boolean;

    @ApiProperty({
        example: 'maxion-black',
        description: 'Sequence name for camera acquisition',
    })
    sequenceName!: string;

    @ApiProperty({
        example: 'strict-quality',
        description: 'Reference to evaluation profile',
    })
    evaluationProfileId!: string;

    @ApiProperty({ example: '2024-01-15T10:00:00Z' })
    createdAt!: string;

    @ApiProperty({ example: '2024-01-15T10:00:00Z' })
    updatedAt!: string;

    @ApiPropertyOptional({
        example: 'admin',
        description: 'Username (for custom recipes)',
    })
    createdBy?: string;
}
