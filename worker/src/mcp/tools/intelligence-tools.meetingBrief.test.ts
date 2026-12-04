import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const m = vi.hoisted(() => ({
  findContactByEmail: vi.fn(),
  getCompany: vi.fn(),
  getOpenDealIdsForContact: vi.fn(),
  listDeals: vi.fn(),
  getDeal: vi.fn(),
  getActivityTimeline: vi.fn(),
  listTasks: vi.fn(),
}));
vi.mock("../../storage", () => ({ storage: m }));
vi.mock("../../services/briefGenerator", () => ({ generateMorningBrief: vi.fn() }));
vi.mock("../../services/hybridSearch", () => ({ searchWithContext: vi.fn(async () => []) }));

import { registerIntelligenceActionTools } from "./intelligence-tools";

type ToolHandler = (args: Record<string, unknown>) => Promise<{ content: Array<{ text: string }> }>;

function handler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  registerIntelligenceActionTools(
    { registerTool: (n: string, _c: unknown, h: ToolHandler) => handlers.set(n, h) } as unknown as McpServer,
    "user-1",
  );
  return handlers.get("generate_meeting_brief")!;
}

describe("generate_meeting_brief deal lookup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.findContactByEmail.mockResolvedValue({ id: "c1", companyId: "co1", data: { name: "Maya" } });
    m.getCompany.mockResolvedValue({ id: "co1", data: { name: "Acme" } });
    m.getOpenDealIdsForContact.mockResolvedValue(["d1"]);
    m.listDeals.mockResolvedValue([
      { id: "d2", companyId: "co1", lastActivityAt: null, data: { name: "Company deal", stage: "Sourced" } },
      { id: "d3", companyId: "co1", lastActivityAt: null, data: { name: "Done", stage: "Closed Won" } },
    ]);
    m.getDeal.mockResolvedValue({
      id: "d1",
      companyId: "co1",
      lastActivityAt: new Date(Date.now() - 4 * 86400000),
      data: { name: "Contact deal", stage: "Diligence" },
    });
    m.getActivityTimeline.mockResolvedValue([
      { id: "a1", contactId: "c1", meetingId: "m1", data: { type: "meeting", subject: "Call" } },
      { id: "a2", contactId: "c1", meetingId: "m1", data: { type: "meeting", subject: "Call" } },
    ]);
    m.listTasks.mockResolvedValue([{ id: "t1", dealId: "d1", data: { description: "Send deck", due_date: null } }]);
  });

  it("finds open deals through the contact roster and company, not the newest 50", async () => {
    const res = await handler()({
      meeting_title: "Intro",
      attendee_emails: ["maya@example.com"],
    });
    const out = JSON.parse(res.content[0].text);
    const deals = out.relationship_context.deals;
    expect(deals.map((d: { id: string }) => d.id)).toEqual(["d1", "d2"]);
    expect(deals[0].days_since_last_activity).toBe(4);
    expect(deals[1].days_since_last_activity).toBeNull();
    expect(m.listDeals).toHaveBeenCalledWith("user-1", { companyId: "co1", limit: 20 });
    expect(out.relationship_context.recent_activities).toHaveLength(1);
    expect(out.relationship_context.open_tasks[0]).toMatchObject({ id: "t1", deal_id: "d1", description: "Send deck" });
  });
});
