import type { Context, MiddlewareHandler } from "hono";
import { supabaseAdmin } from "../db";
import { tokenLookupValues } from "../tokenHash";
import { getActiveMembershipForUser } from "../storage/teams";

export type AuthVariables = {
  userId: string;
  tokenId?: string;
  tokenScope?: string | null;
};

/**
 * The MCP request's variables: the shared AuthVariables plus the resolved team
 * context. Only the MCP route sets teamId/role, so they live in this dedicated
 * type rather than widening the AuthVariables shared by ~10 routes that never
 * set them.
 */
export type McpAuthVariables = AuthVariables & {
  teamId: string;
  role: "admin" | "member";
};

async function validateSupabaseJwt(token: string): Promise<string | null> {
  const supabase = supabaseAdmin();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

async function validateOpaqueToken(
  token: string,
): Promise<{ userId: string; tokenId: string; scopes: string[] } | null> {
  const supabase = supabaseAdmin();
  const { data, error } = await supabase
    .from("oauth_access_tokens")
    .select("id, user_id, scopes, expires_at, revoked")
    .in("access_token", await tokenLookupValues(token))
    .eq("revoked", false)
    .maybeSingle();

  if (error || !data) return null;
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
    return null;
  }
  return {
    userId: data.user_id as string,
    tokenId: data.id as string,
    scopes: (data.scopes as string[] | null) ?? [],
  };
}

/**
 * Resolve the caller's single active team membership into (teamId, role).
 * One active team per user (partial unique index, Block A); every provisioned
 * user has an active membership (backfill + ensureUserHasTeam), so this is total.
 * Throws if no active membership exists, surfaced by the caller as 401/403.
 */
export async function resolveTeamContext(
  userId: string,
): Promise<{ teamId: string; role: "admin" | "member" }> {
  const membership = await getActiveMembershipForUser(userId);
  if (!membership) {
    throw new Error("no active team membership");
  }
  return {
    teamId: membership.team_id,
    role: membership.role as "admin" | "member",
  };
}

export const authMiddleware: MiddlewareHandler<{
  Variables: AuthVariables;
}> = async (c, next) => {
  // Idempotent: if an earlier auth pass on this request already resolved the
  // user (e.g. a path-level gate ran authMiddleware before the route's inline
  // copy), skip re-validating the token and the duplicate Supabase call.
  if (c.get("userId")) {
    await next();
    return;
  }

  const authHeader = c.req.header("Authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (!token) {
    return c.json({ error: "missing_authorization" }, 401);
  }

  const userId = await validateSupabaseJwt(token);
  if (userId) {
    c.set("userId", userId);
    await next();
    return;
  }

  // Web routes accept only a signed-in Supabase session. OAuth access tokens
  // issued to MCP clients are deliberately NOT accepted here: they are scoped
  // to the MCP endpoint (mcpAuthMiddleware), and must not reach billing, team
  // management or token minting.
  return c.json({ error: "invalid_token" }, 401);
};

/**
 * Point unauthenticated MCP clients at the protected-resource metadata
 * (RFC 9728) so OAuth discovery does not depend on well-known path probing.
 */
export function mcpChallenge(c: Context, error?: string, scope?: string): void {
  const base = (
    (c.env as { APP_URL?: string } | undefined)?.APP_URL ??
    new URL(c.req.url).origin
  ).replace(/\/$/, "");
  const metadata = `${base}/.well-known/oauth-protected-resource/mcp`;
  c.header(
    "WWW-Authenticate",
    `Bearer${error ? ` error="${error}",` : ""} resource_metadata="${metadata}"${scope ? `, scope="${scope}"` : ""}`,
  );
}

export const mcpAuthMiddleware: MiddlewareHandler<{
  Variables: McpAuthVariables;
}> = async (c, next) => {
  const authHeader = c.req.header("Authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (!token) {
    mcpChallenge(c);
    return c.json({ error: "missing_authorization" }, 401);
  }

  const opaque = await validateOpaqueToken(token);
  if (!opaque) {
    mcpChallenge(c, "invalid_token");
    return c.json({ error: "invalid_token" }, 401);
  }

  let teamContext: { teamId: string; role: "admin" | "member" };
  try {
    teamContext = await resolveTeamContext(opaque.userId);
  } catch (err) {
    console.error("[mcpAuth] team context resolution failed:", err);
    return c.json({ error: "no_team_membership" }, 403);
  }

  c.set("userId", opaque.userId);
  c.set("tokenId", opaque.tokenId);
  c.set("tokenScope", opaque.scopes.join(" "));
  c.set("teamId", teamContext.teamId);
  c.set("role", teamContext.role);
  await next();
};

export function getUserId(c: Context<{ Variables: AuthVariables }>): string {
  const userId = c.get("userId");
  if (!userId) {
    throw new Error(
      "getUserId() called on an unauthenticated request. " +
        "Did you forget to mount authMiddleware?",
    );
  }
  return userId;
}
