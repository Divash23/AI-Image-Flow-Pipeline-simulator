import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateEvaluationProfileDto } from './create-recipe.dto';

/**
 * Update evaluation profile request DTO
 * All fields optional except id cannot be changed
 */
export class UpdateEvaluationProfileDto extends PartialType(
    OmitType(CreateEvaluationProfileDto, ['id'] as const),
) {}
