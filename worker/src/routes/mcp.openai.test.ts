import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLIENT_CAPABILITIES_META_KEY,
  CLIENT_INFO_META_KEY,
  PROTOCOL_VERSION_META_KEY,
} from "@modelcontextprotocol/server";
import type { Env } from "../env";
import {
  OPENAI_SERVER_INSTRUCTIONS,
  OPENAI_TOOL_NAMES,
} from "../mcp/openaiSurface";

const {
  auth,
  billingAccess,
  createTask,
  generateReport,
  getBriefing,
  getPipelineSummary,
  processPostMeetingNotes,
  updateMeeting,
  updateUserProfile,
  usage,
} = vi.hoisted(() => ({
  auth: { scopes: "mcp" },
  billingAccess: vi.fn(),
  createTask: vi.fn(),
  generateReport: vi.fn(),
  getBriefing: vi.fn(),
  getPipelineSummary: vi.fn(),
  processPostMeetingNotes: vi.fn(),
  updateMeeting: vi.fn(),
  updateUserProfile: vi.fn(),
  usage: vi.fn(),
}));

vi.mock("../middleware/auth", async (importOriginal) => ({
  ...await importOriginal<typeof import("../middleware/auth")>(),
  mcpAuthMiddleware: async (
    c: { set: (key: string, value: string) => void },
    next: () => Promise<void>,
  ) => {
    c.set("userId", "user-one");
    c.set("teamId", "team-one");
    c.set("role", "admin");
    c.set("tokenScope", auth.scopes);
    await next();
  },
  getUserId: (c: { get: (key: string) => string }) => c.get("userId"),
}));
vi.mock("../services/billingAccess", () => ({ resolveBillingAccess: billingAccess }));
vi.mock("../services/mcpUsage", () => ({ recordMcpToolCall: usage, MCP_MONTHLY_CAP: 100000 }));
vi.mock("../services/postMeetingProcessor", () => ({ processPostMeetingNotes }));
vi.mock("../services/reportGenerator", () => ({ generateReport }));
vi.mock("../storage", () => ({
  storage: {
    createTask,
    getBriefing,
    getPipelineSummary,
    updateMeeting,
    updateUserProfile,
  },
}));

import mcpRoute from "./mcp";

const legacyVersion = "2025-06-18";
const modernVersion = "2026-07-28";
const executionCtx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
const contactId = "11111111-1111-4111-8111-111111111111";
const meetingId = "22222222-2222-4222-8222-222222222222";

function legacyMessage(method: string, params: Record<string, unknown> = {}) {
  return { jsonrpc: "2.0", id: 1, method, params };
}

function modernMessage(method: string, params: Record<string, unknown> = {}) {
  return {
    jsonrpc: "2.0",
    id: 1,
    method,
    params: {
      _meta: {
        [PROTOCOL_VERSION_META_KEY]: modernVersion,
        [CLIENT_CAPABILITIES_META_KEY]: {},
        [CLIENT_INFO_META_KEY]: { name: "official-test", version: "1.0.0" },
      },
      ...params,
    },
  };
}

async function post(
  body: Record<string, unknown>,
  version: string,
  query = "surface=openai",
) {
  const requestUrl = `https://api.example.com/${query ? `?${query}` : ""}`;
  const response = await mcpRoute.fetch(new Request(requestUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": version,
      ...(version === modernVersion && typeof body.method === "string"
        ? { "Mcp-Method": body.method }
        : {}),
      ...(version === modernVersion && body.params && typeof body.params === "object" &&
        "name" in body.params && typeof body.params.name === "string"
        ? { "Mcp-Name": body.params.name }
        : {}),
    },
    body: JSON.stringify(body),
  }), {} as Env, executionCtx);
  const text = await response.text();
  const data = response.headers.get("content-type")?.includes("text/event-stream")
    ? text.split("\n").find((line) => line.startsWith("data: "))?.slice(6)
    : text;
  return {
    response,
    payload: JSON.parse(data ?? "null") as Record<string, unknown>,
  };
}

function result(payload: Record<string, unknown>): Record<string, unknown> {
  expect(payload.error).toBeUndefined();
  return payload.result as Record<string, unknown>;
}

function toolText(payload: Record<string, unknown>): string {
  const content = result(payload).content as Array<{ text: string }>;
  return content[0]?.text ?? "";
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.scopes = "mcp";
  billingAccess.mockResolvedValue({ accessBlocked: false });
  usage.mockResolvedValue({ allowed: true });
  getPipelineSummary.mockResolvedValue({ total: 2, by_stage: { qualified: 2 } });
  getBriefing.mockResolvedValue({
    briefing: { summary: "Ready for a proposal review" },
    generatedAt: new Date("2026-11-30T12:00:00.000Z"),
    expiresAt: new Date("2026-12-30T12:00:00.000Z"),
  });
  generateReport.mockResolvedValue({
    id: "pipeline-unsafe-export-id",
    type: "pipeline",
    title: "Pipeline Report",
    generatedAt: "2026-12-01T12:00:00.000Z",
    dateRange: { start: "2026-11-01", end: "2026-12-01" },
    sections: [{ title: "Pipeline Overview", metrics: { "Total Active Deals": 2 } }],
  });
  updateMeeting.mockImplementation(async (id: string, userId: string, input: { data: Record<string, unknown> }) => ({
    id,
    userId,
    data: { title: "Proposal review", ...input.data },
    createdAt: new Date("2026-11-30T12:00:00.000Z"),
  }));
  updateUserProfile.mockImplementation(async (_userId: string, input: Record<string, unknown>) => ({
    ...input,
    scheduledTaskPreferences: { connector_token: "must-not-be-returned" },
  }));
  createTask.mockImplementation(async (input: Record<string, unknown>) => ({
    id: "task-one",
    contactId: input.contactId,
    dealId: input.dealId,
    meetingId: input.meetingId,
    data: input.data,
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
  }));
});

describe("official OpenAI MCP surface", () => {
  it.each([
    [legacyVersion, legacyMessage("tools/list")],
    [modernVersion, modernMessage("tools/list")],
  ])("advertises the fixed allowlist on %s", async (version, body) => {
    const listed = await post(body, version);
    expect(listed.response.status).toBe(200);
    const tools = result(listed.payload).tools as Array<{
      name: string;
      title?: string;
      description?: string;
      annotations?: { title?: string; readOnlyHint?: boolean; destructiveHint?: boolean };
    }>;
    expect(tools.map((tool) => tool.name).sort()).toEqual([...OPENAI_TOOL_NAMES].sort());
    for (const tool of tools) {
      expect(tool.title).toBeTruthy();
      expect(tool.description).toMatch(/^Use this /);
      expect(tool.annotations?.title).toBe(tool.title);
      expect(
        tool.annotations?.readOnlyHint !== undefined ||
        tool.annotations?.destructiveHint !== undefined,
      ).toBe(true);
    }
    expect(tools.map((tool) => tool.name)).not.toContain("send_email");
    expect(tools.some((tool) => tool.name.startsWith("team_"))).toBe(false);
  });

  it("uses compact host-neutral instructions and exposes no prompts, resources or skills", async () => {
    const initialized = await post(legacyMessage("initialize", {
      protocolVersion: legacyVersion,
      capabilities: {},
      clientInfo: { name: "official-test", version: "1.0.0" },
    }), legacyVersion);
    expect(result(initialized.payload).instructions).toBe(OPENAI_SERVER_INSTRUCTIONS);
    expect(OPENAI_SERVER_INSTRUCTIONS).not.toMatch(/Claude|ChatGPT|Codex|subscription|trial/i);

    for (const method of ["prompts/list", "resources/list"]) {
      const attempted = await post(legacyMessage(method), legacyVersion);
      expect(attempted.payload.error).toMatchObject({ code: -32601 });
    }
  });

  it("publishes restrictive workflow-tool schemas", async () => {
    const listed = await post(legacyMessage("tools/list"), legacyVersion);
    const tools = result(listed.payload).tools as Array<{
      name: string;
      inputSchema: Record<string, unknown>;
    }>;
    const schema = (name: string) => JSON.stringify(
      tools.find((tool) => tool.name === name)?.inputSchema,
    );

    expect(schema("generate_report")).toContain("pipeline");
    expect(schema("generate_report")).toContain("activity");
    expect(schema("generate_report")).toContain("contacts");
    expect(schema("generate_report")).not.toContain("revenue");
    expect(schema("generate_report")).not.toContain("custom");
    expect(schema("update_meeting_notes")).toContain("notes");
    expect(schema("update_meeting_notes")).not.toContain("deal_id");
    expect(schema("update_meeting_notes")).not.toContain("action_items");
    expect(schema("update_company_hub")).toContain("sales_process");
    expect(schema("update_company_hub")).not.toContain("scheduled_tasks");
  });

  it("serves a scoped read on the legacy wire", async () => {
    const called = await post(legacyMessage("tools/call", {
      name: "get_pipeline_summary",
      arguments: { product_key: "sales-product" },
    }), legacyVersion);
    expect(JSON.parse(toolText(called.payload))).toEqual({
      total: 2,
      by_stage: { qualified: 2 },
    });
    expect(getPipelineSummary).toHaveBeenCalledWith("user-one", "sales-product");
  });

  it("serves a standalone task write on the modern wire", async () => {
    const called = await post(modernMessage("tools/call", {
      name: "create_task",
      arguments: { data: { description: "Send proposal", priority: "high" } },
    }), modernVersion);
    expect(JSON.parse(toolText(called.payload))).toMatchObject({
      id: "task-one",
      description: "Send proposal",
      priority: "high",
    });
    expect(createTask).toHaveBeenCalledWith({
      userId: "user-one",
      contactId: null,
      dealId: null,
      meetingId: null,
      data: expect.objectContaining({ description: "Send proposal" }),
    });
  });

  it("serves cached briefings without exposing the hidden presentation tool", async () => {
    const called = await post(legacyMessage("tools/call", {
      name: "get_briefing",
      arguments: { entity_type: "contact", entity_id: contactId },
    }), legacyVersion);
    expect(JSON.parse(toolText(called.payload))).toMatchObject({
      found: true,
      briefing: { summary: "Ready for a proposal review" },
    });
    expect(result(called.payload).content).toHaveLength(1);
    expect(getBriefing).toHaveBeenCalledWith("user-one", "contact", contactId);
  });

  it("generates only a scoped built-in report and removes unusable export links", async () => {
    const called = await post(modernMessage("tools/call", {
      name: "generate_report",
      arguments: {
        type: "pipeline",
        date_range_start: "2026-11-01",
        date_range_end: "2026-12-01",
        product_key: "northstar",
      },
    }), modernVersion);
    const report = JSON.parse(toolText(called.payload));
    expect(report).toMatchObject({ type: "pipeline", title: "Pipeline Report" });
    expect(report).not.toHaveProperty("report_id");
    expect(report).not.toHaveProperty("export_urls");
    expect(result(called.payload).content).toHaveLength(1);
    expect(generateReport).toHaveBeenCalledWith("user-one", "pipeline", {
      dateRangeStart: "2026-11-01",
      dateRangeEnd: "2026-12-01",
      customQuery: undefined,
      productKey: "northstar",
    });
  });

  it("saves bounded notes on an existing scoped meeting without processing", async () => {
    const called = await post(modernMessage("tools/call", {
      name: "update_meeting_notes",
      arguments: { id: meetingId, data: { notes: "Budget confirmed.", agenda: "Review terms" } },
    }), modernVersion);
    expect(JSON.parse(toolText(called.payload))).toEqual({
      meeting_id: meetingId,
      updated: true,
      fields: ["notes", "agenda"],
    });
    expect(updateMeeting).toHaveBeenCalledWith(meetingId, "user-one", {
      data: { notes: "Budget confirmed.", agenda: "Review terms" },
    });
    expect(processPostMeetingNotes).not.toHaveBeenCalled();
  });

  it("updates only a JSON business section without returning other profile data", async () => {
    const called = await post(legacyMessage("tools/call", {
      name: "update_company_hub",
      arguments: {
        section: "icp",
        data: { northstar: { target_buyer: "Operations leaders", employee_range: [50, 500] } },
      },
    }), legacyVersion);
    expect(JSON.parse(toolText(called.payload))).toEqual({ section: "icp", updated: true });
    expect(updateUserProfile).toHaveBeenCalledWith("user-one", {
      icp: { northstar: { target_buyer: "Operations leaders", employee_range: [50, 500] } },
    });
    expect(toolText(called.payload)).not.toContain("connector_token");
  });

  it.each([
    [legacyVersion, legacyMessage("tools/call", { name: "send_email", arguments: {} })],
    [modernVersion, modernMessage("tools/call", { name: "send_email", arguments: {} })],
  ])("rejects direct invocation of a hidden tool on %s", async (version, body) => {
    const called = await post(body, version);
    expect(JSON.stringify(called.payload)).toMatch(/not found|unknown tool/i);
  });

  it.each([
    { type: "revenue" },
    { type: "custom", custom_query: "include everything" },
    { type: "activity", product_key: "would-be-ignored" },
    { type: "contacts", product_key: "would-be-ignored" },
  ])("rejects unsupported or misleading official report input before generation", async (arguments_) => {
    const called = await post(legacyMessage("tools/call", {
      name: "generate_report",
      arguments: arguments_,
    }), legacyVersion);
    expect(JSON.stringify(called.payload)).toMatch(/invalid|unrecognized|argument/i);
    expect(generateReport).not.toHaveBeenCalled();
  });

  it.each([
    { id: meetingId, data: { outcome: "positive" } },
    { id: meetingId, data: { notes: "Saved", deal_id: contactId } },
    { id: meetingId, data: { notes: "Saved" }, process: true },
    { id: meetingId, data: { notes: "Saved" }, action_items: [{ description: "Send it" }] },
  ])("rejects unbounded meeting-note input before mutation", async (arguments_) => {
    const called = await post(legacyMessage("tools/call", {
      name: "update_meeting_notes",
      arguments: arguments_,
    }), legacyVersion);
    expect(JSON.stringify(called.payload)).toMatch(/invalid|unrecognized|argument/i);
    expect(updateMeeting).not.toHaveBeenCalled();
    expect(processPostMeetingNotes).not.toHaveBeenCalled();
  });

  it.each(["products", "company_overview", "tone_prefs", "scheduled_tasks"])(
    "rejects the unsupported Company Hub section %s before mutation",
    async (section) => {
      const called = await post(legacyMessage("tools/call", {
        name: "update_company_hub",
        arguments: { section, data: { value: "unsafe" } },
      }), legacyVersion);
      expect(JSON.stringify(called.payload)).toMatch(/invalid|argument/i);
      expect(updateUserProfile).not.toHaveBeenCalled();
    },
  );

  it.each(["icp", "sales_process"])("rejects empty official hub data before replacing %s", async (section) => {
    const called = await post(legacyMessage("tools/call", {
      name: "update_company_hub",
      arguments: { section, data: {} },
    }), legacyVersion);
    expect(JSON.stringify(called.payload)).toMatch(/invalid|argument/i);
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it("rejects relationship IDs on official task creation before storage", async () => {
    const called = await post(legacyMessage("tools/call", {
      name: "create_task",
      arguments: {
        data: { description: "Unsafe link" },
        contact_id: "contact-from-another-account",
      },
    }), legacyVersion);
    expect(JSON.stringify(called.payload)).toMatch(/invalid|unrecognized|argument/i);
    expect(createTask).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { description: " " },
    { description: "Send proposal", id: "caller-supplied-id" },
  ])("rejects invalid standalone task data before storage", async (data) => {
    const called = await post(legacyMessage("tools/call", {
      name: "create_task",
      arguments: { data },
    }), legacyVersion);
    expect(JSON.stringify(called.payload)).toMatch(/invalid|unrecognized|argument/i);
    expect(createTask).not.toHaveBeenCalled();
  });

  it("returns a neutral error instead of a storage failure detail", async () => {
    getPipelineSummary.mockRejectedValue(new Error("database host and table detail"));
    const called = await post(legacyMessage("tools/call", {
      name: "get_pipeline_summary",
      arguments: {},
    }), legacyVersion);
    expect(toolText(called.payload)).toBe(
      "CloseDeals could not complete this request. Check the supplied values and try again.",
    );
    expect(JSON.stringify(called.payload)).not.toContain("database host");
  });

  it("redacts the canonical report error prefix and runtime detail", async () => {
    generateReport.mockRejectedValue(new Error("provider RPC and table detail"));
    const called = await post(legacyMessage("tools/call", {
      name: "generate_report",
      arguments: { type: "pipeline" },
    }), legacyVersion);
    expect(toolText(called.payload)).toBe(
      "CloseDeals could not complete this request. Check the supplied values and try again.",
    );
    expect(JSON.stringify(called.payload)).not.toContain("provider RPC");
  });

  it("keeps inactive-account messaging neutral on the official profile", async () => {
    billingAccess.mockResolvedValue({ accessBlocked: true });
    const called = await post(legacyMessage("tools/call", {
      name: "get_pipeline_summary",
      arguments: {},
    }), legacyVersion);
    expect(JSON.stringify(called.payload)).toContain("access is inactive");
    expect(JSON.stringify(called.payload)).not.toMatch(/trial|subscribe/i);
  });

  it("requires the mcp scope for the official surface", async () => {
    auth.scopes = "some-other-scope";
    const rejected = await post(legacyMessage("tools/list"), legacyVersion);
    expect(rejected.response.status).toBe(403);
    expect(rejected.response.headers.get("WWW-Authenticate")).toContain('scope="mcp"');
    expect(rejected.payload).toEqual({ error: "insufficient_scope" });
    const legacy = await post(legacyMessage("tools/list"), legacyVersion, "");
    expect(legacy.response.status).toBe(200);
  });

  it("blocks official tool use when account access cannot be verified", async () => {
    billingAccess.mockRejectedValue(new Error("access service unavailable"));
    const request = legacyMessage("tools/call", { name: "get_pipeline_summary", arguments: {} });
    const rejected = await post(request, legacyVersion);
    expect(JSON.stringify(rejected.payload)).toContain("could not verify access");
    expect(getPipelineSummary).not.toHaveBeenCalled();

    const legacy = await post(request, legacyVersion, "");
    expect(result(legacy.payload)).toBeDefined();
    expect(getPipelineSummary).toHaveBeenCalledOnce();
  });

  it.each(["surface=", "surface=claude", "surface=OPENAI", "surface=openai&surface=openai"])(
    "rejects malformed surface selection: %s",
    async (query) => {
      const attempted = await post(legacyMessage("tools/list"), legacyVersion, query);
      expect(attempted.response.status).toBe(400);
      expect(attempted.payload).toMatchObject({ error: { code: -32600 } });
      expect(billingAccess).not.toHaveBeenCalled();
    },
  );

  it("leaves the legacy surface catalog unchanged at the exact /mcp path", async () => {
    const listed = await post(legacyMessage("tools/list"), legacyVersion, "");
    const names = (result(listed.payload).tools as Array<{ name: string }>).map((tool) => tool.name);
    expect(names.length).toBeGreaterThan(60);
    expect(names).toContain("send_email");
    expect(names).toContain("get_setup_guide");
  });
});
