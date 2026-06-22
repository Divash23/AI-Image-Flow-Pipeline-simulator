import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RecipeService } from '../services/recipeService';
import {
  CreateRecipeRequest,
  UpdateRecipeRequest,
  CloneRecipeRequest,
  CreateEvaluationProfileRequest,
  UpdateEvaluationProfileRequest,
} from '../types/recipe';

// Query key factory
export const recipeKeys = {
  all: ['recipes'] as const,
  list: () => [...recipeKeys.all, 'list'] as const,
  detail: (id: string) => [...recipeKeys.all, 'detail', id] as const,
  profiles: () => [...recipeKeys.all, 'profiles'] as const,
  profileDetail: (id: string) => [...recipeKeys.all, 'profile', id] as const,
  active: () => [...recipeKeys.all, 'active'] as const,
};

// ============================================
// Recipe Query Hooks
// ============================================

/**
 * Get all recipes
 */
export const useRecipes = () => {
  return useQuery({
    queryKey: recipeKeys.list(),
    queryFn: () => RecipeService.getAllRecipes(),
    refetchOnWindowFocus: false,
  });
};

/**
 * Get a single recipe by ID
 */
export const useRecipe = (id: string) => {
  return useQuery({
    queryKey: recipeKeys.detail(id),
    queryFn: () => RecipeService.getRecipeById(id),
    enabled: !!id,
    refetchOnWindowFocus: false,
  });
};

// ============================================
// Recipe Mutation Hooks
// ============================================

/**
 * Create a new custom recipe
 */
export const useCreateRecipe = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateRecipeRequest) => RecipeService.createRecipe(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.list() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

/**
 * Update a custom recipe
 */
export const useUpdateRecipe = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateRecipeRequest }) =>
      RecipeService.updateRecipe(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.list() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

/**
 * Delete a custom recipe
 */
export const useDeleteRecipe = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => RecipeService.deleteRecipe(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.list() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

/**
 * Clone a recipe
 */
export const useCloneRecipe = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: CloneRecipeRequest }) =>
      RecipeService.cloneRecipe(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.list() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

// ============================================
// Recipe Activation Hooks
// ============================================

/**
 * Get the currently active recipe
 */
export const useActiveRecipe = () => {
  return useQuery({
    queryKey: recipeKeys.active(),
    queryFn: () => RecipeService.getActiveRecipe(),
    refetchOnWindowFocus: false,
  });
};

/**
 * Activate a recipe
 */
export const useActivateRecipe = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => RecipeService.activateRecipe(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.active() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

// ============================================
// Evaluation Profile Query Hooks
// ============================================

/**
 * Get all evaluation profiles
 */
export const useEvaluationProfiles = () => {
  return useQuery({
    queryKey: recipeKeys.profiles(),
    queryFn: () => RecipeService.getAllEvaluationProfiles(),
    refetchOnWindowFocus: false,
  });
};

/**
 * Get a single evaluation profile by ID
 */
export const useEvaluationProfile = (id: string) => {
  return useQuery({
    queryKey: recipeKeys.profileDetail(id),
    queryFn: () => RecipeService.getEvaluationProfileById(id),
    enabled: !!id,
    refetchOnWindowFocus: false,
  });
};

// ============================================
// Evaluation Profile Mutation Hooks
// ============================================

/**
 * Create a new evaluation profile
 */
export const useCreateEvaluationProfile = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateEvaluationProfileRequest) =>
      RecipeService.createEvaluationProfile(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.profiles() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

/**
 * Update an evaluation profile
 */
export const useUpdateEvaluationProfile = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: string;
      dto: UpdateEvaluationProfileRequest;
    }) => RecipeService.updateEvaluationProfile(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.profiles() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};

/**
 * Delete an evaluation profile
 */
export const useDeleteEvaluationProfile = (callbacks?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => RecipeService.deleteEvaluationProfile(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: recipeKeys.profiles() });
      callbacks?.onSuccess?.();
    },
    onError: callbacks?.onError,
  });
};
