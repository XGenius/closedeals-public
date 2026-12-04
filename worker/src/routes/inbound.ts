/**
 * Inbound webhook / ingestion routes: /api/inbound/*
 *
 * Tokens identify external pipelines that POST into the CloseDeals
 * ingestion queue (transcripts, emails, etc.). The queue endpoints
 * surface what came in so the user can retry / inspect failures.
 */
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { Env } from "../env";
import { authMiddleware, type AuthVariables } from "../middleware/auth";
import { storage } from "../storage";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * Generate a 32-byte token and return it base64url-encoded, matching
 * the Express server's `randomBytes(32).toString("base64url")`.
 */
function generateInboundToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  // Convert to binary string, btoa, then URL-safe swaps.
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// GET /api/inbound/tokens: list all tokens for the caller.
app.get("/tokens", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const tokens = await storage.listInboundTokens(userId);
  return c.json(
    tokens.map((t) => ({
      id: t.id,
      label: t.label,
      token_masked: storage.maskedInboundToken(t),
      // The secret is stored as a digest, so the full URL exists only in the
      // response to the create call.
      webhook_url: `${(c.env.APP_URL ?? new URL(c.req.url).origin).replace(/\/+$/, '')}/v1/inbound/${storage.maskedInboundToken(t)}`,
      is_active: t.isActive,
      created_at: t.createdAt,
      last_used_at: t.lastUsedAt,
      request_count: t.requestCount,
    })),
  );
});

// POST /api/inbound/tokens: mint a new token. Plaintext is returned
// once; subsequent reads only see the masked form.
const tokenCreateSchema = z.object({
  label: z.string().min(1, "Label is required"),
});

app.post(
  "/tokens",
  authMiddleware,
  zValidator("json", tokenCreateSchema),
  async (c) => {
    const userId = c.get("userId");
    const { label } = c.req.valid("json");
    const token = generateInboundToken();

    const record = await storage.createInboundToken({
      userId,
      token,
      label,
      isActive: true,
      requestCount: 0,
    });

    return c.json(
      {
        id: record.id,
        label: record.label,
        token,
        webhook_url: `${(c.env.APP_URL ?? new URL(c.req.url).origin).replace(/\/+$/, '')}/v1/inbound/${token}`,
        is_active: true,
        message:
          "Token created. Store the token value securely: it cannot be retrieved again.",
      },
      201,
    );
  },
);

// DELETE /api/inbound/tokens/:id: revoke a token.
app.delete("/tokens/:id", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const id = c.req.param("id");
  if (!id) {
    throw new HTTPException(400, { message: "id is required" });
  }
  await storage.revokeInboundToken(id, userId);
  return c.json({ success: true });
});

// GET /api/inbound/queue: recent queue items for the caller.
const queueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  status: z.string().optional(),
});

app.get(
  "/queue",
  authMiddleware,
  zValidator("query", queueQuerySchema),
  async (c) => {
    const userId = c.get("userId");
    const { limit, status } = c.req.valid("query");

    const items = await storage.listRecentInboundItems(userId, limit, status);
    return c.json(
      items.map((item) => ({
        id: item.id,
        source: item.source,
        status: item.status,
        processing_notes: item.processingNotes,
        records_created: item.recordsCreated,
        error_message: item.errorMessage,
        retry_count: item.retryCount,
        created_at: item.createdAt,
        processed_at: item.processedAt,
      })),
    );
  },
);

// POST /api/inbound/queue/:id/retry: requeue a failed item.
app.post("/queue/:id/retry", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const id = c.req.param("id");
  if (!id) {
    throw new HTTPException(400, { message: "id is required" });
  }
  const item = await storage.retryFailedInboundItem(id, userId);
  return c.json({
    success: true,
    item: {
      id: item.id,
      status: item.status,
      retry_count: item.retryCount,
    },
  });
});

export default app;
