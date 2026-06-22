/**
 * HTTP adapter endpoint path constants
 */

/**
 * Base path for HTTP adapter endpoints
 * Default: '/api/http'
 * Configurable via HUB_HTTP_ADAPTER_BASE_PATH
 */
export const BASE_PATH = '/api/http';

/**
 * Outbound signal endpoint paths (Hub → PLC)
 * GET endpoints for reading signals
 */
export const OUTBOUND_ENDPOINTS = {
    /** Get all outbound signals */
    ALL_SIGNALS: '/signals',
    /** Get system signals */
    SYSTEM: '/signals/system',
    /** Get inspection signals */
    INSPECTION: '/signals/inspection',
    /** Get result signals */
    RESULT: '/signals/result',
    /** Get specific signal by path */
    SIGNAL: '/signals/:category/:signal',
} as const;

/**
 * Inbound signal endpoint paths (PLC → Hub)
 * POST endpoints for writing signals
 */
export const INBOUND_ENDPOINTS = {
    /** Unified inbound signal endpoint */
    INBOUND: '/signals/inbound',
} as const;

/**
 * Signal path mappings for HTTP endpoints
 * Maps HTTP path segments to internal signal paths
 */
export const SIGNAL_PATH_MAP = {
    // Outbound paths
    'system.state': 'system.state',
    'system.heartbeat': 'system.heartbeat',
    'system.warnings': 'system.warnings',
    'system.errorCode': 'system.errorCode',
    'inspection.captureComplete': 'inspection.captureComplete',
    'result.componentId': 'result.componentId',
    'result.overallState': 'result.overallState',
    'result.totalProcessingTime': 'result.totalProcessingTime',
    'result.imageCount': 'result.imageCount',
    'result.defectCount': 'result.defectCount',
    'result.features': 'result.features',
    // Inbound paths
    'control.trigger': 'control.trigger',
    'control.reset': 'control.reset',
    'job.recipeId': 'job.recipeId',
} as const;

/**
 * Valid inbound signal paths
 */
export const VALID_INBOUND_PATHS = ['control.trigger', 'control.reset', 'job.recipeId'] as const;
