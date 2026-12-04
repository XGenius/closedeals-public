import { describe, expect, it, vi } from "vitest";
import type { Env } from "../env";

vi.mock("../db", () => ({
  supabaseAdmin: vi.fn(() => {
    throw new Error("Unauthenticated challenge must not touch storage");
  }),
}));

import mcpRoute from "./mcp";

describe("official MCP OAuth challenge", () => {
  it("keeps the canonical path-specific resource metadata on the query-selected endpoint", async () => {
    const response = await mcpRoute.fetch(
      new Request("https://app.example.com/?surface=openai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
      }),
      { APP_URL: "https://app.example.com" } as Env,
      { waitUntil: vi.fn() } as unknown as ExecutionContext,
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toBe(
      'Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp"',
    );
  });
});
