import { describe, expect, it, vi } from "vitest";
import { SkillCatalog, SKILLS_EXTENSION_ID } from "@modelcontextprotocol/server/ext/skills";
import type { Env } from "../env";

const { getUserProfile, listInboundTokens } = vi.hoisted(() => ({
  getUserProfile: vi.fn(),
  listInboundTokens: vi.fn(),
}));

vi.mock("../middleware/auth", () => ({
  mcpAuthMiddleware: async (
    c: { set: (key: string, value: string) => void },
    next: () => Promise<void>,
  ) => {
    c.set("userId", "user-one");
    c.set("teamId", "team-one");
    c.set("role", "member");
    await next();
  },
  getUserId: (c: { get: (key: string) => string }) => c.get("userId"),
}));
vi.mock("../services/billingAccess", () => ({
  resolveBillingAccess: vi.fn().mockResolvedValue({ accessBlocked: false }),
}));
vi.mock("../services/mcpUsage", () => ({
  recordMcpToolCall: vi.fn().mockResolvedValue({ allowed: true }),
  MCP_MONTHLY_CAP: 100000,
}));
vi.mock("../storage", () => ({
  storage: { getUserProfile, listInboundTokens },
}));

import mcpRoute from "./mcp";

async function post(method: string, params: Record<string, unknown> = {}) {
  const response = await mcpRoute.fetch(new Request("https://api.example.com/", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }), {} as Env, { waitUntil: vi.fn() } as unknown as ExecutionContext);
  const text = await response.text();
  const data = response.headers.get("content-type")?.includes("text/event-stream")
    ? text.split("\n").find((line) => line.startsWith("data: "))?.slice(6)
    : text;
  return JSON.parse(data ?? "null") as { result: Record<string, unknown>; error?: unknown };
}

describe("setup catalog failure", () => {
  it("keeps tools available without advertising skills and logs every failure", async () => {
    const load = vi.spyOn(SkillCatalog, "load").mockRejectedValue(new Error("catalog unavailable"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    getUserProfile.mockResolvedValue(null);
    listInboundTokens.mockResolvedValue([]);
    try {
      const initialized = await post("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "failure-test", version: "1.0.0" },
      });
      expect(initialized.error).toBeUndefined();
      expect(((initialized.result.capabilities as Record<string, unknown>).extensions ?? {})).not.toHaveProperty(SKILLS_EXTENSION_ID);

      const tools = await post("tools/list");
      expect(tools.error).toBeUndefined();
      expect((tools.result.tools as Array<{ name: string }>).map((tool) => tool.name)).toContain("get_setup_status");

      const called = await post("tools/call", { name: "get_setup_guide", arguments: {} });
      expect(called.error).toBeUndefined();
      expect(JSON.parse((called.result.content as Array<{ text: string }>)[0].text)).toMatchObject({ next_step: "company_profile" });
      expect(load).toHaveBeenCalledTimes(3);
      expect(log).toHaveBeenCalledTimes(3);
      expect(log).toHaveBeenCalledWith("[MCP] setup skill catalog failed:", expect.any(Error));
    } finally {
      load.mockRestore();
      log.mockRestore();
    }
  });

  // Must run before the retry test below, which caches a successful catalog load for the rest of this file.
  it("reports the setup skill as unavailable on the public health endpoint when the catalog fails", async () => {
    const load = vi.spyOn(SkillCatalog, "load").mockRejectedValue(new Error("catalog unavailable"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await mcpRoute.fetch(
        new Request("https://api.example.com/health", { method: "GET" }),
        {} as Env,
        { waitUntil: vi.fn() } as unknown as ExecutionContext,
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        status: "ok",
        service: "closedeals-mcp",
        setup_skill: "unavailable",
        skills: [],
      });
      expect(log).toHaveBeenCalledWith("[MCP] setup skill catalog failed:", expect.any(Error));
    } finally {
      load.mockRestore();
      log.mockRestore();
    }
  });

  it("retries a failed catalog load on the next request", async () => {
    const load = vi.spyOn(SkillCatalog, "load").mockRejectedValue(new Error("catalog unavailable"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const failed = await post("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "retry-test", version: "1.0.0" },
      });
      expect(((failed.result.capabilities as Record<string, unknown>).extensions ?? {})).not.toHaveProperty(SKILLS_EXTENSION_ID);

      load.mockRestore();
      const retried = await post("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "retry-test", version: "1.0.0" },
      });
      expect(retried.error).toBeUndefined();
      expect(retried.result.capabilities).toMatchObject({
        extensions: { [SKILLS_EXTENSION_ID]: expect.any(Object) },
      });
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      load.mockRestore();
      log.mockRestore();
    }
  });
});
