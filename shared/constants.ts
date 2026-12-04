/**
 * Shared constants used across the application
 */

// ============================================================================
// Application Info
// ============================================================================

export const APP_NAME = 'Starter App';
export const APP_DESCRIPTION = 'Production-ready starter template with fire-and-forget architecture';

// ============================================================================
// Pipeline Status Constants
// ============================================================================

export const PIPELINE_STATUSES = ['pending', 'queued', 'started', 'completed', 'failed'] as const;
export type PipelineStatus = typeof PIPELINE_STATUSES[number];

// ============================================================================
// Job Processing
// ============================================================================

export const DEFAULT_MAX_RETRIES = 3;
export const DEFAULT_BATCH_SIZE = 10;
export const JOB_EXPIRY_HOURS = 24;

// ============================================================================
// Rate Limiting
// ============================================================================

export const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
export const RATE_LIMIT_MAX_REQUESTS = 100;

// ============================================================================
// Pagination
// ============================================================================

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// ============================================================================
// Timeouts (in milliseconds)
// ============================================================================

export const LLM_TIMEOUT_MS = 120000; // 2 minutes
export const SCRAPE_TIMEOUT_MS = 60000; // 1 minute
export const WEBHOOK_TIMEOUT_MS = 30000; // 30 seconds

// ============================================================================
// LLM Providers
// ============================================================================

export const LLM_PROVIDERS = ['anthropic', 'openai', 'runpod'] as const;
export type LLMProviderType = typeof LLM_PROVIDERS[number];

