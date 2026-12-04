/**
 * Resend Email Client
 *
 * Minimal wrapper around the Resend REST API for allowed CloseDeals emails.
 * Generic fallback emails are disabled; this client is used by explicit
 * MCP send_email calls and transactional/onboarding-style flows.
 *
 * Requires RESEND_API_KEY and RESEND_FROM_EMAIL Worker secrets.
 *
 */

import { getEnv } from "../db";

// ============================================================================
// Types
// ============================================================================

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  /** Extra headers, e.g. List-Unsubscribe. */
  headers?: Record<string, string>;
  /** Attachments; `content` is base64. */
  attachments?: { filename: string; content: string; contentType?: string }[];
  /**
   * Person the email is sent on behalf of. The display name becomes
   * "<name> via CloseDeals" while the sending address stays the configured one,
   * so SPF, DKIM and DMARC alignment are unchanged.
   */
  onBehalfOf?: string;
}

export interface SendEmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

// ============================================================================
// Configuration
// ============================================================================

const RESEND_API_URL = "https://api.resend.com/emails";

/**
 * Swap the display name on a From value ("Name <addr>" or bare "addr"),
 * keeping the address. Quotes, angle brackets and line breaks are stripped
 * from the name so it cannot alter the header.
 */
export function withDisplayName(from: string, name: string): string {
  const address = from.match(/<([^>]+)>/)?.[1] ?? from.trim();
  const safe = name.replace(/["<>\r\n\\]/g, "").trim();
  return safe ? `"${safe}" <${address}>` : from;
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Check if Resend is configured and available for the current request.
 */
export function isResendEnabled(): boolean {
  const key = getEnv().RESEND_API_KEY;
  return typeof key === "string" && key.length > 0;
}

/**
 * Send a system email via the Resend REST API.
 *
 * Uses `fetch()` directly so it runs natively on Cloudflare Workers
 * without any Node SDK polyfills. Network and non-2xx errors are
 * returned as `{ success: false, error }` rather than thrown.
 */
export async function sendEmail(
  options: SendEmailOptions,
): Promise<SendEmailResult> {
  const env = getEnv();
  const apiKey = env.RESEND_API_KEY;

  if (!apiKey) {
    return {
      success: false,
      error: "RESEND_API_KEY not configured",
    };
  }

  if (!env.RESEND_FROM_EMAIL) {
    return { success: false, error: "RESEND_FROM_EMAIL not configured" };
  }
  const configuredFrom = env.RESEND_FROM_EMAIL;
  const from = options.onBehalfOf
    ? withDisplayName(configuredFrom, `${options.onBehalfOf} via CloseDeals`)
    : configuredFrom;

  const body: Record<string, unknown> = {
    from,
    to: options.to,
    subject: options.subject,
    html: options.html,
  };
  if (options.text !== undefined) {
    body.text = options.text;
  }
  if (options.replyTo) {
    body.reply_to = options.replyTo;
  }
  if (options.headers) {
    body.headers = options.headers;
  }
  if (options.attachments?.length) {
    body.attachments = options.attachments.map((a) => ({
      filename: a.filename,
      content: a.content,
      ...(a.contentType ? { content_type: a.contentType } : {}),
    }));
  }

  let response: Response;
  try {
    response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[Resend] Network error:", message);
    return { success: false, error: message };
  }

  if (!response.ok) {
    let errorText: string;
    try {
      errorText = await response.text();
    } catch {
      errorText = `HTTP ${response.status}`;
    }
    console.error(
      `[Resend] Send failed (HTTP ${response.status}):`,
      errorText,
    );
    return {
      success: false,
      error: errorText || `HTTP ${response.status}`,
    };
  }

  try {
    const json = (await response.json()) as { id?: string };
    return { success: true, id: json.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[Resend] Failed to parse success response:", message);
    return { success: false, error: message };
  }
}
