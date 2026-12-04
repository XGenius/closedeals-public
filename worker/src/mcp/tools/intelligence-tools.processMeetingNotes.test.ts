import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const m = vi.hoisted(() => ({
  getMeeting: vi.fn(),
  updateMeeting: vi.fn(),
  getDeal: vi.fn(),
  getMeetingAttendees: vi.fn(),
  createActivity: vi.fn(),
  createTask: vi.fn(),
  listTasks: vi.fn(),
  getContact: vi.fn(),
  getCompany: vi.fn(),
  listContacts: vi.fn(),
  findMeetingCandidatesForNotes: vi.fn(),
  createMeeting: vi.fn(),
  addMeetingAttendee: vi.fn(),
}));

vi.mock("../../storage", () => ({ storage: m }));
vi.mock("../../services/briefGenerator", () => ({ generateMorningBrief: vi.fn() }));
vi.mock("../../services/hybridSearch", () => ({ searchWithContext: vi.fn() }));

import { registerIntelligenceActionTools } from "./intelligence-tools";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function handler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  registerIntelligenceActionTools(
    { registerTool: (n: string, _c: unknown, h: ToolHandler) => handlers.set(n, h) } as unknown as McpServer,
    "user-1",
  );
  return handlers.get("process_meeting_notes")!;
}

describe("process_meeting_notes deal link", () => {
  let meeting: { id: string; dealId: string | null; endsAt: Date; data: Record<string, unknown> };

  beforeEach(() => {
    vi.clearAllMocks();
    meeting = { id: "m1", dealId: null, endsAt: new Date("2026-10-01T00:00:00Z"), data: { title: "Discovery" } };
    m.getMeeting.mockImplementation(async () => meeting);
    m.updateMeeting.mockImplementation(async (_id, _u, patch) => {
      meeting = { ...meeting, ...patch };
      return meeting;
    });
    m.getDeal.mockResolvedValue({ id: "d1", data: {} });
    m.getMeetingAttendees.mockResolvedValue([{ id: "c1", data: { name: "Maya Chen" } }]);
    m.createActivity.mockResolvedValue({});
    m.createTask.mockResolvedValue({ id: "t1" });
    m.listTasks.mockResolvedValue([]);
  });

  it("links the activity and tasks to deal_id when the meeting has no deal", async () => {
    await handler()({
      meeting_id: "m1",
      deal_id: "d1",
      notes: "went well",
      action_items: [{ description: "Send deck" }],
    });
    expect(m.updateMeeting).toHaveBeenCalledWith("m1", "user-1", { dealId: "d1" });
    expect(m.createActivity.mock.calls[0][0].dealId).toBe("d1");
    expect(m.createTask.mock.calls[0][0].dealId).toBe("d1");
  });

  it("falls back to the meeting's own dealId when deal_id is omitted", async () => {
    meeting.dealId = "d9";
    await handler()({ meeting_id: "m1", notes: "n", action_items: [{ description: "x" }] });
    expect(m.updateMeeting).not.toHaveBeenCalledWith("m1", "user-1", { dealId: expect.anything() });
    expect(m.createActivity.mock.calls[0][0].dealId).toBe("d9");
    expect(m.createTask.mock.calls[0][0].dealId).toBe("d9");
  });

  it("rejects an unknown deal_id without touching the meeting", async () => {
    m.getDeal.mockResolvedValue(undefined);
    const res = await handler()({ meeting_id: "m1", deal_id: "nope", notes: "n" });
    expect(res.isError).toBe(true);
    expect(m.updateMeeting).not.toHaveBeenCalled();
    expect(m.createActivity).not.toHaveBeenCalled();
  });
});

describe("process_meeting_notes calendar meeting lookup", () => {
  const NOW = new Date("2026-10-10T15:00:00Z");
  const synced = (id: string, startsAt: string, data: Record<string, unknown> = {}) => ({
    id,
    dealId: null,
    startsAt: new Date(startsAt),
    endsAt: new Date(startsAt),
    data: { title: `Call ${id}`, ...data },
  });
  let byId: Record<string, ReturnType<typeof synced>>;

  const parse = (res: ToolResult) => JSON.parse(res.content[0].text);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    byId = {};
    m.getMeeting.mockImplementation(async (id: string) => byId[id] ?? synced(id, "2026-10-09T14:00:00Z"));
    m.updateMeeting.mockResolvedValue({});
    m.getDeal.mockResolvedValue({ id: "d1", data: {} });
    m.getContact.mockResolvedValue({ id: "c1", data: { name: "Maya Chen" } });
    m.getCompany.mockResolvedValue({ id: "co1", data: {} });
    m.listContacts.mockResolvedValue([{ id: "c1" }, { id: "c2" }]);
    m.getMeetingAttendees.mockResolvedValue([{ id: "c1", data: { name: "Maya Chen" } }]);
    m.createActivity.mockResolvedValue({});
    m.createTask.mockResolvedValue({ id: "t1" });
    m.addMeetingAttendee.mockResolvedValue({});
    m.listTasks.mockResolvedValue([]);
    m.createMeeting.mockImplementation(async (input: { startsAt: Date }) => {
      byId.new = synced("new", input.startsAt.toISOString(), { title: "Meeting with Maya Chen" });
      return byId.new;
    });
    m.findMeetingCandidatesForNotes.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("attaches to the synced meeting found by contact and meeting_date without creating one", async () => {
    byId.cal1 = synced("cal1", "2026-10-08T16:00:00Z");
    m.findMeetingCandidatesForNotes.mockResolvedValue([byId.cal1]);
    const res = await handler()({ contact_id: "c1", meeting_date: "2026-10-08", notes: "n" });
    const body = parse(res);
    expect(m.createMeeting).not.toHaveBeenCalled();
    expect(body.meeting_id).toBe("cal1");
    expect(body.meeting_matched).toBe(true);
    expect(body.meeting_auto_created).toBe(false);
    expect(body.meeting_starts_at).toBe("2026-10-08T16:00:00.000Z");
    expect(body.meeting_note).toBeUndefined();
    expect(m.addMeetingAttendee).toHaveBeenCalledWith({ meetingId: "cal1", contactId: "c1", data: {} }, "user-1");
    const query = m.findMeetingCandidatesForNotes.mock.calls[0];
    expect(query[0]).toBe("user-1");
    expect(query[1].contactIds).toEqual(["c1"]);
    expect(query[1].windowStart.toISOString()).toBe("2026-10-07T00:00:00.000Z");
    expect(query[1].windowEnd.toISOString()).toBe("2026-10-10T00:00:00.000Z");
    expect(m.getMeeting).toHaveBeenCalledWith("cal1", "user-1");
    expect(m.updateMeeting).toHaveBeenCalledWith("cal1", "user-1", {
      data: { post_meeting_processed_at: expect.any(String) },
    });
  });

  it("without a date picks the most recent unprocessed meeting in the last 7 days", async () => {
    byId.older = synced("older", "2026-10-06T14:00:00Z");
    byId.recent = synced("recent", "2026-10-09T14:00:00Z");
    byId.done = synced("done", "2026-10-10T09:00:00Z", { post_meeting_processed_at: "2026-10-10T10:00:00Z" });
    m.findMeetingCandidatesForNotes.mockResolvedValue([byId.older, byId.done, byId.recent]);
    const body = parse(await handler()({ contact_id: "c1", notes: "n" }));
    expect(body.meeting_id).toBe("recent");
    expect(body.meeting_matched).toBe(true);
    expect(m.createMeeting).not.toHaveBeenCalled();
    const { windowStart, windowEnd } = m.findMeetingCandidatesForNotes.mock.calls[0][1];
    expect(windowStart.toISOString()).toBe("2026-10-03T15:00:00.000Z");
    expect(windowEnd.toISOString()).toBe(NOW.toISOString());
  });

  it("creates a new meeting when every recent candidate is already processed and no date is given", async () => {
    byId.done = synced("done", "2026-10-09T09:00:00Z", { post_meeting_processed_at: "2026-10-09T10:00:00Z" });
    m.findMeetingCandidatesForNotes.mockResolvedValue([byId.done]);
    const body = parse(await handler()({ contact_id: "c1", notes: "n" }));
    expect(m.createMeeting).toHaveBeenCalledTimes(1);
    expect(m.createMeeting.mock.calls[0][0].startsAt.toISOString()).toBe(NOW.toISOString());
    expect(body.meeting_auto_created).toBe(true);
    expect(body.meeting_matched).toBe(false);
    expect(body.meeting_note).toContain("No synced calendar meeting matched");
  });

  it("dates a created meeting at the anchor when meeting_date is given and nothing matches", async () => {
    const body = parse(await handler()({ contact_id: "c1", meeting_date: "2026-10-05", notes: "n" }));
    const created = m.createMeeting.mock.calls[0][0];
    expect(created.startsAt.toISOString()).toBe("2026-10-05T12:00:00.000Z");
    expect(created.endsAt.toISOString()).toBe("2026-10-05T12:00:00.000Z");
    expect(body.meeting_auto_created).toBe(true);
    expect(body.meeting_starts_at).toBe("2026-10-05T12:00:00.000Z");
  });

  it("uses a date-time meeting_date directly and ignores an invalid one", async () => {
    await handler()({ contact_id: "c1", meeting_date: "2026-10-05T09:30:00-04:00", notes: "n" });
    expect(m.createMeeting.mock.calls[0][0].startsAt.toISOString()).toBe("2026-10-05T13:30:00.000Z");

    m.createMeeting.mockClear();
    const res = await handler()({ contact_id: "c1", meeting_date: "last tuesday", notes: "n" });
    expect(res.isError).toBeUndefined();
    expect(m.createMeeting.mock.calls[0][0].startsAt.toISOString()).toBe(NOW.toISOString());
  });

  it("accepts deal_id alone, searches by deal, and links the matched meeting to the deal", async () => {
    byId.cal1 = synced("cal1", "2026-10-09T14:00:00Z");
    m.findMeetingCandidatesForNotes.mockResolvedValue([byId.cal1]);
    const res = await handler()({ deal_id: "d1", notes: "n" });
    expect(res.isError).toBeUndefined();
    expect(m.findMeetingCandidatesForNotes.mock.calls[0][1]).toMatchObject({ contactIds: [], dealId: "d1" });
    expect(m.updateMeeting).toHaveBeenCalledWith("cal1", "user-1", { dealId: "d1" });
    expect(m.createMeeting).not.toHaveBeenCalled();
  });

  it("includes the company's contacts as candidates", async () => {
    await handler()({ company_id: "co1", notes: "n" });
    expect(m.listContacts).toHaveBeenCalledWith("user-1", { companyId: "co1", limit: 200 });
    expect(m.findMeetingCandidatesForNotes.mock.calls[0][1].contactIds).toEqual(["c1", "c2"]);
  });

  it("never matches a meeting that has not started yet", async () => {
    byId.future = synced("future", "2026-10-10T18:00:00Z");
    m.findMeetingCandidatesForNotes.mockResolvedValue([byId.future]);
    const body = parse(await handler()({ contact_id: "c1", notes: "n" }));
    expect(body.meeting_matched).toBe(false);
    expect(m.createMeeting).toHaveBeenCalledTimes(1);
  });

  it("still requires one of meeting_id, contact_id, company_id or deal_id", async () => {
    const res = await handler()({ notes: "n" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toBe(
      "Error: At least one of meeting_id, contact_id, company_id, or deal_id must be provided",
    );
  });
});
