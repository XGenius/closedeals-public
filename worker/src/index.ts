/**
 * CloseDeals API, the Cloudflare Worker entry point.
 *
 * Hono app that replaces the Express server. Every incoming request is
 * wrapped in an AsyncLocalStorage scope that seeds a Supabase admin
 * client for the request, so `storage/*.ts` modules can call
 * `supabaseAdmin()` without threading the client through every call.
 */
import { Hono } from "hono";
import { logger } from "hono/logger";
import { redactInboundToken } from "./middleware/requestLog";
import type { Env } from "./env";
import { BUILD_SHA } from "./buildInfo";
import { makeSupabase, withSupabase } from "./db";
import { corsMiddleware } from "./middleware/cors";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { authMiddleware, type AuthVariables } from "./middleware/auth";
import { requireSubscription } from "./middleware/requireSubscription";

export type AppBindings = {
  Bindings: Env;
  Variables: AuthVariables;
};

// Route imports are placed after the AppBindings export to make the
// circular type reference obvious; at runtime the import is still static.
// One file per /api/<prefix> namespace. Auth middleware is mounted
// inside each route file on the endpoints that need it.
import oauthRoutes from "./routes/oauth";
import authRoutes from "./routes/auth";
import settingsRoutes from "./routes/settings";
import mcpTokenRoutes from "./routes/mcp-tokens";
import mcpRoute from "./routes/mcp";
import inboundRoutes from "./routes/inbound";
import briefRoutes from "./routes/brief";
import documentsRoutes from "./routes/documents";
import inboundWebhookRoute from "./routes/inboundWebhook";

const app = new Hono<AppBindings>();

// --- Global middleware --------------------------------------------------

// Inbound webhook tokens ride in the URL path (/v1/inbound/<token>), so the
// request log line is rewritten before it is printed.
app.use(
  "*",
  logger((message, ...rest) => {
    console.log(redactInboundToken(message), ...rest);
  }),
);
app.use("*", corsMiddleware);

// --- Health check (public) ----------------------------------------------

app.get("/health", (c) =>
  c.json({
    status: "ok",
    service: "closedeals-api",
    environment: c.env.ENVIRONMENT ?? "unknown",
    timestamp: new Date().toISOString(),
  }),
);

// SHA-stamped deploy-safety health probe. The Prod Health Gate
// polls this after
// every push to main and SHA-gates its smoke on `sha` (stamped at deploy time
// by worker/scripts/gen-build-info.mjs). Locally `sha` is "dev".
app.get("/api/health", (c) =>
  c.json({
    status: "ok",
    service: "closedeals-api",
    sha: BUILD_SHA,
    environment: c.env.ENVIRONMENT ?? "unknown",
    timestamp: new Date().toISOString(),
  }),
);

// --- Routes --------------------------------------------------------------
// OAuth 2.1 endpoints (discovery + authorize + token + register + revoke)
// live at the root, NOT under /api. The `.well-known` paths are required
// by RFC 8414 / RFC 9728 and the MCP connector probes them there.
app.route("/", oauthRoutes);

// API routes.
app.route("/api/auth", authRoutes);

// Product and compute routes require an authenticated user.
app.use("/api/settings/*", authMiddleware, requireSubscription);
app.use("/api/mcp/*", authMiddleware, requireSubscription);
app.use("/api/inbound/*", authMiddleware, requireSubscription);
app.use("/api/brief/*", authMiddleware, requireSubscription);
app.use("/api/documents/*", authMiddleware, requireSubscription);

app.route("/api/settings", settingsRoutes);
app.route("/api/mcp", mcpTokenRoutes);
app.route("/api/inbound", inboundRoutes);
app.route("/api/brief", briefRoutes);
app.route("/api/documents", documentsRoutes);

// MCP Streamable HTTP server (bearer-token protected). Mounted at the
// root `/mcp` path because the MCP spec defines the endpoint there, and
// the Cowork connector probes `/mcp` directly (not `/api/mcp`).
app.route("/mcp", mcpRoute);

// Public webhook ingest at /v1/inbound/:token, no auth header, token
// is embedded in the URL. Ports the logic from
// supabase/functions/inbound-webhook/index.ts. External integrations
// already pinned to api.example.com/v1/inbound/<token> keep working.
app.route("/v1/inbound", inboundWebhookRoute);

// --- Error handling ------------------------------------------------------

app.notFound(notFoundHandler);
app.onError(errorHandler);

// --- Worker export -------------------------------------------------------
//
// Wrap every request in a Supabase-seeded ALS scope so storage modules
// can resolve the client via `supabaseAdmin()`. This avoids refactoring
// the ~3k lines of storage code to accept a client parameter.

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    return withSupabase(makeSupabase(env), env, () =>
      app.fetch(request, env, ctx),
    );
  },

} satisfies ExportedHandler<Env>;
