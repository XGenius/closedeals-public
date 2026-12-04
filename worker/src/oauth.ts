/**
 * OAuth 2.1 helpers for the Cloudflare Worker.
 *
 * Pure Web-Crypto / Workers-compatible primitives used by
 * `routes/oauth.ts`. Node's `crypto` module is NOT used here because the
 * Workers runtime exposes `crypto.subtle` + `crypto.getRandomValues`
 * natively.
 *
 * Token model mirrors the Express server (`server/oauth.ts`):
 *   - Authorization codes are DB-backed, single-use, 5-minute TTL.
 *   - Access tokens are opaque random strings stored in
 *     `oauth_access_tokens.access_token`, 1-hour TTL.
 *   - Refresh tokens are opaque random strings, 30-day TTL, single-use
 *     (rotated on each refresh grant).
 *   - PKCE S256 is the only supported code_challenge_method.
 */

// ============================================================================
// TTL / Constants
// ============================================================================

/** Authorization code lifetime (5 minutes). */
export const AUTH_CODE_TTL_MS = 5 * 60 * 1000;

/** Access token lifetime (1 hour). */
export const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;

/** Access token lifetime in seconds, for `expires_in` responses. */
export const ACCESS_TOKEN_TTL_SECONDS = ACCESS_TOKEN_TTL_MS / 1000;

/** Refresh token lifetime (30 days). */
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Claude's known callback URLs, always allowed as redirect_uri regardless
 * of what the client registered. Keeps us robust against Claude updating
 * its callback path between registration and use.
 */
export const CLAUDE_CALLBACK_URLS = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];

// ============================================================================
// Random token / code generation
// ============================================================================

/**
 * Generate a cryptographically-random hex string of the given byte
 * length. 32 bytes -> 64 hex characters. Uses `crypto.getRandomValues`,
 * which is available in the Workers runtime.
 */
export function randomHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

/** Generate a UUID v4 via `crypto.randomUUID()` (supported in Workers). */
export function newClientId(): string {
  return crypto.randomUUID();
}

// ============================================================================
// PKCE
// ============================================================================

/**
 * Compute the base64url-encoded SHA-256 of a UTF-8 string. Used both for
 * verifying an incoming `code_verifier` against a stored
 * `code_challenge`, and for any other S256 hashing we need.
 */
async function sha256Base64Url(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return base64UrlEncode(new Uint8Array(hashBuffer));
}

function base64UrlEncode(bytes: Uint8Array): string {
  // Convert bytes -> binary string -> btoa -> URL-safe base64.
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Verify a PKCE code_verifier against the stored code_challenge.
 * Only S256 is supported (OAuth 2.1 requirement).
 *
 * S256: BASE64URL(SHA256(code_verifier)) === code_challenge
 */
export async function verifyPkce(
  codeVerifier: string,
  codeChallenge: string,
  method: string,
): Promise<boolean> {
  if (method !== "S256") return false;
  const computed = await sha256Base64Url(codeVerifier);
  return computed === codeChallenge;
}

// ============================================================================
// Redirect URI validation
// ============================================================================

/**
 * Validate a redirect_uri against the client's registered URIs. Claude's
 * known callback URLs are always accepted regardless of registration.
 */
export function isValidRedirectUri(uri: string, registeredUris: string[]): boolean {
  if (CLAUDE_CALLBACK_URLS.includes(uri)) return true;
  return registeredUris.includes(uri) && isAllowedRedirectUriScheme(uri);
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Only https redirect URIs are accepted, plus plain http on a loopback host
 * for desktop clients (RFC 8252). Everything else (javascript:, data:, custom
 * schemes, http to a remote host) is refused at registration and again at
 * authorization, and a URI may not carry a fragment or credentials.
 */
export function isAllowedRedirectUriScheme(uri: string): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.hash || url.username || url.password) return false;
  if (url.protocol === "https:") return true;
  return url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);
}

// ============================================================================
// Scope parsing
// ============================================================================

/**
 * Parse an OAuth `scope` string ("read write admin") into an array,
 * dropping empty entries. Returns `[]` for empty / missing input.
 */
export function parseScope(scope: string | undefined | null): string[] {
  if (!scope) return [];
  return scope.split(/\s+/).filter(Boolean);
}

// ============================================================================
// Base URL / issuer
// ============================================================================

/**
 * Derive the issuer / base URL for discovery metadata. Prefers the
 * explicitly-configured `APP_URL` env var; otherwise falls back to the
 * incoming request's origin.
 */
export function getBaseUrl(appUrl: string | undefined, requestUrl: string): string {
  if (appUrl) return appUrl.replace(/\/$/, "");
  const url = new URL(requestUrl);
  return `${url.protocol}//${url.host}`;
}
