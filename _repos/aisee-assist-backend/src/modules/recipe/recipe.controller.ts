import {
    Controller,
    Get,
    Post,
    Put,
    Delete,
    Body,
    Param,
    HttpCode,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import {
    ApiTags,
    ApiOperation,
    ApiResponse,
    ApiParam,
    ApiBody,
} from '@nestjs/swagger';
import { RecipeService } from './recipe.service';
import { RecipeDto } from './dto/recipe.dto';
import {
    CreateRecipeDto,
    CreateEvaluationProfileDto,
} from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { CloneRecipeDto } from './dto/clone-recipe.dto';
import { UpdateEvaluationProfileDto } from './dto/update-evaluation-profile.dto';
import { Recipe, EvaluationProfile } from './types/recipe.types';

@ApiTags('recipes')
@Controller('recipes')
export class RecipeController {
    private readonly logger = new Logger(RecipeController.name);

    constructor(private readonly recipeService: RecipeService) {}

    @Get()
    @ApiOperation({ summary: 'List all recipes (factory + custom)' })
    @ApiResponse({ status: 200, type: [RecipeDto] })
    getAllRecipes(): Recipe[] {
        return this.recipeService.getAllRecipes();
    }

    @Post()
    @ApiOperation({ summary: 'Create a new custom recipe' })
    @ApiBody({ type: CreateRecipeDto })
    @ApiResponse({ status: 201, type: RecipeDto })
    @ApiResponse({
        status: 400,
        description: 'Invalid input or referenced profile not found',
    })
    @ApiResponse({ status: 409, description: 'Recipe ID already exists' })
    @HttpCode(HttpStatus.CREATED)
    createRecipe(@Body() dto: CreateRecipeDto): Recipe {
        // TODO: Get username from auth context
        return this.recipeService.createRecipe(dto, 'admin');
    }

    // ============================================
    // Evaluation Profile Endpoints
    // IMPORTANT: These must be defined BEFORE :id routes
    // to prevent "evaluation-profiles" from being matched as an ID
    // ============================================

    @Get('evaluation-profiles')
    @ApiOperation({ summary: 'List all evaluation profiles' })
    @ApiResponse({ status: 200 })
    getAllEvaluationProfiles(): EvaluationProfile[] {
        return this.recipeService.getAllEvaluationProfiles();
    }

    @Post('evaluation-profiles')
    @ApiOperation({ summary: 'Create a new custom evaluation profile' })
    @ApiBody({ type: CreateEvaluationProfileDto })
    @ApiResponse({ status: 201, description: 'Profile created' })
    @ApiResponse({ status: 409, description: 'Profile ID already exists' })
    @HttpCode(HttpStatus.CREATED)
    createEvaluationProfile(
        @Body() dto: CreateEvaluationProfileDto,
    ): EvaluationProfile {
        // TODO: Get username from auth context
        return this.recipeService.createEvaluationProfile(dto, 'admin');
    }

    @Get('evaluation-profiles/:id')
    @ApiOperation({ summary: 'Get an evaluation profile by ID' })
    @ApiParam({ name: 'id', example: 'strict-quality' })
    @ApiResponse({ status: 200 })
    @ApiResponse({ status: 404, description: 'Profile not found' })
    getEvaluationProfileById(@Param('id') id: string): EvaluationProfile {
        return this.recipeService.getEvaluationProfileById(id);
    }

    @Put('evaluation-profiles/:id')
    @ApiOperation({ summary: 'Update a custom evaluation profile' })
    @ApiParam({ name: 'id', example: 'my-custom-profile' })
    @ApiBody({ type: UpdateEvaluationProfileDto })
    @ApiResponse({ status: 200, description: 'Profile updated' })
    @ApiResponse({
        status: 400,
        description: 'Cannot update factory profile',
    })
    @ApiResponse({ status: 404, description: 'Profile not found' })
    updateEvaluationProfile(
        @Param('id') id: string,
        @Body() dto: UpdateEvaluationProfileDto,
    ): EvaluationProfile {
        return this.recipeService.updateEvaluationProfile(id, dto);
    }

    @Delete('evaluation-profiles/:id')
    @ApiOperation({ summary: 'Delete a custom evaluation profile' })
    @ApiParam({ name: 'id', example: 'my-custom-profile' })
    @ApiResponse({ status: 204, description: 'Profile deleted' })
    @ApiResponse({
        status: 400,
        description: 'Cannot delete factory profile',
    })
    @ApiResponse({
        status: 409,
        description: 'Profile is referenced by recipes',
    })
    @HttpCode(HttpStatus.NO_CONTENT)
    deleteEvaluationProfile(@Param('id') id: string): void {
        this.recipeService.deleteEvaluationProfile(id);
    }

    @Get('active')
    @ApiOperation({ summary: 'Get the currently active recipe' })
    @ApiResponse({
        status: 200,
        type: RecipeDto,
        description: 'Active recipe or null',
    })
    getActiveRecipe(): Promise<Recipe | null> {
        return this.recipeService.getActiveRecipe();
    }

    @Post(':id/activate')
    @ApiOperation({
        summary: 'Activate a recipe — applies its thresholds to Redis',
    })
    @ApiParam({ name: 'id', example: '42' })
    @ApiResponse({ status: 200, type: RecipeDto })
    @ApiResponse({ status: 404, description: 'Recipe not found' })
    activateRecipe(@Param('id') id: string): Promise<Recipe> {
        return this.recipeService.activateRecipe(id);
    }

    @Post(':id/clone')
    @ApiOperation({ summary: 'Clone a recipe to create a custom version' })
    @ApiParam({ name: 'id', example: '42' })
    @ApiBody({ type: CloneRecipeDto })
    @ApiResponse({ status: 201, type: RecipeDto })
    @ApiResponse({ status: 404, description: 'Source recipe not found' })
    @ApiResponse({ status: 409, description: 'New ID already exists' })
    @HttpCode(HttpStatus.CREATED)
    cloneRecipe(@Param('id') id: string, @Body() dto: CloneRecipeDto): Recipe {
        // TODO: Get username from auth context
        return this.recipeService.cloneRecipe(id, dto, 'admin');
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a recipe by ID' })
    @ApiParam({ name: 'id', example: '42' })
    @ApiResponse({ status: 200, type: RecipeDto })
    @ApiResponse({ status: 404, description: 'Recipe not found' })
    getRecipeById(@Param('id') id: string): Recipe {
        return this.recipeService.getRecipeById(id);
    }

    @Put(':id')
    @ApiOperation({ summary: 'Update a custom recipe' })
    @ApiParam({ name: 'id', example: 'my-custom-recipe' })
    @ApiBody({ type: UpdateRecipeDto })
    @ApiResponse({ status: 200, type: RecipeDto })
    @ApiResponse({
        status: 400,
        description: 'Cannot update factory recipe',
    })
    @ApiResponse({ status: 404, description: 'Recipe not found' })
    updateRecipe(
        @Param('id') id: string,
        @Body() dto: UpdateRecipeDto,
    ): Recipe {
        return this.recipeService.updateRecipe(id, dto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a custom recipe' })
    @ApiParam({ name: 'id', example: 'my-custom-recipe' })
    @ApiResponse({ status: 204, description: 'Recipe deleted' })
    @ApiResponse({
        status: 400,
        description: 'Cannot delete factory or active recipe',
    })
    @ApiResponse({ status: 404, description: 'Recipe not found' })
    @HttpCode(HttpStatus.NO_CONTENT)
    deleteRecipe(@Param('id') id: string): void {
        this.recipeService.deleteRecipe(id);
    }
}
