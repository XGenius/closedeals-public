import { Hono } from "hono";
import type { AppBindings } from "../index";
import { supabaseAdmin } from "../db";
import { resolveBillingAccess } from "../services/billingAccess";
import { tokenLookupValues } from "../tokenHash";

const inboundWebhookRoute = new Hono<AppBindings>();

const RATE_LIMIT = 100;
const RATE_WINDOW_MS = 60_000;
const MAX_BODY_BYTES = 1_048_576;
const MAX_SOURCE_LENGTH = 100;

async function handle(c: any) {
  const token = c.req.param("token");
  if (!token) {
    return c.json({ error: "Missing token" }, 401);
  }

  const supabase = supabaseAdmin();

  const { data: tokenRecord, error: tokenError } = await supabase
    .from("inbound_webhook_tokens")
    .select("id, user_id, is_active, request_count")
    // Tokens are stored as SHA-256 digests (migration 048), so the presented
    // secret has to be hashed before the lookup. A raw equality match finds
    // nothing and rejects every valid webhook.
    .in("token", await tokenLookupValues(token))
    .maybeSingle();

  if (tokenError || !tokenRecord || !tokenRecord.is_active) {
    return c.json({ error: "Invalid or revoked token" }, 401);
  }

  // Honor the same gate as the rest of the product. Grandfathered and
  // billing_exempt accounts are allowed even with no subscription, so this
  // matches resolveBillingAccess instead of checking subscription_status alone.
  const access = await resolveBillingAccess(tokenRecord.user_id);
  if (access.accessBlocked) {
    return c.json(
      {
        error: "Active subscription required",
        subscription_status: access.status,
      },
      402,
    );
  }

  const oneMinuteAgo = new Date(Date.now() - RATE_WINDOW_MS).toISOString();
  const { count } = await supabase
    .from("inbound_queue")
    .select("id", { count: "exact", head: true })
    .eq("user_id", tokenRecord.user_id)
    .gte("created_at", oneMinuteAgo);

  if ((count ?? 0) >= RATE_LIMIT) {
    return c.json({ error: "Rate limit exceeded" }, 429, {
      "Retry-After": "60",
    });
  }

  const declaredLength = Number(c.req.header("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return c.json({ error: "Payload too large" }, 413);
  }

  let text = "";
  try {
    text = await c.req.text();
  } catch {
    text = "";
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return c.json({ error: "Payload too large" }, 413);
  }

  let rawPayload: unknown;
  try {
    rawPayload = JSON.parse(text);
  } catch {
    rawPayload = { _raw: text };
  }

  const source = (c.req.query("source") ?? "unknown").slice(0, MAX_SOURCE_LENGTH);

  const { data: queueItem, error: insertError } = await supabase
    .from("inbound_queue")
    .insert({
      user_id: tokenRecord.user_id,
      source,
      raw_payload: rawPayload,
      headers: {
        content_type: c.req.header("content-type") ?? null,
        user_agent: c.req.header("user-agent") ?? null,
      },
      status: "pending",
      retry_count: 0,
      webhook_token_id: tokenRecord.id,
    } as never)
    .select("id")
    .single();

  if (insertError) {
    console.error("[inbound-webhook] queue insert error:", insertError);
    return c.json({ error: "Internal error" }, 500);
  }

  // The query builder is lazy: it only sends the request when awaited, so a
  // bare `void` never ran the update and the stats stayed at zero.
  const { error: statsError } = await supabase
    .from("inbound_webhook_tokens")
    .update({
      last_used_at: new Date().toISOString(),
      request_count: (tokenRecord.request_count ?? 0) + 1,
    } as never)
    .eq("id", tokenRecord.id);
  if (statsError) {
    console.error("[inbound-webhook] usage stats update error:", statsError);
  }

  return c.json({ queued: true, id: queueItem.id }, 202);
}

inboundWebhookRoute.post("/:token", handle);

export default inboundWebhookRoute;
