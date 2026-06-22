/**
 * Recipe source type
 * - factory: Certified, read-only, immutable recipes shipped with the system
 * - custom: User-created, editable recipes stored in writable volume
 */
export type RecipeSource = 'factory' | 'custom';

/**
 * Label evaluation rules for determining OK/NOK result
 */
export interface LabelRules {
  /** Labels that indicate defects (trigger NOK when detected above threshold) */
  nokLabels: string[];

  /** Per-label confidence thresholds (overrides defaultThreshold) */
  labelThresholds?: Record<string, number>;

  /** Default threshold for labels not in labelThresholds (0-1) */
  defaultThreshold: number;
}

/**
 * Evaluation Profile - defines how to evaluate AI results
 */
export interface EvaluationProfile {
  id: string;
  name: string;
  description?: string;
  source: RecipeSource;
  isLocked: boolean;
  labelRules: LabelRules;
}

/**
 * Recipe - wrapper linking PLC trigger/job-ID to profiles
 */
export interface Recipe {
  /** Unique string ID: "42" or "maxion-black-v1" */
  id: string;

  /** Display name: "Maxion Black Rim" */
  name: string;

  /** Optional description */
  description?: string;

  /** Type A (factory/certified) vs Type B (custom/user) */
  source: RecipeSource;

  /** true for factory, false for custom */
  isLocked: boolean;

  /** Sequence name for camera acquisition */
  sequenceName: string;

  /** Reference to evaluation profile ID */
  evaluationProfileId: string;

  /** ISO timestamp */
  createdAt: string;

  /** ISO timestamp */
  updatedAt: string;

  /** Username (for custom recipes) */
  createdBy?: string;
}

/**
 * Create recipe request DTO
 */
export interface CreateRecipeRequest {
  id: string;
  name: string;
  description?: string;
  sequenceName: string;
  evaluationProfileId: string;
}

/**
 * Update recipe request DTO
 */
export interface UpdateRecipeRequest {
  name?: string;
  description?: string;
  sequenceName?: string;
  evaluationProfileId?: string;
}

/**
 * Clone recipe request DTO
 */
export interface CloneRecipeRequest {
  newId: string;
  newName: string;
  description?: string;
}

/**
 * Create evaluation profile request DTO
 */
export interface CreateEvaluationProfileRequest {
  id: string;
  name: string;
  description?: string;
  labelRules: LabelRules;
}

/**
 * Update evaluation profile request DTO
 */
export interface UpdateEvaluationProfileRequest {
  name?: string;
  description?: string;
  labelRules?: Partial<LabelRules>;
}
