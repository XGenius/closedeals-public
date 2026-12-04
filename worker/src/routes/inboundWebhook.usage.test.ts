/**
 * Issue 226: every accepted inbound webhook POST must bump request_count and set
 * last_used_at on its token row. The stats update used to be a bare `void`
 * query that never ran, so list_inbound_tokens showed zero usage forever.
 */
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  updates: [] as Array<{ patch: Record<string, unknown>; id: unknown }>,
  tokenRow: { id: "tok-1", user_id: "u1", is_active: true, request_count: 4 } as Record<string, unknown> | null,
  lookups: [] as string[][],
}));

vi.mock("../services/billingAccess", () => ({
  resolveBillingAccess: vi.fn(async () => ({ accessBlocked: false, status: "active" })),
}));

vi.mock("../db", () => ({
  supabaseAdmin: () => ({
    from(table: string) {
      if (table === "inbound_webhook_tokens") {
        return {
          select: () => ({
            in: (_col: string, values: string[]) => {
              state.lookups.push(values);
              return { maybeSingle: async () => ({ data: state.tokenRow, error: null }) };
            },
          }),
          // Like the real builder, the update only counts once it is awaited.
          update: (patch: Record<string, unknown>) => ({
            eq: (_col: string, id: unknown) =>
              ({
                then(resolve: (v: { error: null }) => void) {
                  state.updates.push({ patch, id });
                  resolve({ error: null });
                },
              }) as unknown as Promise<{ error: null }>,
          }),
        };
      }
      // inbound_queue: rate-limit count query, then the insert
      return {
        select: (_cols: string, opts?: { head?: boolean }) =>
          opts?.head
            ? { eq: () => ({ gte: async () => ({ count: 0 }) }) }
            : { single: async () => ({ data: { id: "q1" }, error: null }) },
        insert: () => ({ select: () => ({ single: async () => ({ data: { id: "q1" }, error: null }) }) }),
      };
    },
  }),
}));

import inboundWebhookRoute from "./inboundWebhook";
import { hashToken } from "../tokenHash";

describe("inbound webhook usage stats", () => {
  it("increments request_count and sets last_used_at on an accepted POST", async () => {
    state.updates.length = 0;
    const res = await inboundWebhookRoute.request("/tok-secret", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(res.status).toBe(202);
    expect(state.updates).toHaveLength(1);
    expect(state.updates[0].id).toBe("tok-1");
    expect(state.updates[0].patch.request_count).toBe(5);
    expect(typeof state.updates[0].patch.last_used_at).toBe("string");
  });

  it("looks the token up by its stored digest, not the raw secret", async () => {
    state.lookups.length = 0;
    const res = await inboundWebhookRoute.request("/tok-secret", { method: "POST", body: "{}" });
    expect(res.status).toBe(202);
    expect(state.lookups).toHaveLength(1);
    expect(state.lookups[0]).toContain(await hashToken("tok-secret"));
  });

  it("does not touch the stats for an unknown or revoked token", async () => {
    state.updates.length = 0;
    state.tokenRow = null;
    const res = await inboundWebhookRoute.request("/nope", { method: "POST", body: "{}" });
    expect(res.status).toBe(401);
    expect(state.updates).toHaveLength(0);
    state.tokenRow = { id: "tok-1", user_id: "u1", is_active: true, request_count: 4 };
  });

  it("rejects a declared Content-Length over 1 MB with 413", async () => {
    state.updates.length = 0;
    const res = await inboundWebhookRoute.request("/tok-secret", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": "2000000" },
      body: "{}",
    });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "Payload too large" });
    expect(state.updates).toHaveLength(0);
  });

  it("rejects an actual body over 1 MB with 413", async () => {
    state.updates.length = 0;
    const res = await inboundWebhookRoute.request("/tok-secret", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "a".repeat(1_048_577),
    });
    expect(res.status).toBe(413);
    expect(state.updates).toHaveLength(0);
  });
});
