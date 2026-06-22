import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  Recipe,
  EvaluationProfile,
  RecipeLoadRequest,
  RecipeLoadResponse,
  ActiveTriggerState,
} from './types/recipe.types';
import { ConfigService } from '../config/config.service';

@Injectable()
export class RecipeService {
  private readonly logger = new Logger(RecipeService.name);

  /** Currently active trigger state */
  private activeTrigger: ActiveTriggerState | null = null;

  /** Cache for loaded recipes */
  private recipeCache: Map<string, Recipe> = new Map();

  /** Cache for loaded evaluation profiles */
  private profileCache: Map<string, EvaluationProfile> = new Map();

  constructor(private readonly configService: ConfigService) {
    this.logger.log('RecipeService initialized');
  }

  /**
   * Load a recipe by ID from file system
   * Searches factory path first, then custom path
   */
  loadRecipe(recipeId: string): Recipe | null {
    // Check cache first
    if (this.recipeCache.has(recipeId)) {
      this.logger.debug(`Recipe ${recipeId} loaded from cache`);
      return this.recipeCache.get(recipeId)!;
    }

    const { factoryRecipesPath, customRecipesPath } = this.configService.recipe;

    // Try factory path first
    let recipe = this.loadRecipeFromPath(factoryRecipesPath, recipeId);
    if (!recipe && customRecipesPath) {
      // Try custom path
      recipe = this.loadRecipeFromPath(customRecipesPath, recipeId);
    }

    if (recipe) {
      // Load the evaluation profile
      const profile = this.loadEvaluationProfile(recipe.evaluationProfileId);
      if (profile) {
        recipe.evaluationProfile = profile;
      } else {
        this.logger.warn(
          `Evaluation profile ${recipe.evaluationProfileId} not found for recipe ${recipeId}`,
        );
      }
      this.recipeCache.set(recipeId, recipe);
    }

    return recipe;
  }

  /**
   * Load recipe from a specific path
   */
  private loadRecipeFromPath(
    basePath: string,
    recipeId: string,
  ): Recipe | null {
    const filePath = path.join(basePath, `${recipeId}.json`);

    if (!fs.existsSync(filePath)) {
      this.logger.debug(`Recipe file not found: ${filePath}`);
      return null;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const recipe = JSON.parse(content) as Recipe;
      this.logger.log(`Loaded recipe ${recipeId} from ${filePath}`);
      return recipe;
    } catch (error) {
      this.logger.error(
        `Error loading recipe ${recipeId} from ${filePath}: ${(error as Error).message}`,
      );
      return null;
    }
  }

  /**
   * Load an evaluation profile by ID
   */
  loadEvaluationProfile(profileId: string): EvaluationProfile | null {
    // Check cache first
    if (this.profileCache.has(profileId)) {
      this.logger.debug(`Profile ${profileId} loaded from cache`);
      return this.profileCache.get(profileId)!;
    }

    const { factoryProfilesPath, customProfilesPath } =
      this.configService.recipe;

    // Try factory path first
    let profile = this.loadProfileFromPath(factoryProfilesPath, profileId);
    if (!profile && customProfilesPath) {
      // Try custom path
      profile = this.loadProfileFromPath(customProfilesPath, profileId);
    }

    if (profile) {
      this.profileCache.set(profileId, profile);
    }

    return profile;
  }

  /**
   * Load evaluation profile from a specific path
   */
  private loadProfileFromPath(
    basePath: string,
    profileId: string,
  ): EvaluationProfile | null {
    const filePath = path.join(basePath, `${profileId}.json`);

    if (!fs.existsSync(filePath)) {
      this.logger.debug(`Profile file not found: ${filePath}`);
      return null;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const profile = JSON.parse(content) as EvaluationProfile;
      this.logger.log(
        `Loaded evaluation profile ${profileId} from ${filePath}`,
      );
      return profile;
    } catch (error) {
      this.logger.error(
        `Error loading profile ${profileId} from ${filePath}: ${(error as Error).message}`,
      );
      return null;
    }
  }

  /**
   * Handle recipe load request from PLC Hub
   * This is called via ZMQ REQ/REP pattern
   */
  handleRecipeLoadRequest(request: RecipeLoadRequest): RecipeLoadResponse {
    const { recipeId, triggerUid } = request;
    this.logger.log(
      `Recipe load request: recipeId=${recipeId}, triggerUid=${triggerUid}`,
    );

    const recipe = this.loadRecipe(recipeId);
    if (!recipe) {
      this.logger.error(`Recipe ${recipeId} not found`);
      return {
        status: 'error',
        triggerUid,
        error: `Recipe ${recipeId} not found`,
      };
    }

    if (!recipe.evaluationProfile) {
      this.logger.error(`Evaluation profile not found for recipe ${recipeId}`);
      return {
        status: 'error',
        triggerUid,
        error: `Evaluation profile not found for recipe ${recipeId}`,
      };
    }

    // Set the active trigger state
    this.setActiveTrigger(triggerUid, recipeId, recipe.evaluationProfile);

    return {
      status: 'ok',
      recipeId,
      triggerUid,
      sequenceName: recipe.sequenceName,
    };
  }

  /**
   * Set the active trigger state
   * This determines which evaluation profile to use for incoming images
   */
  setActiveTrigger(
    triggerUid: string,
    recipeId: string,
    evaluationProfile: EvaluationProfile,
  ): void {
    this.activeTrigger = {
      triggerUid,
      recipeId,
      evaluationProfile,
      activatedAt: Date.now(),
    };
    this.logger.log(
      `Active trigger set: uid=${triggerUid}, recipe=${recipeId}, profile=${evaluationProfile.id}`,
    );
  }

  /**
   * Get the current active trigger state
   */
  getActiveTrigger(): ActiveTriggerState | null {
    return this.activeTrigger;
  }

  /**
   * Check if a given triggerUid matches the current active trigger
   * Used for stale image discard
   */
  isCurrentTrigger(triggerUid: string): boolean {
    if (!this.activeTrigger) {
      return false;
    }
    return this.activeTrigger.triggerUid === triggerUid;
  }

  /**
   * Get the active evaluation profile
   */
  getActiveEvaluationProfile(): EvaluationProfile | null {
    return this.activeTrigger?.evaluationProfile || null;
  }

  /**
   * Clear the active trigger state
   */
  clearActiveTrigger(): void {
    this.activeTrigger = null;
    this.logger.log('Active trigger cleared');
  }

  /**
   * Clear all caches (useful for reloading updated files)
   */
  clearCaches(): void {
    this.recipeCache.clear();
    this.profileCache.clear();
    this.logger.log('Recipe and profile caches cleared');
  }
}
