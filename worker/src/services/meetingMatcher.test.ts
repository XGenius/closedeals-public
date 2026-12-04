import { describe, expect, it } from "vitest";
import {
  isMeetingProcessed,
  meetingSearchWindow,
  parseMeetingDate,
  pickMeetingForNotes,
} from "./meetingMatcher";

const NOW = new Date("2026-10-10T15:00:00Z");
const mtg = (id: string, startsAt: string, data: Record<string, unknown> = {}) => ({
  id,
  startsAt: new Date(startsAt),
  data,
});
const processed = { post_meeting_processed_at: "2026-10-09T20:00:00Z" };

describe("parseMeetingDate", () => {
  it("uses noon UTC for a date and the instant for a date-time", () => {
    expect(parseMeetingDate("2026-10-08")?.toISOString()).toBe("2026-10-08T12:00:00.000Z");
    expect(parseMeetingDate("2026-10-08T09:30:00Z")?.toISOString()).toBe("2026-10-08T09:30:00.000Z");
  });

  it("treats invalid values as absent", () => {
    for (const bad of [undefined, "", "yesterday", "2026-02-31", "2026-13-01", "10/08/2026", 5]) {
      expect(parseMeetingDate(bad)).toBeUndefined();
    }
  });
});

describe("meetingSearchWindow", () => {
  it("is plus or minus 36 hours around an anchor, else the last 7 days", () => {
    const anchor = new Date("2026-10-08T12:00:00Z");
    const a = meetingSearchWindow(anchor, NOW);
    expect(a.windowStart.toISOString()).toBe("2026-10-07T00:00:00.000Z");
    expect(a.windowEnd.toISOString()).toBe("2026-10-10T00:00:00.000Z");
    const b = meetingSearchWindow(undefined, NOW);
    expect(b.windowStart.toISOString()).toBe("2026-10-03T15:00:00.000Z");
    expect(b.windowEnd.toISOString()).toBe(NOW.toISOString());
  });
});

describe("isMeetingProcessed", () => {
  it("looks for the post_meeting_processed_at stamp", () => {
    expect(isMeetingProcessed(mtg("a", "2026-10-09T10:00:00Z"))).toBe(false);
    expect(isMeetingProcessed(mtg("a", "2026-10-09T10:00:00Z", { post_meeting_processed_at: "" }))).toBe(false);
    expect(isMeetingProcessed(mtg("a", "2026-10-09T10:00:00Z", processed))).toBe(true);
  });
});

describe("pickMeetingForNotes with an anchor", () => {
  const anchor = new Date("2026-10-08T12:00:00Z");

  it("picks the unprocessed candidate closest to the anchor", () => {
    const near = mtg("near", "2026-10-08T14:00:00Z");
    const far = mtg("far", "2026-10-07T09:00:00Z");
    expect(pickMeetingForNotes([far, near], { anchor, now: NOW })?.id).toBe("near");
  });

  it("prefers an unprocessed candidate over a closer processed one", () => {
    const doneNear = mtg("doneNear", "2026-10-08T12:30:00Z", processed);
    const openFar = mtg("openFar", "2026-10-07T10:00:00Z");
    expect(pickMeetingForNotes([doneNear, openFar], { anchor, now: NOW })?.id).toBe("openFar");
  });

  it("falls back to the closest processed one so reprocessing lands on the same meeting", () => {
    const a = mtg("a", "2026-10-08T13:00:00Z", processed);
    const b = mtg("b", "2026-10-07T08:00:00Z", processed);
    expect(pickMeetingForNotes([b, a], { anchor, now: NOW })?.id).toBe("a");
  });

  it("ignores candidates outside the 36 hour window", () => {
    expect(pickMeetingForNotes([mtg("x", "2026-10-05T12:00:00Z")], { anchor, now: NOW })).toBeUndefined();
  });

  it("never matches a meeting that starts after now", () => {
    const futureAnchor = new Date("2026-10-10T12:00:00Z");
    const future = mtg("future", "2026-10-10T16:00:00Z");
    const past = mtg("past", "2026-10-09T10:00:00Z");
    expect(pickMeetingForNotes([future], { anchor: futureAnchor, now: NOW })).toBeUndefined();
    expect(pickMeetingForNotes([future, past], { anchor: futureAnchor, now: NOW })?.id).toBe("past");
  });
});

describe("pickMeetingForNotes without an anchor", () => {
  it("picks the most recent unprocessed candidate", () => {
    const list = [
      mtg("old", "2026-10-05T10:00:00Z"),
      mtg("recent", "2026-10-09T10:00:00Z"),
      mtg("recentDone", "2026-10-10T09:00:00Z", processed),
    ];
    expect(pickMeetingForNotes(list, { now: NOW })?.id).toBe("recent");
  });

  it("returns nothing when every candidate is processed or none is in the last 7 days", () => {
    expect(pickMeetingForNotes([mtg("d", "2026-10-09T10:00:00Z", processed)], { now: NOW })).toBeUndefined();
    expect(pickMeetingForNotes([mtg("old", "2026-09-20T10:00:00Z")], { now: NOW })).toBeUndefined();
    expect(pickMeetingForNotes([], { now: NOW })).toBeUndefined();
  });

  it("never matches a meeting that has not started", () => {
    expect(pickMeetingForNotes([mtg("f", "2026-10-10T15:00:01Z")], { now: NOW })).toBeUndefined();
  });
});
