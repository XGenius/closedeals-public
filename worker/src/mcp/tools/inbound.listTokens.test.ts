/**
 * list_inbound_tokens must not leak the webhook credential. The token is the
 * only secret protecting the public ingest URL, so webhook_url has to be masked
 * exactly like the token field. The full value is never stored.
 */
import { describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const TOKEN = "cd_test_token_" + "0123456789".repeat(3);

vi.mock("../../storage", () => ({
  storage: {
    maskedInboundToken: (t: { tokenHint: string }) => `***${t.tokenHint}`,
    listInboundTokens: vi.fn(async () => [
      {
        id: "t1",
        label: "Forms",
        token: "sha256:0f0f",
        tokenHint: TOKEN.slice(-8),
        isActive: true,
        createdAt: "2026-10-10T00:00:00Z",
        lastUsedAt: null,
        requestCount: 0,
      },
    ]),
  },
}));

import { registerInboundTools } from "./inbound";

type Handler = (args: Record<string, unknown>) => Promise<{ content: { text: string }[] }>;

function listHandler(): Handler {
  let handler: Handler | undefined;
  const server = {
    registerTool: (name: string, _config: unknown, h: Handler) => {
      if (name === "list_inbound_tokens") handler = h;
    },
  } as unknown as McpServer;
  registerInboundTools(server, "user-1");
  if (!handler) throw new Error("list_inbound_tokens not registered");
  return handler;
}

describe("list_inbound_tokens masking", () => {
  it("masks the token inside webhook_url by default", async () => {
    const res = await listHandler()({ show_full: false });
    const text = res.content[0].text;
    expect(text).not.toContain(TOKEN);
    const row = JSON.parse(text).tokens[0];
    expect(row.token).toBe(`***${TOKEN.slice(-8)}`);
    expect(row.webhook_url).toBe(`/v1/inbound/***${TOKEN.slice(-8)}`);
  });

  it("never returns the full value, even when show_full is true", async () => {
    const res = await listHandler()({ show_full: true });
    const text = res.content[0].text;
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain("sha256:");
    const row = JSON.parse(text).tokens[0];
    expect(row.webhook_url).toBe(`/v1/inbound/***${TOKEN.slice(-8)}`);
  });
});
