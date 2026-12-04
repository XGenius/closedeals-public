/**
 * Shared TypeScript types used across client and server
 */

// ============================================================================
// LLM Types
// ============================================================================

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface LLMCompletionRequest {
  model?: string;
  system?: string;
  messages: LLMMessage[];
  max_tokens?: number;
  temperature?: number;
}

export interface LLMCompletionResponse {
  content: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
  model: string;
}

export type LLMProvider = 'anthropic' | 'openai' | 'runpod';

// ============================================================================
// Scraper Types
// ============================================================================

export interface ScrapedPage {
  url: string;
  title: string;
  content: string;
  wordCount: number;
}

export interface ScrapeResult {
  success: boolean;
  pages: ScrapedPage[];
  errorMessage?: string;
  pagesVisited: number;
  totalBytes: number;
}

// ============================================================================
// Job Types
// ============================================================================

export type JobStatus = 'pending' | 'queued' | 'started' | 'completed' | 'failed';

export type JobType = 'llm' | 'scrape' | 'email' | 'custom';

export interface JobInput {
  [key: string]: unknown;
}

export interface JobResult {
  [key: string]: unknown;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============================================================================
// User Types
// ============================================================================

export type OrganizationRole = 'owner' | 'admin' | 'member';

export interface UserWithRole {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  role: OrganizationRole;
}

// ============================================================================
// Webhook Types
// ============================================================================

export interface WebhookPayload {
  type: string;
  data: Record<string, unknown>;
  timestamp: string;
}
