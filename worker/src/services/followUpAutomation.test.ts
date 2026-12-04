import { describe, expect, it } from "vitest";
import {
  FOLLOW_UP_DEFAULTS,
  normalizeFollowUpSettings,
  selectFollowUps,
  startOfLocalDay,
  suggestRunTimes,
  type FollowUpSourceActivity,
} from "./followUpAutomation";

const NOW = new Date("2026-10-12T18:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const settings = { ...FOLLOW_UP_DEFAULTS, mode: "draft" as const };

const email = (contactId: string, direction: "inbound" | "outbound", days: number, extra = {}): FollowUpSourceActivity => ({
  contactId,
  dealId: "deal-1",
  occurredAt: daysAgo(days),
  data: { type: "email", direction, subject: "Hello", thread_id: "t-1", ...extra },
});

const ledger = (contactId: string, action: string, days: number, kind = "follow_up"): FollowUpSourceActivity => ({
  contactId,
  dealId: "deal-1",
  occurredAt: daysAgo(days),
  data: { type: "follow_up_automation", action, kind },
});

const run = (activities: FollowUpSourceActivity[], s = settings) =>
  selectFollowUps({ activities, settings: s, now: NOW, timeZone: "UTC" });

describe("normalizeFollowUpSettings", () => {
  it("is off with defaults when nothing is saved", () => {
    expect(normalizeFollowUpSettings(null)).toEqual(FOLLOW_UP_DEFAULTS);
  });

  it("degrades send to draft without a recorded confirmation", () => {
    const prefs = { follow_up_automation: { mode: "send" } };
    expect(normalizeFollowUpSettings(prefs).mode).toBe("draft");
    const confirmed = { follow_up_automation: { mode: "send", send_confirmed_at: "2026-10-12T00:00:00Z" } };
    expect(normalizeFollowUpSettings(confirmed).mode).toBe("send");
  });

  it("clamps out-of-range values", () => {
    const s = normalizeFollowUpSettings({ follow_up_automation: { mode: "draft", max_per_day: 9999, max_per_run: 0 } });
    expect(s.max_per_day).toBe(100);
    expect(s.max_per_run).toBe(1);
  });
});

describe("suggestRunTimes", () => {
  it("spreads runs across the window and never closer than hourly", () => {
    expect(suggestRunTimes({ runs_per_day: 3, active_start: "08:00", active_end: "17:00" })).toEqual(["08:00", "12:30", "17:00"]);
    const many = suggestRunTimes({ runs_per_day: 15, active_start: "08:00", active_end: "17:00" });
    expect(many.length).toBeLessThanOrEqual(10);
    expect(suggestRunTimes({ runs_per_day: 1, active_start: "09:00", active_end: "17:00" })).toEqual(["09:00"]);
  });
});

describe("startOfLocalDay", () => {
  it("uses the user's timezone", () => {
    expect(startOfLocalDay(new Date("2026-10-12T03:30:00Z"), "America/Los_Angeles").toISOString()).toBe("2026-10-11T07:00:00.000Z");
    expect(startOfLocalDay(NOW, "UTC").toISOString()).toBe("2026-10-12T00:00:00.000Z");
  });
});

describe("selectFollowUps", () => {
  it("queues a follow-up after enough quiet days and not before", () => {
    expect(run([email("a", "outbound", 5)]).candidates.map((c) => [c.contactId, c.kind])).toEqual([["a", "follow_up"]]);
    expect(run([email("a", "outbound", 2)]).candidates).toEqual([]);
  });

  it("queues replies first when handling replies", () => {
    const q = run([email("a", "outbound", 9), email("b", "inbound", 1)]);
    expect(q.candidates.map((c) => c.kind)).toEqual(["reply", "follow_up"]);
    const off = run([email("b", "inbound", 1)], { ...settings, handle_replies: false });
    expect(off.candidates).toEqual([]);
    expect(off.skipped).toEqual([{ contactId: "b", reason: "replies_disabled" }]);
  });

  it("does not follow up when the prospect wrote last and later got answered", () => {
    expect(run([email("a", "inbound", 6), email("a", "outbound", 5)]).candidates.map((c) => c.kind)).toEqual(["follow_up"]);
  });

  it("skips someone touched inside the spacing window", () => {
    const q = run([email("a", "outbound", 9), ledger("a", "skipped", 1)]);
    expect(q.candidates).toEqual([]);
    expect(q.skipped).toEqual([{ contactId: "a", reason: "recent_touch" }]);
  });

  it("does not stack drafts while one is waiting for review", () => {
    const q = run([email("a", "outbound", 12), ledger("a", "drafted", 5)]);
    expect(q.skipped).toEqual([{ contactId: "a", reason: "draft_pending_review" }]);
  });

  it("stops after the unanswered follow-up limit", () => {
    const q = run([
      email("a", "outbound", 30),
      ledger("a", "sent", 20),
      ledger("a", "sent", 14),
      ledger("a", "sent", 8),
    ]);
    expect(q.candidates).toEqual([]);
    expect(q.skipped).toEqual([{ contactId: "a", reason: "max_follow_ups_reached" }]);
  });

  it("counts a sent follow-up as the latest outbound", () => {
    expect(run([email("a", "outbound", 30), ledger("a", "sent", 2)]).candidates).toEqual([]);
  });

  it("applies the per-run and per-day caps", () => {
    const acts = [email("a", "outbound", 9), ledger("z", "drafted", 0), ledger("y", "sent", 0)];
    const q = run(acts, { ...settings, max_per_day: 3, max_per_run: 5 });
    expect(q.actionsToday).toBe(2);
    expect(q.remainingToday).toBe(1);
    expect(q.runLimit).toBe(1);
    expect(run(acts, { ...settings, max_per_day: 2 }).runLimit).toBe(0);
  });

  it("does not count skipped records toward the daily cap", () => {
    expect(run([ledger("z", "skipped", 0)]).actionsToday).toBe(0);
  });

  it("ignores old conversations", () => {
    expect(run([email("a", "outbound", 200)]).candidates).toEqual([]);
    expect(run([email("a", "inbound", 40)]).candidates).toEqual([]);
  });
});
