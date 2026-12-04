import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const m = vi.hoisted(() => ({
  getDeal: vi.fn(),
  updateDeal: vi.fn(),
  createDeal: vi.fn(),
  searchDeals: vi.fn(),
  createActivity: vi.fn(),
  getUserProfile: vi.fn(),
  addContactToDeal: vi.fn(),
  getActivityTimeline: vi.fn(),
  getDealContacts: vi.fn(),
}));
vi.mock("../../storage", () => ({ storage: m }));

import { prepareDealPatch, registerDealTools } from "./deals";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function tools() {
  const handlers = new Map<string, ToolHandler>();
  registerDealTools(
    { registerTool: (n: string, _c: unknown, h: ToolHandler) => handlers.set(n, h) } as unknown as McpServer,
    "user-1",
  );
  return handlers;
}
const body = (r: ToolResult) => JSON.parse(r.content[0].text);

const PROFILE = { salesProcess: { hello: { stages: ["Sourced", "Diligence", "Closed", "Parked"] } } };

describe("prepareDealPatch", () => {
  const now = new Date("2026-10-05T12:00:00Z");
  it("appends a dated note to the existing notes and never stores notes_append", () => {
    const { patch } = prepareDealPatch({ notes_append: "Sent deck" }, { notes: "Earlier" }, now);
    expect(patch.notes).toBe("Earlier\n\n[2026-10-05] Sent deck");
    expect("notes_append" in patch).toBe(false);
  });
  it("uses the notes the caller sent as the base, and works on create", () => {
    expect(prepareDealPatch({ notes: "Mine", notes_append: "More" }, { notes: "Old" }, now).patch.notes).toBe(
      "Mine\n\n[2026-10-05] More",
    );
    expect(prepareDealPatch({ notes_append: "First" }, null, now).patch.notes).toBe("[2026-10-05] First");
  });
  it("detects a stage change and consumes stage_change_reason", () => {
    const { patch, stageChange } = prepareDealPatch(
      { stage: "Diligence", stage_change_reason: "NDA signed" },
      { stage: "Sourced" },
    );
    expect(stageChange).toEqual({ from: "Sourced", to: "Diligence", reason: "NDA signed" });
    expect("stage_change_reason" in patch).toBe(false);
    expect(prepareDealPatch({ stage: "Sourced" }, { stage: "Sourced" }).stageChange).toBeNull();
  });
});

describe("upsert_deal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getUserProfile.mockResolvedValue(PROFILE);
    m.updateDeal.mockImplementation(async (id: string, _u: string, p: { data: Record<string, unknown> }) => ({
      id,
      data: p.data,
    }));
    m.createActivity.mockResolvedValue({});
  });

  it("logs a stage_change activity when upsert changes the stage by deal_id", async () => {
    m.getDeal.mockResolvedValue({ id: "d1", data: { name: "Atlas", stage: "Sourced", product_key: "hello" } });
    const res = body(
      await tools().get("upsert_deal")!({
        deal_id: "d1",
        data: { stage: "Diligence", stage_change_reason: "NDA signed", notes_append: "Call went well" },
      }),
    );
    const stored = m.updateDeal.mock.calls[0][2].data;
    expect(stored.notes).toMatch(/^\[\d{4}-\d{2}-\d{2}\] Call went well$/);
    expect(stored.notes_append).toBeUndefined();
    expect(stored.stage_change_reason).toBeUndefined();
    expect(m.createActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        dealId: "d1",
        data: expect.objectContaining({
          type: "stage_change",
          direction: "internal",
          subject: "Deal stage: Sourced -> Diligence",
          old_stage: "Sourced",
          new_stage: "Diligence",
          reason: "NDA signed",
          content: "NDA signed",
        }),
      }),
    );
    expect(res.stage_change).toEqual({ from: "Sourced", to: "Diligence" });
    expect(res.stage_warning).toBeUndefined();
  });

  it("does not fail the upsert when the activity cannot be written, and warns on unknown stages", async () => {
    m.getDeal.mockResolvedValue({ id: "d1", data: { name: "Atlas", stage: "Sourced", product_key: "hello" } });
    m.createActivity.mockRejectedValue(new Error("db down"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await tools().get("upsert_deal")!({ deal_id: "d1", data: { stage: "Negotiation" } });
    spy.mockRestore();
    expect(result.isError).toBeUndefined();
    expect(body(result).stage_warning).toContain('Stage "Negotiation" is not one of this pipeline\'s stages');
  });

  it("matches an open deal by name, skipping deals in user-named closed stages", async () => {
    m.searchDeals.mockResolvedValue([
      { id: "old", companyId: null, data: { name: "Atlas", stage: "Closed Lost" } },
      { id: "open", companyId: null, data: { name: "Atlas", stage: "Sourced", product_key: "hello" } },
    ]);
    await tools().get("upsert_deal")!({ data: { name: "Atlas", next_step: "Call" } });
    expect(m.updateDeal.mock.calls[0][0]).toBe("open");
  });

  it("turns notes_append into notes on create and warns about the stage", async () => {
    m.searchDeals.mockResolvedValue([]);
    m.createDeal.mockImplementation(async (d: { data: Record<string, unknown> }) => ({ id: "n1", ...d }));
    const res = body(
      await tools().get("upsert_deal")!({
        data: { name: "New", product_key: "hello", stage: "Lead", notes_append: "Intro" },
      }),
    );
    expect(m.createDeal.mock.calls[0][0].data.notes).toMatch(/^\[\d{4}-\d{2}-\d{2}\] Intro$/);
    expect(m.createDeal.mock.calls[0][0].data.notes_append).toBeUndefined();
    expect(res.stage_warning).toBeTruthy();
  });
});

describe("update_deal_stage", () => {
  it("returns a stage_warning for an unconfigured stage", async () => {
    vi.clearAllMocks();
    m.getUserProfile.mockResolvedValue(PROFILE);
    m.getDeal.mockResolvedValue({ id: "d1", data: { name: "A", stage: "Sourced", product_key: "hello" } });
    m.updateDeal.mockResolvedValue({ id: "d1", data: { stage: "Whatever" } });
    m.createActivity.mockResolvedValue({});
    const res = body(await tools().get("update_deal_stage")!({ deal_id: "d1", stage: "Whatever" }));
    expect(res.stage_change.to).toBe("Whatever");
    expect(res.stage_warning).toContain("Whatever");
  });
});

describe("get_deal", () => {
  it("collapses per-attendee duplicates and returns at most ten", async () => {
    vi.clearAllMocks();
    m.getDeal.mockResolvedValue({ id: "d1", data: {} });
    m.getDealContacts.mockResolvedValue([]);
    m.getActivityTimeline.mockResolvedValue(
      Array.from({ length: 25 }, (_, i) => ({
        id: `a${i}`,
        contactId: `c${i}`,
        meetingId: i < 5 ? "m1" : null,
        data: { type: "meeting", subject: "Call" },
      })),
    );
    const res = body(await tools().get("get_deal")!({ id: "d1" }));
    expect(m.getActivityTimeline).toHaveBeenCalledWith("user-1", { dealId: "d1", limit: 25 });
    expect(res.activities).toHaveLength(10);
    expect(res.activities[0].contactIds).toHaveLength(5);
  });
});
