import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const m = vi.hoisted(() => ({
  getDeal: vi.fn(),
  getCompany: vi.fn(),
  getDealContacts: vi.fn(),
  getActivityTimeline: vi.fn(),
  listTasks: vi.fn(),
  getUpcomingMeetings: vi.fn(),
  listDeals: vi.fn(),
  getOverdueTasks: vi.fn(),
  getUserProfile: vi.fn(),
  listContacts: vi.fn(),
}));
vi.mock("../../storage", () => ({ storage: m }));
vi.mock("../../services/hybridSearch", () => ({ degradedNote: vi.fn(), searchWithContext: vi.fn() }));

import { registerContextTools } from "./context";

type ToolHandler = (args: Record<string, unknown>) => Promise<{ content: Array<{ text: string }>; isError?: boolean }>;

function handler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  registerContextTools(
    { registerTool: (n: string, _c: unknown, h: ToolHandler) => handlers.set(n, h) } as unknown as McpServer,
    "user-1",
  );
  return handlers.get("get_deal_context")!;
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);

describe("get_deal_context", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns one deal's full context when deal_id is given", async () => {
    m.getDeal.mockResolvedValue({
      id: "d1",
      companyId: "co1",
      lastActivityAt: daysAgo(3),
      createdAt: daysAgo(30),
      data: { name: "Atlas", stage: "Diligence" },
    });
    m.getCompany.mockResolvedValue({ id: "co1", data: { name: "Acme" } });
    m.getDealContacts.mockResolvedValue([{ id: "c1", companyId: "co1", data: { name: "Maya" } }]);
    const long = "x".repeat(2000);
    m.getActivityTimeline.mockResolvedValue([
      { id: "a1", contactId: "c1", meetingId: "m1", occurredAt: daysAgo(2), data: { type: "meeting", subject: "Call", content: long } },
      { id: "a2", contactId: "c2", meetingId: "m1", occurredAt: daysAgo(2), data: { type: "meeting", subject: "Call", content: long } },
      { id: "a3", contactId: null, meetingId: null, occurredAt: daysAgo(10), data: { type: "stage_change", old_stage: "Sourced", new_stage: "Diligence" } },
    ]);
    m.listTasks.mockResolvedValue([
      { id: "t1", createdAt: daysAgo(5), data: { description: "Send deck", due_date: "2020-01-01", priority: "high", type: "action_item" } },
      { id: "t2", createdAt: daysAgo(4), data: { description: "Later", due_date: "2999-01-01" } },
    ]);
    m.getUpcomingMeetings.mockResolvedValue([
      { id: "m9", dealId: "d1", startsAt: daysAgo(-3), data: { title: "Next" } },
      { id: "m8", dealId: "other", startsAt: daysAgo(-3), data: { title: "Other" } },
    ]);

    const res = await handler()({ deal_id: "d1", stage: "ignored" });
    const out = JSON.parse(res.content[0].text);
    expect(res.isError).toBeUndefined();
    expect(out.deal).toMatchObject({ id: "d1", companyId: "co1", name: "Atlas" });
    expect(out.company.name).toBe("Acme");
    expect(out.contacts).toHaveLength(1);
    expect(out.days_since_last_activity).toBe(3);
    expect(out.last_stage_change).toMatchObject({ from: "Sourced", to: "Diligence", days_in_stage: 10 });
    expect(out.open_tasks.map((t: { id: string }) => t.id)).toEqual(["t1", "t2"]);
    expect(out.overdue_task_count).toBe(1);
    expect(out.recent_activity).toHaveLength(2);
    expect(out.recent_activity[0].content).toHaveLength(1500);
    expect(out.recent_activity[0].content_truncated).toBe(true);
    expect(out.recent_activity[0].contactIds).toEqual(["c1", "c2"]);
    expect(out.upcoming_meetings.map((x: { id: string }) => x.id)).toEqual(["m9"]);
    expect(m.listDeals).not.toHaveBeenCalled();
  });

  it("reports a missing deal as an error", async () => {
    m.getDeal.mockResolvedValue(undefined);
    const res = await handler()({ deal_id: "nope" });
    expect(res.isError).toBe(true);
  });
});
