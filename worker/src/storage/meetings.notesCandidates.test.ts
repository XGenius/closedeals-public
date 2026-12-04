import { beforeEach, describe, expect, it, vi } from "vitest";

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock("../db", () => ({
  supabaseAdmin: () => ({ from: fromMock }),
}));

import { findMeetingCandidatesForNotes } from "./meetings";

type Result = { data: unknown[] | null; error: unknown };

function table(result: Result) {
  const calls: Array<[string, ...unknown[]]> = [];
  const q: Record<string, unknown> = {};
  const chain = (name: string) =>
    vi.fn((...args: unknown[]) => {
      calls.push([name, ...args]);
      return q;
    });
  for (const name of ["select", "eq", "is", "in", "gte", "lte", "order"]) q[name] = chain(name);
  q.limit = vi.fn((...args: unknown[]) => {
    calls.push(["limit", ...args]);
    return Promise.resolve(result);
  });
  // meeting_attendees queries end at .in(), so make the builder awaitable.
  q.then = (resolve: (r: Result) => unknown) => Promise.resolve(result).then(resolve);
  return { q, calls };
}

const row = (id: string, data: Record<string, unknown> = {}) => ({
  id,
  user_id: "u1",
  starts_at: "2026-10-09T14:00:00Z",
  ends_at: "2026-10-09T15:00:00Z",
  data: { title: id, ...data },
});

const window = { windowStart: new Date("2026-10-03T00:00:00Z"), windowEnd: new Date("2026-10-10T00:00:00Z") };

beforeEach(() => fromMock.mockReset());

describe("findMeetingCandidatesForNotes", () => {
  it("scopes by user and window, matches attendees in memory, and drops manual, notes-created, cancelled and all-day meetings", async () => {
    const attendees = table({
      data: [
        { meeting_id: "ok", contact_id: "c1" },
        { meeting_id: "other", contact_id: "someone-else" },
      ],
      error: null,
    });
    const meetings = table({
      data: [
        row("ok"),
        row("other"),
        row("manual", { source: "manual" }),
        row("fake", { created_via: "process_meeting_notes" }),
        row("cancelled", { calendar_status: "cancelled" }),
        row("allday", { is_all_day: true }),
        row("declined", { user_response_status: "declined" }),
      ],
      error: null,
    });
    fromMock.mockImplementation((name: string) => (name === "meeting_attendees" ? attendees.q : meetings.q));

    const out = await findMeetingCandidatesForNotes("u1", { contactIds: ["c1", "c1", "c2"], ...window });

    expect(out.map((m) => m.id)).toEqual(["ok"]);
    expect(meetings.calls).toContainEqual(["eq", "user_id", "u1"]);
    expect(meetings.calls).toContainEqual(["is", "deleted_at", null]);
    expect(meetings.calls).toContainEqual(["gte", "starts_at", window.windowStart.toISOString()]);
    expect(meetings.calls).toContainEqual(["lte", "starts_at", window.windowEnd.toISOString()]);
    // Only synced, active meetings in the window are sent to the attendee lookup.
    expect(attendees.calls).toContainEqual(["in", "meeting_id", ["ok", "other"]]);
  });

  it("matches a deal's meetings without any contact", async () => {
    const attendees = table({ data: [], error: null });
    const meetings = table({
      data: [{ ...row("a"), deal_id: "d1" }, { ...row("b"), deal_id: "d2" }, row("c")],
      error: null,
    });
    fromMock.mockImplementation((name: string) => (name === "meeting_attendees" ? attendees.q : meetings.q));

    const out = await findMeetingCandidatesForNotes("u1", { contactIds: [], dealId: "d1", ...window });

    expect(out.map((m) => m.id)).toEqual(["a"]);
    expect(fromMock).not.toHaveBeenCalledWith("meeting_attendees");
  });

  it("does nothing without contacts or a deal", async () => {
    expect(await findMeetingCandidatesForNotes("u1", { contactIds: [], ...window })).toEqual([]);
    expect(fromMock).not.toHaveBeenCalled();
  });
});
