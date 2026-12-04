/**
 * Worker environment bindings.
 *
 * Secrets are set via `wrangler secret put <NAME>` and read from
 * `c.env` in Hono handlers.
 */
export interface Env {
  // Core infrastructure
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  /**
   * Supabase publishable (anon) key. Client-safe. REQUIRED: the authorize consent page uses it.
   */
  SUPABASE_PUBLIC_KEY: string;
  // LLM providers
  OPENAI_API_KEY: string;
  ANTHROPIC_API_KEY?: string;

  // Email
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;

  // OAuth providers
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;

  // Cowork integration
  COWORK_API_KEY?: string;

  // Deployment context
  APP_URL?: string;
  ENVIRONMENT?: "development" | "staging" | "production";
}
