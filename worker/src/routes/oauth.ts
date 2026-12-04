/**
 * OAuth 2.1 Authorization Server - Hono routes.
 *
 * Implements:
 *   - RFC 8414: Authorization Server Metadata
 *   - RFC 9728: Protected Resource Metadata (for MCP)
 *   - RFC 7591: Dynamic Client Registration
 *   - RFC 7636: PKCE S256
 *   - RFC 6749: Authorization Code + Refresh Token grants
 *   - RFC 7009: Token Revocation
 *
 * Mounted at the Worker root (not under /api) so Claude's MCP connector
 * can hit `/.well-known/oauth-authorization-server` and the bare
 * `/oauth/*` endpoints.
 *
 * This is a DB-backed implementation (not stateless HMAC): auth codes
 * live in `oauth_authorization_codes`, bearer tokens in
 * `oauth_access_tokens`. Each request round-trips to Postgres via the
 * request-scoped Supabase admin client.
 */

import { Hono, type Context } from "hono";
import { z } from "zod";
import type { AppBindings } from "../index";
import { supabaseAdmin } from "../db";
import { storage } from "../storage";
import {
  AUTH_CODE_TTL_MS,
  ACCESS_TOKEN_TTL_MS,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_MS,
  getBaseUrl,
  isAllowedRedirectUriScheme,
  isValidRedirectUri,
  newClientId,
  parseScope,
  randomHex,
  verifyPkce,
} from "../oauth";

const app = new Hono<AppBindings>();

// ============================================================================
// Zod schemas
// ============================================================================

const registerSchema = z.object({
  client_name: z.string().min(1).max(200),
  redirect_uris: z
    .array(
      z
        .string()
        .max(2000)
        .refine(isAllowedRedirectUriScheme, {
          message: "redirect_uris must be https, or http on localhost, with no fragment",
        }),
    )
    .min(1)
    .max(10),
  grant_types: z.array(z.string()).optional(),
  // CloseDeals registers public OAuth clients and never issues a client
  // secret. Accept an omitted method for older clients, or the explicit
  // public-client method used by current MCP hosts.
  token_endpoint_auth_method: z.literal("none").optional(),
});

const approveSchema = z.object({
  access_token: z.string().min(1),
  response_type: z.string().optional(),
  client_id: z.string().min(1),
  redirect_uri: z.string().min(1),
  state: z.string().optional(),
  code_challenge: z.string().min(1),
  code_challenge_method: z.string().optional(),
  scope: z.string().optional(),
});

const authCodeGrantSchema = z.object({
  grant_type: z.literal("authorization_code"),
  code: z.string().min(1),
  redirect_uri: z.string().min(1),
  client_id: z.string().min(1),
  code_verifier: z.string().min(1),
});

const refreshTokenGrantSchema = z.object({
  grant_type: z.literal("refresh_token"),
  refresh_token: z.string().min(1),
  client_id: z.string().min(1),
});

const revokeSchema = z.object({
  token: z.string().min(1),
  token_type_hint: z.enum(["access_token", "refresh_token"]).optional(),
});

// ============================================================================
// Helpers
// ============================================================================

type OAuthContext = Context<AppBindings>;

/**
 * Parse the request body as either JSON or form-encoded. OAuth specs
 * mandate application/x-www-form-urlencoded for the token endpoint, but
 * many MCP clients (including Claude) also send JSON. We accept both.
 */
async function parseBody(c: OAuthContext): Promise<Record<string, unknown>> {
  const contentType = c.req.header("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await c.req.json()) as Record<string, unknown>;
  }
  // hono parseBody handles form-urlencoded and multipart.
  return (await c.req.parseBody()) as Record<string, unknown>;
}

/**
 * Redirect back to the client with an OAuth error query string. Used when
 * the request is malformed enough that we can't return a JSON response
 * (e.g. response_type mismatch) but still have a known-good redirect_uri.
 */
function oauthErrorRedirect(
  redirectUri: string,
  error: string,
  description: string,
  state: string | undefined,
): Response {
  const url = new URL(redirectUri);
  url.searchParams.set("error", error);
  url.searchParams.set("error_description", description);
  if (state) url.searchParams.set("state", state);
  return Response.redirect(url.toString(), 302);
}

/**
 * Verify a Supabase user JWT using the request-scoped service-role
 * client. Returns the user ID on success, null on failure. Reusing the
 * ALS-scoped client avoids instantiating one per authorize call.
 */
async function verifySupabaseToken(accessToken: string): Promise<string | null> {
  try {
    const {
      data: { user },
      error,
    } = await supabaseAdmin().auth.getUser(accessToken);
    if (error || !user) return null;
    return user.id;
  } catch {
    return null;
  }
}

// ============================================================================
// RFC 8414 - Authorization Server Metadata
// ============================================================================

app.get("/.well-known/oauth-authorization-server", (c) => {
  const baseUrl = getBaseUrl(c.env.APP_URL, c.req.url);
  return c.json({
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}/oauth/authorize`,
    token_endpoint: `${baseUrl}/oauth/token`,
    registration_endpoint: `${baseUrl}/oauth/register`,
    revocation_endpoint: `${baseUrl}/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
  });
});

// ============================================================================
// RFC 9728 - Protected Resource Metadata (for MCP discovery)
// ============================================================================

app.get("/.well-known/oauth-protected-resource", (c) => {
  const baseUrl = getBaseUrl(c.env.APP_URL, c.req.url);
  return c.json({
    resource: baseUrl,
    authorization_servers: [baseUrl],
    bearer_methods_supported: ["header"],
    scopes_supported: ["mcp"],
  });
});

// Path-specific metadata for the MCP endpoint (RFC 9728 section 3.1): `resource`
// is the exact URL clients connect to. The root document above stays unchanged
// for clients that registered against the bare origin.
app.get("/.well-known/oauth-protected-resource/mcp", (c) => {
  const baseUrl = getBaseUrl(c.env.APP_URL, c.req.url);
  return c.json({
    resource: `${baseUrl}/mcp`,
    authorization_servers: [baseUrl],
    bearer_methods_supported: ["header"],
    scopes_supported: ["mcp"],
  });
});

// ============================================================================
// RFC 7591 - Dynamic Client Registration
// ============================================================================

app.post("/oauth/register", async (c) => {
  let body: Record<string, unknown>;
  try {
    body = await parseBody(c);
  } catch {
    return c.json(
      { error: "invalid_request", error_description: "Malformed request body" },
      400,
    );
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "invalid_client_metadata",
        error_description: parsed.error.issues.map((i) => i.message).join("; "),
      },
      400,
    );
  }

  const { client_name, redirect_uris, grant_types } = parsed.data;
  const validGrantTypes =
    grant_types && grant_types.length > 0
      ? grant_types
      : ["authorization_code", "refresh_token"];

  try {
    const client = await storage.createOAuthClient({
      clientId: newClientId(),
      clientName: client_name,
      redirectUris: redirect_uris,
      grantTypes: validGrantTypes,
    });

    return c.json(
      {
        client_id: client.clientId,
        client_name: client.clientName,
        redirect_uris: client.redirectUris,
        grant_types: client.grantTypes,
        token_endpoint_auth_method: "none",
      },
      201,
    );
  } catch (err) {
    console.error("[OAuth] Registration error:", err);
    return c.json(
      { error: "server_error", error_description: "Failed to register client" },
      500,
    );
  }
});

// ============================================================================
// Authorization Endpoint - GET renders the consent/login page
// ============================================================================
//
// The page uses Supabase-JS in the browser to check for an existing
// session. If the user is signed in, it shows who is asking for access and
// where the user will be sent, and waits for the user to press Allow. Only
// then does it POST the session's access token to /oauth/authorize/approve,
// which issues the auth code and redirects back to the client. If not signed
// in, the page redirects to /signin?return_to=<current-url>.
//
// The page must never approve on its own. Client registration is open, so an
// auto-approving page would hand an account token to any site that got a
// signed-in user to open a link.

app.get("/oauth/authorize", async (c) => {
  // The consent page needs to read the Supabase session from localStorage,
  // which is scoped per origin. If we serve the page from api.example.com,
  // the browser can't see the session that was established on
  // app.example.com and bounces the user back into a signin loop. Redirect
  // to the app hostname so the consent page is same-origin with the SPA.
  const url = new URL(c.req.url);
  if (c.env.APP_URL) {
    const appUrl = new URL(c.env.APP_URL);
    if (url.host !== appUrl.host) {
      const target = new URL(url.toString());
      target.protocol = appUrl.protocol;
      target.host = appUrl.host;
      return c.redirect(target.toString(), 302);
    }
  }

  // The page must never render inside another site's frame: the Allow button
  // is the only thing between a signed-in user and a token grant.
  c.header("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  c.header("X-Frame-Options", "DENY");
  c.header("Cache-Control", "no-store");
  c.header("Referrer-Policy", "no-referrer");

  // Validate the client and redirect target before showing anything, so the
  // consent screen only ever names a destination that approve will accept.
  const clientId = url.searchParams.get("client_id") ?? "";
  const redirectUri = url.searchParams.get("redirect_uri") ?? "";
  if (!clientId || !redirectUri || !url.searchParams.get("code_challenge")) {
    return c.html(
      renderAuthorizeErrorPage("This connection link is incomplete. Start the connection again from the app that requested access."),
      400,
    );
  }
  const client = await storage.getOAuthClientByClientId(clientId);
  if (!client || !isValidRedirectUri(redirectUri, client.redirectUris)) {
    return c.html(
      renderAuthorizeErrorPage("This connection link is not valid. Start the connection again from the app that requested access."),
      400,
    );
  }

  const supabaseUrl = c.env.SUPABASE_URL ?? "";
  const anonKey = c.env.SUPABASE_PUBLIC_KEY ?? "";
  return c.html(
    renderAuthorizePage({
      supabaseUrl,
      supabaseAnonKey: anonKey,
      clientName: client.clientName,
      redirectHost: new URL(redirectUri).host,
    }),
  );
});

// ============================================================================
// Authorization Approval - server-side auth code generation
// ============================================================================

app.post("/oauth/authorize/approve", async (c) => {
  let body: Record<string, unknown>;
  try {
    body = await parseBody(c);
  } catch {
    return c.json(
      { error: "invalid_request", error_description: "Malformed request body" },
      400,
    );
  }

  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "invalid_request",
        error_description: parsed.error.issues.map((i) => i.message).join("; "),
      },
      400,
    );
  }

  const {
    access_token: supabaseToken,
    response_type,
    client_id,
    redirect_uri,
    state,
    code_challenge,
    code_challenge_method,
    scope,
  } = parsed.data;

  // Validate the Supabase user session.
  const userId = await verifySupabaseToken(supabaseToken);
  if (!userId) {
    return c.json(
      { error: "access_denied", error_description: "Invalid or expired session" },
      401,
    );
  }

  // Validate the client and its redirect_uri BEFORE any response that redirects.
  // The error branches below send the browser to redirect_uri, so an address
  // that has not been checked against the registered client must never reach
  // them (RFC 6749 section 4.1.2.1).
  const client = await storage.getOAuthClientByClientId(client_id);
  if (!client) {
    return c.json(
      { error: "invalid_client", error_description: "Unknown client_id" },
      400,
    );
  }

  if (!isValidRedirectUri(redirect_uri, client.redirectUris)) {
    return c.json(
      { error: "invalid_request", error_description: "Invalid redirect_uri" },
      400,
    );
  }

  if (response_type && response_type !== "code") {
    return oauthErrorRedirect(
      redirect_uri,
      "unsupported_response_type",
      "Only response_type=code is supported",
      state,
    );
  }

  if (code_challenge_method && code_challenge_method !== "S256") {
    return oauthErrorRedirect(
      redirect_uri,
      "invalid_request",
      "Only S256 code_challenge_method is supported",
      state,
    );
  }

  // Issue the auth code.
  const code = randomHex(32);
  const expiresAt = new Date(Date.now() + AUTH_CODE_TTL_MS);

  try {
    await storage.createAuthorizationCode({
      code,
      clientId: client_id,
      userId,
      redirectUri: redirect_uri,
      codeChallenge: code_challenge,
      codeChallengeMethod: code_challenge_method ?? "S256",
      scopes: parseScope(scope),
      expiresAt,
      used: false,
    });
  } catch (err) {
    console.error("[OAuth] Auth code creation failed:", err);
    return c.json(
      { error: "server_error", error_description: "Failed to issue auth code" },
      500,
    );
  }

  // Redirect back with the code (+ state if provided).
  const redirectUrl = new URL(redirect_uri);
  redirectUrl.searchParams.set("code", code);
  if (state) redirectUrl.searchParams.set("state", state);
  return c.redirect(redirectUrl.toString(), 302);
});

// ============================================================================
// Token Endpoint - dispatch by grant_type
// ============================================================================

app.post("/oauth/token", async (c) => {
  let body: Record<string, unknown>;
  try {
    body = await parseBody(c);
  } catch {
    return c.json(
      { error: "invalid_request", error_description: "Malformed request body" },
      400,
    );
  }

  const grantType = typeof body.grant_type === "string" ? body.grant_type : "";

  if (grantType === "authorization_code") {
    const parsed = authCodeGrantSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "invalid_request",
          error_description: parsed.error.issues.map((i) => i.message).join("; "),
        },
        400,
      );
    }
    return handleAuthorizationCodeGrant(c, parsed.data);
  }

  if (grantType === "refresh_token") {
    const parsed = refreshTokenGrantSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "invalid_request",
          error_description: parsed.error.issues.map((i) => i.message).join("; "),
        },
        400,
      );
    }
    return handleRefreshTokenGrant(c, parsed.data);
  }

  return c.json(
    {
      error: "unsupported_grant_type",
      error_description: "Only authorization_code and refresh_token are supported",
    },
    400,
  );
});

async function handleAuthorizationCodeGrant(
  c: OAuthContext,
  input: z.infer<typeof authCodeGrantSchema>,
): Promise<Response> {
  const { code, redirect_uri, client_id, code_verifier } = input;

  const authCode = await storage.getAuthorizationCode(code);
  if (!authCode) {
    return c.json(
      {
        error: "invalid_grant",
        error_description: "Authorization code is invalid, expired, or already used",
      },
      400,
    );
  }

  if (authCode.clientId !== client_id) {
    return c.json(
      {
        error: "invalid_grant",
        error_description: "client_id does not match the authorization code",
      },
      400,
    );
  }

  if (authCode.redirectUri !== redirect_uri) {
    return c.json(
      {
        error: "invalid_grant",
        error_description: "redirect_uri does not match the authorization code",
      },
      400,
    );
  }

  const pkceOk = await verifyPkce(
    code_verifier,
    authCode.codeChallenge,
    authCode.codeChallengeMethod,
  );
  if (!pkceOk) {
    return c.json(
      { error: "invalid_grant", error_description: "PKCE verification failed" },
      400,
    );
  }

  // Burn the code before minting tokens. The burn is a conditional update, so
  // of two concurrent redemptions only one gets past this point.
  const burned = await storage.markAuthorizationCodeUsed(code);
  if (!burned) {
    return c.json(
      {
        error: "invalid_grant",
        error_description: "Authorization code is invalid, expired, or already used",
      },
      400,
    );
  }

  const accessToken = randomHex(32);
  const refreshToken = randomHex(32);
  const now = Date.now();
  const expiresAt = new Date(now + ACCESS_TOKEN_TTL_MS);
  const refreshExpiresAt = new Date(now + REFRESH_TOKEN_TTL_MS);

  await storage.createAccessToken({
    accessToken,
    refreshToken,
    clientId: client_id,
    userId: authCode.userId,
    scopes: authCode.scopes ?? [],
    expiresAt,
    refreshExpiresAt,
    revoked: false,
  });

  return c.json({
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshToken,
  });
}

async function handleRefreshTokenGrant(
  c: OAuthContext,
  input: z.infer<typeof refreshTokenGrantSchema>,
): Promise<Response> {
  const { refresh_token, client_id } = input;

  const existing = await storage.getAccessTokenByRefreshToken(refresh_token);
  if (!existing) {
    return c.json(
      { error: "invalid_grant", error_description: "Refresh token is invalid or revoked" },
      400,
    );
  }

  if (existing.clientId !== client_id) {
    return c.json(
      {
        error: "invalid_grant",
        error_description: "client_id does not match the refresh token",
      },
      400,
    );
  }

  if (existing.refreshExpiresAt && new Date() > new Date(existing.refreshExpiresAt)) {
    return c.json(
      { error: "invalid_grant", error_description: "Refresh token has expired" },
      400,
    );
  }

  // Rotate: revoke old, mint new. The revoke is conditional, so a refresh
  // token replayed concurrently mints only one new pair.
  const rotated = await storage.revokeAccessToken(existing.id);
  if (!rotated) {
    return c.json(
      { error: "invalid_grant", error_description: "Refresh token is invalid or revoked" },
      400,
    );
  }

  const accessToken = randomHex(32);
  const refreshTokenNew = randomHex(32);
  const now = Date.now();
  const expiresAt = new Date(now + ACCESS_TOKEN_TTL_MS);
  const refreshExpiresAt = new Date(now + REFRESH_TOKEN_TTL_MS);

  await storage.createAccessToken({
    accessToken,
    refreshToken: refreshTokenNew,
    clientId: client_id,
    userId: existing.userId,
    scopes: existing.scopes ?? [],
    expiresAt,
    refreshExpiresAt,
    revoked: false,
  });

  return c.json({
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshTokenNew,
  });
}

// ============================================================================
// RFC 7009 - Token Revocation
// ============================================================================
//
// RFC 7009 §2.2: the authorization server responds with 200 OK regardless
// of whether the token was actually valid. Invalid tokens are a no-op.

app.post("/oauth/revoke", async (c) => {
  let body: Record<string, unknown>;
  try {
    body = await parseBody(c);
  } catch {
    // Even malformed requests return 200 per RFC 7009 once the token is
    // the only actionable field - but we still 400 for completely broken
    // bodies so clients can debug integration issues.
    return c.json(
      { error: "invalid_request", error_description: "Malformed request body" },
      400,
    );
  }

  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "invalid_request",
        error_description: parsed.error.issues.map((i) => i.message).join("; "),
      },
      400,
    );
  }

  const { token, token_type_hint } = parsed.data;

  // Try the hinted type first, then fall back to the other type.
  const order: Array<"access_token" | "refresh_token"> =
    token_type_hint === "refresh_token"
      ? ["refresh_token", "access_token"]
      : ["access_token", "refresh_token"];

  try {
    for (const type of order) {
      const found =
        type === "access_token"
          ? await storage.getAccessTokenByToken(token)
          : await storage.getAccessTokenByRefreshToken(token);
      if (found) {
        await storage.revokeAccessToken(found.id);
        break;
      }
    }
  } catch (err) {
    console.error("[OAuth] Revocation error:", err);
    // Still return 200 per RFC 7009 so clients don't retry on a benign
    // DB hiccup. We log the error for operators.
  }

  return c.body(null, 200);
});

// ============================================================================
// Authorization HTML page
// ============================================================================
//
// Waits for Supabase-JS to load, reads the current session, and either
// redirects to /signin (unauthenticated) or shows the consent screen
// (authenticated). The session token is POSTed to /oauth/authorize/approve
// only from the Allow button's click handler.

// Served from the app's own static files (client/public/vendor), copied from
// the pinned npm release, so no third-party host can change what runs on the
// page that holds the user's session. To upgrade, add the new file there and
// change the version here.
const SUPABASE_JS_URL = "/vendor/supabase-js-2.103.3.umd.js";

const AUTHORIZE_PAGE_STYLE = `
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0a0a0a;
      color: #e5e5e5;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
    }
    .card {
      background: #171717;
      border: 1px solid #262626;
      border-radius: 16px;
      padding: 2rem;
      width: 100%;
      max-width: 400px;
      margin: 1rem;
      box-sizing: border-box;
      text-align: center;
    }
    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid #262626;
      border-top-color: #f97316;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 1rem;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
    p { color: #a3a3a3; font-size: 0.875rem; margin: 0; }
    .error { color: #ef4444; }
    #consent { display: none; margin-top: 1rem; }
    #consent p { margin-bottom: 0.75rem; line-height: 1.5; }
    #consent strong { color: #e5e5e5; overflow-wrap: anywhere; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; }
    button {
      flex: 1;
      font: inherit;
      font-weight: 600;
      padding: 0.7rem 1rem;
      border-radius: 10px;
      border: 1px solid #262626;
      background: transparent;
      color: #e5e5e5;
      cursor: pointer;
    }
    button#allow { background: #f97316; border-color: #f97316; color: #0a0a0a; }
    button:disabled { opacity: 0.6; cursor: default; }
`;

function renderAuthorizePage(input: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  clientName: string;
  redirectHost: string;
}): string {
  const escapedUrl = escapeForScriptLiteral(input.supabaseUrl);
  const escapedKey = escapeForScriptLiteral(input.supabaseAnonKey);
  const clientName = escapeHtml(input.clientName);
  const redirectHost = escapeHtml(input.redirectHost);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Authorize CloseDeals</title>
  <style>${AUTHORIZE_PAGE_STYLE}</style>
</head>
<body>
  <div class="card">
    <div class="spinner" id="spinner"></div>
    <h1>CloseDeals</h1>
    <p id="status">Checking authentication...</p>
    <div id="consent">
      <p><strong>${clientName}</strong> wants to connect to your CloseDeals account.</p>
      <p>It will be able to read and update your sales data. You will be sent back to <strong>${redirectHost}</strong>.</p>
      <p>Signed in as <strong id="account"></strong></p>
      <div class="actions">
        <button type="button" id="cancel">Cancel</button>
        <button type="button" id="allow">Allow</button>
      </div>
    </div>
  </div>
  <script src="${SUPABASE_JS_URL}"></script>
  <script>
    (async function() {
      const statusEl = document.getElementById('status');
      const spinnerEl = document.getElementById('spinner');
      const consentEl = document.getElementById('consent');
      const allowEl = document.getElementById('allow');
      const cancelEl = document.getElementById('cancel');
      const params = new URLSearchParams(window.location.search);
      function fail(err) {
        spinnerEl.style.display = 'none';
        consentEl.style.display = 'none';
        statusEl.style.display = '';
        statusEl.className = 'error';
        statusEl.textContent = 'Authorization failed: ' + (err && err.message || err);
        console.error('[OAuth] Auth check error:', err);
      }
      try {
        const { createClient } = supabase;
        const sb = createClient('${escapedUrl}', '${escapedKey}');
        const { data: { session } } = await sb.auth.getSession();
        if (!session) {
          statusEl.textContent = 'Redirecting to sign in...';
          const returnTo = encodeURIComponent(window.location.href);
          window.location.href = '/signin?return_to=' + returnTo;
          return;
        }
        document.getElementById('account').textContent =
          (session.user && session.user.email) || 'your CloseDeals account';
        spinnerEl.style.display = 'none';
        statusEl.style.display = 'none';
        consentEl.style.display = 'block';

        cancelEl.addEventListener('click', function() {
          const back = new URL(params.get('redirect_uri'));
          back.searchParams.set('error', 'access_denied');
          back.searchParams.set('error_description', 'The user declined the connection');
          if (params.get('state')) back.searchParams.set('state', params.get('state'));
          window.location.href = back.toString();
        });

        allowEl.addEventListener('click', async function() {
          allowEl.disabled = true;
          cancelEl.disabled = true;
          try {
            // Re-read the session so a token that expired while the page sat
            // open is refreshed before it is sent.
            const { data: { session: current } } = await sb.auth.getSession();
            if (!current) {
              window.location.reload();
              return;
            }
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = '/oauth/authorize/approve';
            for (const [key, value] of params) {
              if (key === 'access_token') continue;
              const input = document.createElement('input');
              input.type = 'hidden';
              input.name = key;
              input.value = value;
              form.appendChild(input);
            }
            const tokenInput = document.createElement('input');
            tokenInput.type = 'hidden';
            tokenInput.name = 'access_token';
            tokenInput.value = current.access_token;
            form.appendChild(tokenInput);
            document.body.appendChild(form);
            form.submit();
          } catch (err) {
            fail(err);
          }
        });
      } catch (err) {
        fail(err);
      }
    })();
  </script>
</body>
</html>`;
}

function renderAuthorizeErrorPage(message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Authorize CloseDeals</title>
  <style>${AUTHORIZE_PAGE_STYLE}</style>
</head>
<body>
  <div class="card">
    <h1>CloseDeals</h1>
    <p class="error">${escapeHtml(message)}</p>
  </div>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Escape a string for safe inclusion inside a single-quoted JS literal
 * embedded in HTML. Guards against the Supabase URL or anon key ever
 * containing a quote or `</script>` sequence that would break out.
 */
function escapeForScriptLiteral(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/</g, "\\u003c")
    .replace(/\r?\n/g, "");
}

export default app;
