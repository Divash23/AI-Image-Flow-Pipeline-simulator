import {
    Injectable,
    Logger,
    NotFoundException,
    BadRequestException,
    ConflictException,
} from '@nestjs/common';
import {
    readdirSync,
    readFileSync,
    writeFileSync,
    unlinkSync,
    existsSync,
    mkdirSync,
} from 'fs';
import { join, extname } from 'path';
import { Recipe, EvaluationProfile } from './types/recipe.types';
import {
    CreateRecipeDto,
    CreateEvaluationProfileDto,
} from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { CloneRecipeDto } from './dto/clone-recipe.dto';
import { UpdateEvaluationProfileDto } from './dto/update-evaluation-profile.dto';
import { RedisService } from '../redis/redis.service';

const REDIS_KEY_ACTIVE_RECIPE = 'recipe:active';

interface ActiveRecipeData {
    recipeId: string;
    evaluationProfileId: string;
    activatedAt: string;
    evaluationProfile: EvaluationProfile;
}

@Injectable()
export class RecipeService {
    private readonly logger = new Logger(RecipeService.name);

    // Recipe paths
    private readonly recipesFactoryPath =
        process.env.RECIPES_FACTORY_PATH || '/data/recipes/factory';
    private readonly recipesCustomPath =
        process.env.RECIPES_CUSTOM_PATH || '/data/recipes/custom';

    // Evaluation profile paths
    private readonly profilesFactoryPath =
        process.env.EVAL_PROFILES_FACTORY_PATH || '/data/profiles/factory';
    private readonly profilesCustomPath =
        process.env.EVAL_PROFILES_CUSTOM_PATH || '/data/profiles/custom';

    constructor(private readonly redisService: RedisService) {
        // Ensure custom directories exist
        this.ensureDirectoryExists(this.recipesCustomPath);
        this.ensureDirectoryExists(this.profilesCustomPath);
    }

    private ensureDirectoryExists(dirPath: string): void {
        if (!existsSync(dirPath)) {
            this.logger.log(`Creating directory: ${dirPath}`);
            mkdirSync(dirPath, { recursive: true });
        }
    }

    // ============================================
    // Recipe CRUD Operations
    // ============================================

    /**
     * Get all recipes (merged factory + custom)
     */
    getAllRecipes(): Recipe[] {
        const recipes: Recipe[] = [];

        // Load factory recipes
        recipes.push(...this.loadRecipesFromDirectory(this.recipesFactoryPath));

        // Load custom recipes
        recipes.push(...this.loadRecipesFromDirectory(this.recipesCustomPath));

        // Sort: active first, then factory, then custom
        return recipes.sort((a, b) => {
            if (a.source === 'factory' && b.source === 'custom') return -1;
            if (a.source === 'custom' && b.source === 'factory') return 1;
            return a.name.localeCompare(b.name);
        });
    }

    /**
     * Get a recipe by ID
     */
    getRecipeById(id: string): Recipe {
        // Try factory first, then custom
        const factoryPath = join(this.recipesFactoryPath, `${id}.json`);
        const customPath = join(this.recipesCustomPath, `${id}.json`);

        if (existsSync(factoryPath)) {
            return this.loadRecipeFile(factoryPath, id);
        }

        if (existsSync(customPath)) {
            return this.loadRecipeFile(customPath, id);
        }

        throw new NotFoundException(`Recipe with ID "${id}" not found`);
    }

    /**
     * Create a new custom recipe
     */
    createRecipe(dto: CreateRecipeDto, createdBy?: string): Recipe {
        // Check ID uniqueness across both factory and custom
        if (this.recipeExists(dto.id)) {
            throw new ConflictException(`Recipe ID "${dto.id}" already exists`);
        }

        // Validate evaluation profile exists
        if (!this.evaluationProfileExists(dto.evaluationProfileId)) {
            throw new BadRequestException(
                `Evaluation profile "${dto.evaluationProfileId}" not found`,
            );
        }

        const now = new Date().toISOString();
        const recipe: Recipe = {
            id: dto.id,
            name: dto.name,
            description: dto.description,
            source: 'custom',
            isLocked: false,
            sequenceName: dto.sequenceName,
            evaluationProfileId: dto.evaluationProfileId,
            createdAt: now,
            updatedAt: now,
            createdBy,
        };

        const filePath = join(this.recipesCustomPath, `${dto.id}.json`);
        writeFileSync(filePath, JSON.stringify(recipe, null, 2));

        this.logger.log(`Created custom recipe: ${dto.id}`);
        return recipe;
    }

    /**
     * Update a custom recipe
     */
    updateRecipe(id: string, dto: UpdateRecipeDto): Recipe {
        const existing = this.getRecipeById(id);

        if (existing.isLocked) {
            throw new BadRequestException(
                `Cannot update factory recipe "${id}". Clone it to create a custom version.`,
            );
        }

        // Validate evaluation profile if being changed
        if (
            dto.evaluationProfileId &&
            !this.evaluationProfileExists(dto.evaluationProfileId)
        ) {
            throw new BadRequestException(
                `Evaluation profile "${dto.evaluationProfileId}" not found`,
            );
        }

        const updated: Recipe = {
            ...existing,
            ...dto,
            updatedAt: new Date().toISOString(),
        };

        const filePath = join(this.recipesCustomPath, `${id}.json`);
        writeFileSync(filePath, JSON.stringify(updated, null, 2));

        this.logger.log(`Updated recipe: ${id}`);
        return updated;
    }

    /**
     * Delete a custom recipe
     */
    deleteRecipe(id: string): void {
        const existing = this.getRecipeById(id);

        if (existing.isLocked) {
            throw new BadRequestException(
                `Cannot delete factory recipe "${id}"`,
            );
        }

        const filePath = join(this.recipesCustomPath, `${id}.json`);
        if (!existsSync(filePath)) {
            throw new NotFoundException(`Custom recipe "${id}" not found`);
        }

        unlinkSync(filePath);
        this.logger.log(`Deleted recipe: ${id}`);
    }

    /**
     * Clone a recipe to create a custom version
     */
    cloneRecipe(id: string, dto: CloneRecipeDto, createdBy?: string): Recipe {
        const source = this.getRecipeById(id);

        // Check new ID doesn't exist
        if (this.recipeExists(dto.newId)) {
            throw new ConflictException(
                `Recipe ID "${dto.newId}" already exists`,
            );
        }

        const now = new Date().toISOString();
        const cloned: Recipe = {
            id: dto.newId,
            name: dto.newName,
            description: dto.description || source.description,
            source: 'custom',
            isLocked: false,
            sequenceName: source.sequenceName,
            evaluationProfileId: source.evaluationProfileId,
            createdAt: now,
            updatedAt: now,
            createdBy,
        };

        const filePath = join(this.recipesCustomPath, `${dto.newId}.json`);
        writeFileSync(filePath, JSON.stringify(cloned, null, 2));

        this.logger.log(`Cloned recipe ${id} to ${dto.newId}`);
        return cloned;
    }

    // ============================================
    // Evaluation Profile Operations
    // ============================================

    /**
     * Get all evaluation profiles
     */
    getAllEvaluationProfiles(): EvaluationProfile[] {
        const profiles: EvaluationProfile[] = [];

        profiles.push(
            ...this.loadProfilesFromDirectory(this.profilesFactoryPath),
        );
        profiles.push(
            ...this.loadProfilesFromDirectory(this.profilesCustomPath),
        );

        return profiles.sort((a, b) => {
            if (a.source === 'factory' && b.source === 'custom') return -1;
            if (a.source === 'custom' && b.source === 'factory') return 1;
            return a.name.localeCompare(b.name);
        });
    }

    /**
     * Get an evaluation profile by ID
     */
    getEvaluationProfileById(id: string): EvaluationProfile {
        const factoryPath = join(this.profilesFactoryPath, `${id}.json`);
        const customPath = join(this.profilesCustomPath, `${id}.json`);

        if (existsSync(factoryPath)) {
            return this.loadProfileFile(factoryPath, id);
        }

        if (existsSync(customPath)) {
            return this.loadProfileFile(customPath, id);
        }

        throw new NotFoundException(
            `Evaluation profile with ID "${id}" not found`,
        );
    }

    /**
     * Create a new custom evaluation profile
     */
    createEvaluationProfile(
        dto: CreateEvaluationProfileDto,
        _createdBy?: string,
    ): EvaluationProfile {
        // Check ID uniqueness across both factory and custom
        if (this.evaluationProfileExists(dto.id)) {
            throw new ConflictException(
                `Evaluation profile ID "${dto.id}" already exists`,
            );
        }

        const profile: EvaluationProfile = {
            id: dto.id,
            name: dto.name,
            description: dto.description,
            source: 'custom',
            isLocked: false,
            labelRules: {
                nokLabels: dto.labelRules.nokLabels,
                labelThresholds: dto.labelRules.labelThresholds,
                defaultThreshold: dto.labelRules.defaultThreshold,
            },
        };

        const filePath = join(this.profilesCustomPath, `${dto.id}.json`);
        writeFileSync(filePath, JSON.stringify(profile, null, 2));

        this.logger.log(`Created custom evaluation profile: ${dto.id}`);
        return profile;
    }

    /**
     * Update a custom evaluation profile
     */
    updateEvaluationProfile(
        id: string,
        dto: UpdateEvaluationProfileDto,
    ): EvaluationProfile {
        const existing = this.getEvaluationProfileById(id);

        if (existing.isLocked) {
            throw new BadRequestException(
                `Cannot update factory evaluation profile "${id}". Clone it to create a custom version.`,
            );
        }

        const updated: EvaluationProfile = {
            ...existing,
            name: dto.name ?? existing.name,
            description: dto.description ?? existing.description,
            labelRules: dto.labelRules
                ? {
                      nokLabels:
                          dto.labelRules.nokLabels ??
                          existing.labelRules.nokLabels,
                      labelThresholds:
                          dto.labelRules.labelThresholds ??
                          existing.labelRules.labelThresholds,
                      defaultThreshold:
                          dto.labelRules.defaultThreshold ??
                          existing.labelRules.defaultThreshold,
                  }
                : existing.labelRules,
        };

        const filePath = join(this.profilesCustomPath, `${id}.json`);
        writeFileSync(filePath, JSON.stringify(updated, null, 2));

        this.logger.log(`Updated evaluation profile: ${id}`);
        return updated;
    }

    /**
     * Delete an evaluation profile (custom only)
     */
    deleteEvaluationProfile(id: string): void {
        const existing = this.getEvaluationProfileById(id);

        if (existing.isLocked) {
            throw new BadRequestException(
                `Cannot delete factory evaluation profile "${id}"`,
            );
        }

        // Check if any recipes reference this profile
        const referencingRecipes = this.getAllRecipes().filter(
            r => r.evaluationProfileId === id,
        );
        if (referencingRecipes.length > 0) {
            throw new ConflictException(
                `Cannot delete: profile is referenced by recipes: ${referencingRecipes.map(r => r.id).join(', ')}`,
            );
        }

        const filePath = join(this.profilesCustomPath, `${id}.json`);
        if (!existsSync(filePath)) {
            throw new NotFoundException(
                `Custom evaluation profile "${id}" not found`,
            );
        }

        unlinkSync(filePath);
        this.logger.log(`Deleted evaluation profile: ${id}`);
    }

    // ============================================
    // Recipe Activation
    // ============================================

    /**
     * Activate a recipe by writing its evaluation profile thresholds to Redis.
     * This allows manual uploads to use the correct thresholds without PLC involvement.
     */
    async activateRecipe(id: string): Promise<Recipe> {
        const recipe = this.getRecipeById(id);
        const profile = this.getEvaluationProfileById(
            recipe.evaluationProfileId,
        );

        const activeRecipeData: ActiveRecipeData = {
            recipeId: recipe.id,
            evaluationProfileId: recipe.evaluationProfileId,
            activatedAt: new Date().toISOString(),
            evaluationProfile: profile,
        };
        await this.redisService.set(
            REDIS_KEY_ACTIVE_RECIPE,
            JSON.stringify(activeRecipeData),
        );

        this.logger.log(
            `Activated recipe: ${recipe.id} (profile: ${recipe.evaluationProfileId})`,
        );
        return recipe;
    }

    /**
     * Get the currently active recipe from Redis.
     * Returns null if no recipe has been activated via the frontend.
     */
    async getActiveRecipe(): Promise<Recipe | null> {
        const raw = await this.redisService.get(REDIS_KEY_ACTIVE_RECIPE);
        if (!raw) return null;

        try {
            const data = JSON.parse(raw) as ActiveRecipeData;
            return this.getRecipeById(data.recipeId);
        } catch {
            // Recipe may have been deleted after activation, or JSON is invalid
            this.logger.warn(
                'Active recipe from Redis not found or invalid, clearing',
            );
            await this.redisService.del(REDIS_KEY_ACTIVE_RECIPE);
            return null;
        }
    }

    // ============================================
    // Helper Methods
    // ============================================

    private recipeExists(id: string): boolean {
        const factoryPath = join(this.recipesFactoryPath, `${id}.json`);
        const customPath = join(this.recipesCustomPath, `${id}.json`);
        return existsSync(factoryPath) || existsSync(customPath);
    }

    private evaluationProfileExists(id: string): boolean {
        const factoryPath = join(this.profilesFactoryPath, `${id}.json`);
        const customPath = join(this.profilesCustomPath, `${id}.json`);
        return existsSync(factoryPath) || existsSync(customPath);
    }

    private loadRecipesFromDirectory(dirPath: string): Recipe[] {
        const recipes: Recipe[] = [];

        if (!existsSync(dirPath)) {
            return recipes;
        }

        try {
            const files = readdirSync(dirPath);
            for (const file of files) {
                if (extname(file).toLowerCase() === '.json') {
                    try {
                        const filePath = join(dirPath, file);
                        const id = file.replace('.json', '');
                        recipes.push(this.loadRecipeFile(filePath, id));
                    } catch (error) {
                        this.logger.warn(
                            `Failed to parse recipe file ${file}: ${(error as Error).message}`,
                        );
                    }
                }
            }
        } catch (error) {
            this.logger.error(
                `Failed to read recipes directory ${dirPath}: ${(error as Error).message}`,
            );
        }

        return recipes;
    }

    private loadRecipeFile(filePath: string, id: string): Recipe {
        const content = readFileSync(filePath, 'utf8');
        const recipe = JSON.parse(content) as Recipe;
        // Ensure ID matches filename
        recipe.id = id;
        return recipe;
    }

    private loadProfilesFromDirectory(dirPath: string): EvaluationProfile[] {
        const profiles: EvaluationProfile[] = [];

        if (!existsSync(dirPath)) {
            return profiles;
        }

        try {
            const files = readdirSync(dirPath);
            for (const file of files) {
                if (extname(file).toLowerCase() === '.json') {
                    try {
                        const filePath = join(dirPath, file);
                        const id = file.replace('.json', '');
                        profiles.push(this.loadProfileFile(filePath, id));
                    } catch (error) {
                        this.logger.warn(
                            `Failed to parse profile file ${file}: ${(error as Error).message}`,
                        );
                    }
                }
            }
        } catch (error) {
            this.logger.error(
                `Failed to read profiles directory ${dirPath}: ${(error as Error).message}`,
            );
        }

        return profiles;
    }

    private loadProfileFile(filePath: string, id: string): EvaluationProfile {
        const content = readFileSync(filePath, 'utf8');
        const profile = JSON.parse(content) as EvaluationProfile;
        profile.id = id;
        return profile;
    }
}
