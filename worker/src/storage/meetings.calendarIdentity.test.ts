import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock("../db", () => ({
  supabaseAdmin: () => ({ from: fromMock }),
}));

import {
  buildCalendarSourceKey,
  findMeetingByCalendarEventId,
  getTodaysMeetings,
  normalizeCalendarProvider,
} from "./meetings";

interface QueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  is: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
}

function exactQuery(result: { data: Record<string, unknown> | null; error: unknown }): QueryBuilder {
  const query = {} as QueryBuilder;
  query.select = vi.fn(() => query);
  query.eq = vi.fn(() => query);
  query.is = vi.fn(() => query);
  query.limit = vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue(result) }));
  return query;
}

function legacyQuery(result: { data: Array<Record<string, unknown>> | null; error: unknown }): QueryBuilder {
  const query = {} as QueryBuilder;
  query.select = vi.fn(() => query);
  query.eq = vi.fn(() => query);
  query.is = vi.fn(() => query);
  query.limit = vi.fn().mockResolvedValue(result);
  return query;
}

beforeEach(() => {
  fromMock.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("calendar source keys", () => {
  it("defaults legacy calls to Google Calendar", () => {
    expect(normalizeCalendarProvider()).toBe("google_calendar");
    expect(normalizeCalendarProvider("google")).toBe("google_calendar");
    expect(normalizeCalendarProvider("google_workspace")).toBe("google_calendar");
    expect(normalizeCalendarProvider("gcal")).toBe("google_calendar");
    expect(normalizeCalendarProvider("outlook_calendar")).toBe("microsoft_365");
    expect(buildCalendarSourceKey("Event-A")).toBe(
      buildCalendarSourceKey("Event-A", { calendarProvider: "google_calendar" }),
    );
  });

  it("namespaces identical opaque event IDs by provider, account, and calendar", () => {
    const google = buildCalendarSourceKey("Same-CaseSensitive-ID", {
      calendarProvider: "google_calendar",
      sourceAccountId: "account-A",
      sourceCalendarId: "calendar-A",
    });
    const m365 = buildCalendarSourceKey("Same-CaseSensitive-ID", {
      calendarProvider: "microsoft_365",
      sourceAccountId: "account-A",
      sourceCalendarId: "calendar-A",
    });
    const otherAccount = buildCalendarSourceKey("Same-CaseSensitive-ID", {
      calendarProvider: "google_calendar",
      sourceAccountId: "account-B",
      sourceCalendarId: "calendar-A",
    });

    expect(new Set([google, m365, otherAccount]).size).toBe(3);
  });

  it("keeps upstream event ID casing significant", () => {
    expect(buildCalendarSourceKey("ABC123")).not.toBe(buildCalendarSourceKey("abc123"));
  });
});

describe("findMeetingByCalendarEventId", () => {
  it("looks up the exact provider-qualified source key first", async () => {
    const row = { id: "m-1", user_id: "u-1", data: { title: "Exact" } };
    const exact = exactQuery({ data: row, error: null });
    fromMock.mockReturnValueOnce(exact);

    const identity = {
      calendarProvider: "microsoft_365",
      sourceAccountId: "mailbox-A",
      sourceCalendarId: "calendar-A",
    };
    const result = await findMeetingByCalendarEventId("Opaque-ID==", "u-1", identity);

    expect(result).toMatchObject({ id: "m-1", userId: "u-1" });
    expect(exact.eq).toHaveBeenCalledWith(
      "data->>calendar_source_key",
      buildCalendarSourceKey("Opaque-ID==", identity),
    );
    expect(fromMock).toHaveBeenCalledTimes(1);
  });

  it("uses raw event ID only within the Microsoft 365 provider namespace", async () => {
    const exact = exactQuery({ data: null, error: null });
    const raw = legacyQuery({
      data: [{
        id: "m365-1",
        user_id: "u-1",
        data: { calendar_event_id: "Shared-Raw-ID", calendar_provider: "microsoft_365" },
      }],
      error: null,
    });
    fromMock.mockReturnValueOnce(exact).mockReturnValueOnce(raw);

    await expect(
      findMeetingByCalendarEventId("Shared-Raw-ID", "u-1", {
        calendarProvider: "microsoft_365",
      }),
    ).resolves.toMatchObject({ id: "m365-1", userId: "u-1" });

    expect(fromMock).toHaveBeenCalledTimes(2);
  });

  it("does not collapse recurring Google occurrences by UID without an occurrence key", async () => {
    const exact = exactQuery({ data: null, error: null });
    const uid = legacyQuery({
      data: [{
        id: "different-occurrence",
        user_id: "u-1",
        data: {
          calendar_provider: "google_calendar",
          calendar_event_id: "event-occurrence-1",
          calendar_event_uid: "shared-series-uid",
        },
      }],
      error: null,
    });
    const raw = legacyQuery({ data: [], error: null });
    fromMock.mockReturnValueOnce(exact).mockReturnValueOnce(uid).mockReturnValueOnce(raw);

    await expect(findMeetingByCalendarEventId("event-occurrence-2", "u-1", {
      calendarProvider: "google_calendar",
      calendarEventUid: "shared-series-uid",
    })).resolves.toBeUndefined();
  });

  it("adopts an unqualified historic Google row after an exact miss", async () => {
    const exact = exactQuery({ data: null, error: null });
    const legacy = legacyQuery({
      data: [{ id: "legacy-1", user_id: "u-1", data: { calendar_event_id: "Legacy-ID" } }],
      error: null,
    });
    fromMock.mockReturnValueOnce(exact).mockReturnValueOnce(legacy);

    const result = await findMeetingByCalendarEventId("Legacy-ID", "u-1");

    expect(result).toMatchObject({ id: "legacy-1", userId: "u-1" });
    expect(legacy.eq).toHaveBeenCalledWith(
      "data->>calendar_event_id",
      "Legacy-ID",
    );
  });

  it("does not let a Google fallback claim a provider-tagged M365 row", async () => {
    const exact = exactQuery({ data: null, error: null });
    const legacy = legacyQuery({
      data: [{
        id: "m365-1",
        user_id: "u-1",
        data: { calendar_event_id: "Same-ID", calendar_provider: "microsoft_365" },
      }],
      error: null,
    });
    fromMock.mockReturnValueOnce(exact).mockReturnValueOnce(legacy);

    await expect(findMeetingByCalendarEventId("Same-ID", "u-1")).resolves.toBeUndefined();
  });

  it("fails closed when historic raw identity is ambiguous", async () => {
    const exact = exactQuery({ data: null, error: null });
    const legacy = legacyQuery({
      data: [
        { id: "legacy-1", user_id: "u-1", data: { calendar_event_id: "Duplicate-ID" } },
        { id: "legacy-2", user_id: "u-1", data: { calendar_event_id: "Duplicate-ID" } },
      ],
      error: null,
    });
    fromMock.mockReturnValueOnce(exact).mockReturnValueOnce(legacy);

    await expect(findMeetingByCalendarEventId("Duplicate-ID", "u-1")).rejects.toThrow(
      "Ambiguous legacy calendar event identity",
    );
  });
});

describe("getTodaysMeetings", () => {
  it("uses the user's calendar day and hides cancelled, declined, and all-day rows", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-21T01:00:00Z"));

    const rows = [
      { id: "active", user_id: "u-1", starts_at: "2026-08-20T16:00:00Z", ends_at: "2026-08-20T17:00:00Z", data: {} },
      { id: "next-local-day", user_id: "u-1", starts_at: "2026-08-21T08:00:00Z", ends_at: "2026-08-21T09:00:00Z", data: {} },
      { id: "cancelled", user_id: "u-1", starts_at: "2026-08-20T17:00:00Z", ends_at: "2026-08-20T18:00:00Z", data: { calendar_status: "cancelled" } },
      { id: "declined", user_id: "u-1", starts_at: "2026-08-20T18:00:00Z", ends_at: "2026-08-20T19:00:00Z", data: { user_response_status: "declined" } },
      { id: "all-day", user_id: "u-1", starts_at: "2026-08-20T07:00:00Z", ends_at: "2026-08-21T07:00:00Z", data: { is_all_day: true } },
    ];
    const query: Record<string, ReturnType<typeof vi.fn>> = {};
    query.select = vi.fn(() => query);
    query.eq = vi.fn(() => query);
    query.is = vi.fn(() => query);
    query.gt = vi.fn(() => query);
    query.lt = vi.fn(() => query);
    query.order = vi.fn().mockResolvedValue({ data: rows, error: null });
    fromMock.mockReturnValueOnce(query);

    const result = await getTodaysMeetings("u-1", "America/Los_Angeles");

    expect(result.map((meeting) => meeting.id)).toEqual(["active"]);
    expect(query.gt).toHaveBeenCalledWith("ends_at", "2026-08-19T00:00:00.000Z");
    expect(query.lt).toHaveBeenCalledWith("starts_at", "2026-08-22T00:00:00.000Z");
  });
});
