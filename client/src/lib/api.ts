import { getSupabaseClient } from "./supabase";

/**
 * Structured API error that carries the HTTP status code alongside the server's
 * error message. Using a typed error class lets call sites branch on status
 * (e.g. 403 vs 409/410) instead of matching against arbitrary string keywords.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Authenticated fetch wrapper.
 * Automatically attaches the Supabase JWT as a Bearer token.
 * Throws ApiError (with the HTTP status) on non-ok responses so callers can
 * branch on status codes rather than string-matching error messages.
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const supabase = getSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Not authenticated");
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.access_token}`,
    ...(options.headers as Record<string, string>),
  };

  // Only set Content-Type for non-FormData bodies
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
  const fullUrl = path.startsWith("http") ? path : `${baseUrl}${path}`;
  const res = await fetch(fullUrl, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(body.error || `API error: ${res.status}`, res.status);
  }

  return res.json();
}

// ============================================================================
// SETTINGS
// ============================================================================

export interface UserSettings {
  id: string;
  userId: string;
  webhookToken: string;
  llmProvider: string | null;
  scraperProvider: string | null;
  timezone: string;
  updatedAt: string;
  // Merged from user profile
  coldThresholdDays: number;
  staleDealThresholdDays: number;
}

export const settingsApi = {
  get: () => apiFetch<UserSettings>("/api/settings"),
  update: (data: Partial<UserSettings>) =>
    apiFetch<UserSettings>("/api/settings", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
};

// ============================================================================
// EMAIL EXCLUSIONS
// ============================================================================

export interface EmailExclusion {
  id: string;
  userId: string;
  domain: string | null;
  email: string | null;
  reason: string | null;
  createdAt: string;
}

export const exclusionsApi = {
  list: () => apiFetch<EmailExclusion[]>("/api/settings/exclusions"),
  create: (data: { domain?: string; email?: string; reason?: string }) =>
    apiFetch<EmailExclusion>("/api/settings/exclusions", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    apiFetch<{ success: boolean }>(`/api/settings/exclusions/${id}`, { method: "DELETE" }),
};

// ============================================================================
// MCP
// ============================================================================

export interface McpStatus {
  has_token: boolean;
  token_expires_at: string | null;
  mcp_server_url: string;
  messages_used: number;
  messages_limit: number;
}

export interface McpTokenResponse {
  token: string;
  mcp_server_url: string;
  message: string;
}

export const mcpApi = {
  status: () => apiFetch<McpStatus>("/api/mcp/status"),
  generateToken: () => apiFetch<McpTokenResponse>("/api/mcp/token", { method: "POST" }),
  revokeToken: () => apiFetch<{ success: boolean }>("/api/mcp/token", { method: "DELETE" }),
};

// ============================================================================
// INBOUND WEBHOOKS (Data Ingestion)
// ============================================================================

export interface InboundToken {
  id: string;
  label: string;
  token_masked: string;
  webhook_url: string;
  is_active: boolean;
  created_at: string;
  last_used_at: string | null;
  request_count: number;
}

export interface InboundTokenCreateResponse {
  id: string;
  label: string;
  token: string;
  webhook_url: string;
  is_active: boolean;
  message: string;
}

export interface InboundQueueItem {
  id: string;
  source: string;
  status: string;
  processing_notes: string | null;
  records_created: Array<{ type: string; id: string }> | null;
  error_message: string | null;
  retry_count: number;
  created_at: string;
  processed_at: string | null;
}

export const inboundApi = {
  listTokens: () => apiFetch<InboundToken[]>("/api/inbound/tokens"),
  createToken: (label: string) =>
    apiFetch<InboundTokenCreateResponse>("/api/inbound/tokens", {
      method: "POST",
      body: JSON.stringify({ label }),
    }),
  revokeToken: (id: string) =>
    apiFetch<{ success: boolean }>(`/api/inbound/tokens/${id}`, { method: "DELETE" }),
  listQueue: (limit?: number, status?: string) => {
    const params = new URLSearchParams();
    if (limit) params.set("limit", String(limit));
    if (status) params.set("status", status);
    const qs = params.toString();
    return apiFetch<InboundQueueItem[]>(`/api/inbound/queue${qs ? `?${qs}` : ""}`);
  },
  retryItem: (id: string) =>
    apiFetch<{ success: boolean; item: { id: string; status: string; retry_count: number } }>(
      `/api/inbound/queue/${id}/retry`,
      { method: "POST" }
    ),
};
