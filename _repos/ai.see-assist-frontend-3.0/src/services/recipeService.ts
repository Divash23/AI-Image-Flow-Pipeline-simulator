import axios from 'axios';
import { useConfigStore } from '../store/configStore';
import {
  Recipe,
  EvaluationProfile,
  CreateRecipeRequest,
  UpdateRecipeRequest,
  CloneRecipeRequest,
  CreateEvaluationProfileRequest,
  UpdateEvaluationProfileRequest,
} from '../types/recipe';

export class RecipeService {
  // ============================================
  // Recipe Operations
  // ============================================

  /**
   * Get all recipes (factory + custom)
   */
  static async getAllRecipes(): Promise<Recipe[]> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<Recipe[]>(`${backendUrl}/recipes`);
      return response.data;
    } catch (error) {
      console.error('Failed to fetch recipes:', error);
      throw error;
    }
  }

  /**
   * Get a recipe by ID
   */
  static async getRecipeById(id: string): Promise<Recipe> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<Recipe>(`${backendUrl}/recipes/${id}`);
      return response.data;
    } catch (error) {
      console.error(`Failed to fetch recipe ${id}:`, error);
      throw error;
    }
  }

  /**
   * Create a new custom recipe
   */
  static async createRecipe(dto: CreateRecipeRequest): Promise<Recipe> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.post<Recipe>(`${backendUrl}/recipes`, dto);
      return response.data;
    } catch (error) {
      console.error('Failed to create recipe:', error);
      throw error;
    }
  }

  /**
   * Update a custom recipe
   */
  static async updateRecipe(
    id: string,
    dto: UpdateRecipeRequest
  ): Promise<Recipe> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.put<Recipe>(
        `${backendUrl}/recipes/${id}`,
        dto
      );
      return response.data;
    } catch (error) {
      console.error(`Failed to update recipe ${id}:`, error);
      throw error;
    }
  }

  /**
   * Delete a custom recipe
   */
  static async deleteRecipe(id: string): Promise<void> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      await axios.delete(`${backendUrl}/recipes/${id}`);
    } catch (error) {
      console.error(`Failed to delete recipe ${id}:`, error);
      throw error;
    }
  }

  /**
   * Clone a recipe to create a custom version
   */
  static async cloneRecipe(
    id: string,
    dto: CloneRecipeRequest
  ): Promise<Recipe> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.post<Recipe>(
        `${backendUrl}/recipes/${id}/clone`,
        dto
      );
      return response.data;
    } catch (error) {
      console.error(`Failed to clone recipe ${id}:`, error);
      throw error;
    }
  }

  // ============================================
  // Evaluation Profile Operations
  // ============================================

  /**
   * Get all evaluation profiles
   */
  static async getAllEvaluationProfiles(): Promise<EvaluationProfile[]> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<EvaluationProfile[]>(
        `${backendUrl}/recipes/evaluation-profiles`
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch evaluation profiles:', error);
      throw error;
    }
  }

  /**
   * Get an evaluation profile by ID
   */
  static async getEvaluationProfileById(
    id: string
  ): Promise<EvaluationProfile> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<EvaluationProfile>(
        `${backendUrl}/recipes/evaluation-profiles/${id}`
      );
      return response.data;
    } catch (error) {
      console.error(`Failed to fetch evaluation profile ${id}:`, error);
      throw error;
    }
  }

  /**
   * Create a new custom evaluation profile
   */
  static async createEvaluationProfile(
    dto: CreateEvaluationProfileRequest
  ): Promise<EvaluationProfile> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.post<EvaluationProfile>(
        `${backendUrl}/recipes/evaluation-profiles`,
        dto
      );
      return response.data;
    } catch (error) {
      console.error('Failed to create evaluation profile:', error);
      throw error;
    }
  }

  /**
   * Update a custom evaluation profile
   */
  static async updateEvaluationProfile(
    id: string,
    dto: UpdateEvaluationProfileRequest
  ): Promise<EvaluationProfile> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.put<EvaluationProfile>(
        `${backendUrl}/recipes/evaluation-profiles/${id}`,
        dto
      );
      return response.data;
    } catch (error) {
      console.error(`Failed to update evaluation profile ${id}:`, error);
      throw error;
    }
  }

  /**
   * Delete a custom evaluation profile
   */
  static async deleteEvaluationProfile(id: string): Promise<void> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      await axios.delete(`${backendUrl}/recipes/evaluation-profiles/${id}`);
    } catch (error) {
      console.error(`Failed to delete evaluation profile ${id}:`, error);
      throw error;
    }
  }

  // ============================================
  // Recipe Activation
  // ============================================

  /**
   * Activate a recipe — writes its thresholds to Redis for manual uploads
   */
  static async activateRecipe(id: string): Promise<Recipe> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.post<Recipe>(
        `${backendUrl}/recipes/${id}/activate`
      );
      return response.data;
    } catch (error) {
      console.error(`Failed to activate recipe ${id}:`, error);
      throw error;
    }
  }

  /**
   * Get the currently active recipe (activated from frontend)
   * Returns null if no recipe has been activated
   */
  static async getActiveRecipe(): Promise<Recipe | null> {
    try {
      const backendUrl = await useConfigStore.getState().getBackendUrl();
      const response = await axios.get<Recipe | null>(
        `${backendUrl}/recipes/active`
      );
      return response.data;
    } catch (error) {
      console.error('Failed to fetch active recipe:', error);
      throw error;
    }
  }
}
