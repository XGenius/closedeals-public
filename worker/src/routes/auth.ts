/**
 * Auth routes: /api/auth/*
 *
 * The Worker's `authMiddleware` validates the bearer token (a Supabase JWT
 * for the web client, or an opaque OAuth token for MCP clients) and places
 * the resolved `userId` on the context. This module exposes the endpoints
 * the web client uses to read the current user and (no-op) log out.
 */
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { Env } from "../env";
import { authMiddleware, type AuthVariables } from "../middleware/auth";
import { supabaseAdmin } from "../db";
import { storage } from "../storage";
import { ensureUserHasTeam } from "../storage/teams";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * Derive (firstName, lastName) from the identity provider's metadata. Google
 * sign-in supplies `full_name`/`name` but not split fields; email signups
 * supply neither. Split on the first space so "Ada Lovelace" becomes
 * ("Ada", "Lovelace") and a single token becomes ("Ada", null).
 */
function splitName(meta: Record<string, unknown>): {
  firstName: string | null;
  lastName: string | null;
} {
  const explicitFirst =
    typeof meta.first_name === "string" ? meta.first_name : null;
  const explicitLast =
    typeof meta.last_name === "string" ? meta.last_name : null;
  if (explicitFirst || explicitLast) {
    return { firstName: explicitFirst, lastName: explicitLast };
  }

  const full =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    "";
  const trimmed = full.trim();
  if (!trimmed) return { firstName: null, lastName: null };

  const space = trimmed.indexOf(" ");
  if (space === -1) return { firstName: trimmed, lastName: null };
  return {
    firstName: trimmed.slice(0, space),
    lastName: trimmed.slice(space + 1).trim() || null,
  };
}

// GET /api/auth/user: return the authenticated user record, provisioning it
// on first sight.
//
// The web client signs in via Supabase (Google or email), which creates the
// `auth.users` record but NOT our app-level `public.users` row, and the OAuth
// authorization flow does not create it either. This endpoint is the first
// authenticated call the SPA makes after sign-in (AuthCallback fetches it
// before redirecting), so it owns provisioning: when the row is missing,
// derive it from the verified Supabase identity and upsert. Without this the
// client's `isAuthenticated` never flips true and the user is bounced back to
// /signin in an endless loop.
app.get("/user", authMiddleware, async (c) => {
  const userId = c.get("userId");

  const existing = await storage.getUser(userId);
  if (existing) {
    await ensureUserHasTeam(userId);
    return c.json(existing);
  }

  // No app row yet. authMiddleware already proved the bearer token is valid;
  // re-resolve it against Supabase to obtain the email and profile metadata
  // needed to populate the row. Opaque MCP tokens do not resolve here and
  // fall through to the 404 below, preserving prior behavior.
  const authHeader = c.req.header("Authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (token) {
    const { data, error } = await supabaseAdmin().auth.getUser(token);
    if (!error && data.user && data.user.id === userId) {
      const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
      const { firstName, lastName } = splitName(meta);
      const profileImageUrl =
        (typeof meta.avatar_url === "string" && meta.avatar_url) ||
        (typeof meta.picture === "string" && meta.picture) ||
        null;

      const created = await storage.upsertUser({
        id: data.user.id,
        email: data.user.email ?? null,
        firstName,
        lastName,
        profileImageUrl,
      });
      await ensureUserHasTeam(userId);
      return c.json(created);
    }
  }

  throw new HTTPException(404, { message: "user_not_found" });
});

// POST /api/auth/logout: client-side handles token revocation at the OAuth
// layer. Kept for API parity with the old Express server; it is a no-op and
// does not require authentication.
app.post("/logout", (c) => c.json({ success: true }));

export default app;
