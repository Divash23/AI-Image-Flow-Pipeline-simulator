/**
 * Recipe and Evaluation Profile types for Post-Processor
 * These types match the Backend schema for consistency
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
 * Evaluation profile defines how to evaluate inspection results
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
 * Recipe definition linking acquisition and evaluation profiles
 */
export interface Recipe {
  id: string;
  name: string;
  description?: string;
  source: RecipeSource;
  isLocked: boolean;

  /** Sequence name for camera acquisition (used by Camera Orchestrator) */
  sequenceName: string;

  /** Reference to evaluation profile (used by Post-Processor) */
  evaluationProfileId: string;

  /** Inline evaluation profile (loaded from reference) */
  evaluationProfile?: EvaluationProfile;

  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

/**
 * Request to load a recipe (received via ZMQ REQ/REP)
 */
export interface RecipeLoadRequest {
  recipeId: string;
  triggerUid: string;
}

/**
 * Response after loading a recipe
 */
export interface RecipeLoadResponse {
  status: 'ok' | 'error';
  recipeId?: string;
  triggerUid?: string;
  sequenceName?: string;
  error?: string;
}

/**
 * Active trigger state for tracking current inspection
 */
export interface ActiveTriggerState {
  triggerUid: string;
  recipeId: string;
  evaluationProfile: EvaluationProfile;
  activatedAt: number;
}
