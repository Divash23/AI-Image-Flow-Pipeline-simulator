import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateRecipeDto } from './create-recipe.dto';

/**
 * Update recipe request DTO
 * All fields optional except id cannot be changed
 */
export class UpdateRecipeDto extends PartialType(
    OmitType(CreateRecipeDto, ['id'] as const),
) {}
