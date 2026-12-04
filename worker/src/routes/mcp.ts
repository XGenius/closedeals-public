/**
 * MCP Route (Worker)
 *
 * Mounts the MCP server at POST /mcp using the web-standard v2 handler.
 *
 * Each request gets a server scoped to its authenticated caller, then the
 * route copies CORS headers onto the outgoing Response.
 *
 * Auth: bearer token is validated by `mcpAuthMiddleware` (same middleware we
 * use on the regular HTTP routes). It looks the token up in
 * `oauth_access_tokens` and attaches `userId` to the Hono context.
 */

import { Hono, type Context } from "hono";
import {
  createMcpHandler,
  PROTOCOL_VERSION_META_KEY,
} from "@modelcontextprotocol/server";
import type { Env } from "../env";
import {
  mcpAuthMiddleware,
  mcpChallenge,
  getUserId,
  type McpAuthVariables,
} from "../middleware/auth";
import { createMcpServer } from "../mcp";
import { parseMcpSurface, type McpSurface } from "../mcp/openaiSurface";
import { getCloseDealsSkills } from "../mcp/skills/catalog";
import { resolveBillingAccess } from "../services/billingAccess";
import { recordMcpToolCall, MCP_MONTHLY_CAP } from "../services/mcpUsage";
import {
  isToolCallMsg,
  toolNameOf,
  type JsonRpcMessage,
} from "./mcpJsonRpc";

// The MCP route is the only surface that carries the resolved team context, so
// it types against McpAuthVariables (AuthVariables + teamId/role) rather than
// the global AppBindings, which keeps the narrower AuthVariables shared by the
// ~10 routes that never set a team.
type McpBindings = { Bindings: Env; Variables: McpAuthVariables };
const MODERN_PROTOCOL_VERSION = "2026-07-28";

const mcpRoute = new Hono<McpBindings>();

// ---- Health (public) ---------------------------------------------------
// setup_skill reports whether the skill catalog loaded in this runtime; skills lists the loaded skill names.
mcpRoute.get("/health", async (c) => {
  const catalog = await getCloseDealsSkills();
  return c.json({
    status: "ok",
    service: "closedeals-mcp",
    setup_skill: catalog ? "loaded" : "unavailable",
    skills: catalog ? catalog.entries.map((skill) => skill.frontmatter.name) : [],
  });
});

// ---- Stateless GET /mcp -------------------------------------------------
//
// This server is stateless, so the SDK responds to GET /mcp with 405.
mcpRoute.get("/", mcpAuthMiddleware, async (c) => {
  return handleMcp(c);
});

// ---- Main MCP endpoint (POST /mcp) -------------------------------------
mcpRoute.post("/", mcpAuthMiddleware, async (c) => {
  return handleMcp(c);
});

// -----------------------------------------------------------------------
// Shared handler used by GET and POST.
// -----------------------------------------------------------------------
export function withProtocolVersionHeader(request: Request, body: unknown): Request {
  if (request.headers.has("mcp-protocol-version") || !body ||
      typeof body !== "object" || Array.isArray(body)) {
    return request;
  }

  const message = body as Record<string, unknown>;
  // Requests and notifications alike: both carry the envelope version.
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return request;
  }
  const params = message.params;
  if (!params || typeof params !== "object" || Array.isArray(params)) return request;
  const meta = (params as Record<string, unknown>)._meta;
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return request;
  const version = (meta as Record<string, unknown>)[PROTOCOL_VERSION_META_KEY];
  if (version !== MODERN_PROTOCOL_VERSION) return request;

  // SDK 2.4.0 requires the modern envelope version in the HTTP header too.
  const headers = new Headers(request.headers);
  headers.set("mcp-protocol-version", version);
  return new Request(request, { headers });
}

async function handleMcp(c: Context<McpBindings>): Promise<Response> {
  // `getUserId` is typed against `{ Variables: AuthVariables }`; our
  // McpBindings adds `Bindings: Env` (and teamId/role) on top of that, so the
  // narrower helper type is still satisfied at runtime.
  const userId = getUserId(c as unknown as Parameters<typeof getUserId>[0]);
  const surface = parseMcpSurface(c.req.url);
  if (surface === "invalid") {
    return c.json({
      jsonrpc: "2.0",
      error: { code: -32600, message: "Invalid request" },
      id: null,
    }, 400);
  }

  if (surface === "openai" && !c.get("tokenScope")?.split(" ").includes("mcp")) {
    mcpChallenge(c, "insufficient_scope", "mcp");
    return c.json({ error: "insufficient_scope" }, 403);
  }

  // Hard subscription gate: a non-exempt account without an active trial or
  // subscription may initialize and list tools, but may not execute one.
  const blocked = await blockedToolCallResponse(c, userId, surface);
  if (blocked) return blocked;

  // Usage tracking + soft monthly fair-use cap. Runs AFTER the subscription gate
  // so only authorized tool calls are counted. Records each tools/call and
  // short-circuits with a friendly JSON-RPC error only when the cap is reached.
  const capped = await mcpUsageGate(c, userId);
  if (capped) return capped;

  try {
    const teamId = c.get("teamId");
    const role = c.get("role");
    const skills = surface === "default" ? await getCloseDealsSkills() : undefined;
    const handler = createMcpHandler(
      () => createMcpServer(userId, teamId, role, skills, surface),
      { onerror: (error) => console.error("[MCP] handler error:", { userId, error }) },
    );
    let body: unknown;
    try {
      body = await c.req.raw.clone().json();
    } catch {
      body = undefined;
    }
    const request = withProtocolVersionHeader(c.req.raw, body);
    const response = await handler.fetch(request);

    // Forward CORS headers from the global middleware (corsMiddleware has
    // already been applied; we just make sure the outgoing Response keeps
    // the right origin). Credentials are not allowed: see middleware/cors.ts.
    const headers = new Headers(response.headers);
    const origin = c.req.header("Origin");
    if (origin) {
      headers.set("Access-Control-Allow-Origin", origin);
    }
    headers.set(
      "Access-Control-Expose-Headers",
      headers.get("Access-Control-Expose-Headers") ?? "mcp-session-id",
    );

    // close() is called as soon as the Response object exists and drains in-flight exchanges in the background via waitUntil.
    c.executionCtx?.waitUntil?.(handler.close().catch((err) => console.error("[MCP] handler close failed:", err)));

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (err) {
    console.error("[MCP] Transport error:", err);
    return c.json(
      {
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal server error" },
        id: null,
      },
      500,
    );
  }
}

/**
 * Hard subscription gate for the MCP product surface. A non-exempt account
 * without an active trial or subscription may still `initialize` and
 * `tools/list` (so the Cowork connector connects and can surface a clear
 * message), but every `tools/call` is rejected with an actionable JSON-RPC
 * error. We inspect a clone of the request body so the original stream stays
 * intact for the transport. Returns a Response to short-circuit, or null to let
 * the request proceed.
 */
async function blockedToolCallResponse(
  c: Context<McpBindings>,
  userId: string,
  surface: McpSurface,
): Promise<Response | null> {
  let payload: unknown;
  try {
    payload = await c.req.raw.clone().json();
  } catch {
    return null; // No JSON-RPC body to inspect (e.g. GET discovery). Allow.
  }

  const messages = Array.isArray(payload) ? payload : [payload];
  if (!messages.some(isToolCallMsg)) return null;

  const access = await resolveBillingAccess(userId).catch((err) => {
    console.error("[MCP] billing gate lookup failed:", { surface, err });
    return null;
  });
  if (access ? !access.accessBlocked : surface === "default") return null;

  // Build a JSON-RPC error (HTTP 200) for each blocked tools/call so MCP clients
  // surface it as a tool failure, not an opaque transport error. A batch gets an
  // array of errors keyed per id; a single request gets a single error object.
  const gateError = {
    code: -32003,
    message: surface === "openai"
      ? officialAccessError(access !== null)
      : "This deployment requires an active account to use the connector.",
  };
  const errors = messages.filter(isToolCallMsg).map((m) => ({
    jsonrpc: "2.0" as const,
    id: m.id ?? null,
    error: gateError,
  }));
  return c.json(Array.isArray(payload) ? errors : errors[0]);
}

function officialAccessError(verified: boolean): string {
  if (!verified) return "CloseDeals could not verify access for this account. Try again later.";
  return "CloseDeals access is inactive for this account. Sign in to the CloseDeals app to check this account.";
}

/**
 * Usage tracking + soft monthly fair-use cap for the MCP product surface.
 *
 * For every `tools/call` in the request, atomically records one increment (per
 * user, per calendar month, per tool) and checks MCP_MONTHLY_CAP. Returns a
 * JSON-RPC cap error to short-circuit when the cap is reached, or null to allow.
 *
 * Runs AFTER the subscription gate, so only authorized calls are counted. Fails
 * OPEN: any tracking error logs and allows the request, because usage statistics
 * must never break a working connector. The cap is effectively never reached (a
 * human-driven user exhausts their Claude usage long before 100k tool calls), so
 * this is a policy guardrail, not a cost control.
 */
async function mcpUsageGate(
  c: Context<McpBindings>,
  userId: string,
): Promise<Response | null> {
  let payload: unknown;
  try {
    payload = await c.req.raw.clone().json();
  } catch {
    return null; // No JSON-RPC body (e.g. GET discovery). Nothing to record.
  }

  const messages = Array.isArray(payload) ? payload : [payload];
  const toolCalls = messages.filter(isToolCallMsg);
  if (toolCalls.length === 0) return null;

  const blocked: JsonRpcMessage[] = [];
  for (const m of toolCalls) {
    try {
      // `report_bug` is exempt from the fair-use cap. It reports a defect in OUR
      // product, so it should not consume the customer's allowance, and a user
      // who has hit the cap is exactly the user most likely to need to tell us
      // something is wrong. It is still rate limited on its own terms (5 per 24h,
      // see migration 034), so exempting it opens no abuse path.
      if (toolNameOf(m) === "report_bug") continue;

      const { allowed } = await recordMcpToolCall(userId, toolNameOf(m));
      if (!allowed) blocked.push(m);
    } catch (err) {
      // Fail open: a usage-tracking failure must never break the connector.
      console.error("[MCP] usage record failed, allowing call:", err);
    }
  }
  if (blocked.length === 0) return null;

  const capError = {
    code: -32004,
    message:
      `Monthly MCP fair-use limit reached (${MCP_MONTHLY_CAP.toLocaleString(
        "en-US",
      )} calls). It resets at the start of next month. ` +
      "Ask the person who runs this deployment if you need a higher limit.",
  };
  const errors = blocked.map((m) => ({
    jsonrpc: "2.0" as const,
    id: m.id ?? null,
    error: capError,
  }));
  return c.json(Array.isArray(payload) ? errors : errors[0]);
}

export default mcpRoute;
