/**
 * Follow-up automation: settings, guardrails, and queue selection.
 *
 * CloseDeals never sends mail itself. The user's Claude writes follow-ups and
 * replies through the Gmail connector (as drafts or sent directly, per the
 * user's mode) and reports each action back so this module can enforce the
 * per-run and per-day caps, the spacing between touches, and the cap on
 * unanswered follow-ups per person.
 *
 * Settings live in user_profiles.scheduled_task_preferences.follow_up_automation.
 * The ledger is the activities table (data.type = "follow_up_automation").
 */

export type FollowUpMode = "off" | "draft" | "send";

export interface FollowUpSettings {
  mode: FollowUpMode;
  max_per_run: number;
  max_per_day: number;
  runs_per_day: number;
  active_start: string;
  active_end: string;
  follow_up_after_days: number;
  min_days_between_touches: number;
  max_follow_ups_per_contact: number;
  handle_replies: boolean;
  send_confirmed_at: string | null;
}

export const FOLLOW_UP_DEFAULTS: FollowUpSettings = {
  mode: "off",
  max_per_run: 5,
  max_per_day: 15,
  runs_per_day: 3,
  active_start: "08:00",
  active_end: "17:00",
  follow_up_after_days: 4,
  min_days_between_touches: 3,
  max_follow_ups_per_contact: 3,
  handle_replies: true,
  send_confirmed_at: null,
};

const DAY_MS = 86_400_000;
const PENDING_DRAFT_MAX_DAYS = 14;
const REPLY_MAX_AGE_DAYS = 21;
const FOLLOW_UP_MAX_AGE_DAYS = 90;

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : NaN;
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeFollowUpSettings(scheduledTaskPreferences: unknown): FollowUpSettings {
  const raw = asRecord(asRecord(scheduledTaskPreferences).follow_up_automation);
  const d = FOLLOW_UP_DEFAULTS;
  const sendConfirmedAt = typeof raw.send_confirmed_at === "string" ? raw.send_confirmed_at : null;
  let mode: FollowUpMode = raw.mode === "draft" || raw.mode === "send" ? raw.mode : "off";
  // Sending is opt-in: without a recorded confirmation it degrades to drafts.
  if (mode === "send" && !sendConfirmedAt) mode = "draft";
  return {
    mode,
    max_per_run: clampInt(raw.max_per_run, 1, 25, d.max_per_run),
    max_per_day: clampInt(raw.max_per_day, 1, 100, d.max_per_day),
    runs_per_day: clampInt(raw.runs_per_day, 1, 24, d.runs_per_day),
    active_start: typeof raw.active_start === "string" && HHMM.test(raw.active_start) ? raw.active_start : d.active_start,
    active_end: typeof raw.active_end === "string" && HHMM.test(raw.active_end) ? raw.active_end : d.active_end,
    follow_up_after_days: clampInt(raw.follow_up_after_days, 1, 60, d.follow_up_after_days),
    min_days_between_touches: clampInt(raw.min_days_between_touches, 0, 30, d.min_days_between_touches),
    max_follow_ups_per_contact: clampInt(raw.max_follow_ups_per_contact, 1, 10, d.max_follow_ups_per_contact),
    handle_replies: typeof raw.handle_replies === "boolean" ? raw.handle_replies : d.handle_replies,
    send_confirmed_at: sendConfirmedAt,
  };
}

/** Evenly spaced HH:MM run times across the active window. Claude's routines run no more than hourly. */
export function suggestRunTimes(settings: Pick<FollowUpSettings, "runs_per_day" | "active_start" | "active_end">): string[] {
  const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const start = toMin(settings.active_start);
  const end = Math.max(start, toMin(settings.active_end));
  const n = settings.runs_per_day;
  if (n <= 1) return [settings.active_start];
  const step = Math.max(60, Math.floor((end - start) / (n - 1)));
  const times: string[] = [];
  for (let i = 0; i < n; i++) {
    const m = start + i * step;
    if (m > end) break;
    times.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return times;
}

/** Start (UTC instant) of the current calendar day in the given IANA timezone. */
export function startOfLocalDay(now: Date, timeZone: string): Date {
  let parts: Record<string, string>;
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  } catch {
    return startOfLocalDay(now, "UTC");
  }
  const sinceMidnightMs =
    (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000;
  return new Date(now.getTime() - sinceMidnightMs - (now.getTime() % 1000));
}

export interface FollowUpSourceActivity {
  contactId: string | null;
  dealId: string | null;
  occurredAt: Date | string;
  data: Record<string, unknown>;
}

export type FollowUpKind = "reply" | "follow_up";

export interface FollowUpCandidate {
  contactId: string;
  dealId: string | null;
  kind: FollowUpKind;
  daysSince: number;
  lastSubject: string | null;
  threadId: string | null;
  followUpsSinceLastReply: number;
}

export interface FollowUpSkip {
  contactId: string;
  reason: "recent_touch" | "draft_pending_review" | "max_follow_ups_reached" | "replies_disabled";
}

export interface FollowUpQueueResult {
  candidates: FollowUpCandidate[];
  skipped: FollowUpSkip[];
  actionsToday: number;
  remainingToday: number;
  runLimit: number;
}

const CAP_ACTIONS = new Set(["drafted", "sent"]);
const TOUCH_ACTIONS = new Set(["drafted", "sent", "skipped"]);

function ts(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function selectFollowUps(input: {
  activities: FollowUpSourceActivity[];
  settings: FollowUpSettings;
  now: Date;
  timeZone: string;
}): FollowUpQueueResult {
  const { activities, settings, now, timeZone } = input;
  const nowMs = now.getTime();
  const dayStart = startOfLocalDay(now, timeZone).getTime();

  let actionsToday = 0;
  const byContact = new Map<string, FollowUpSourceActivity[]>();
  for (const a of activities) {
    const type = a.data.type;
    if (type === "follow_up_automation" && CAP_ACTIONS.has(String(a.data.action)) && ts(a.occurredAt) >= dayStart) {
      actionsToday++;
    }
    if (!a.contactId || (type !== "email" && type !== "follow_up_automation")) continue;
    const list = byContact.get(a.contactId) ?? [];
    list.push(a);
    byContact.set(a.contactId, list);
  }

  const remainingToday = Math.max(0, settings.max_per_day - actionsToday);
  const runLimit = Math.min(settings.max_per_run, remainingToday);
  const candidates: FollowUpCandidate[] = [];
  const skipped: FollowUpSkip[] = [];

  for (const [contactId, list] of byContact) {
    let lastInbound = 0;
    let lastOutboundEmail = 0;
    let lastSent = 0;
    let lastTouch = 0;
    let lastDraft = 0;
    let latestEmail: FollowUpSourceActivity | null = null;
    let latestEmailMs = 0;
    let dealId: string | null = null;
    let dealMs = 0;

    for (const a of list) {
      const at = ts(a.occurredAt);
      if (a.dealId && at >= dealMs) {
        dealId = a.dealId;
        dealMs = at;
      }
      if (a.data.type === "email") {
        if (a.data.direction === "inbound") lastInbound = Math.max(lastInbound, at);
        else if (a.data.direction === "outbound") lastOutboundEmail = Math.max(lastOutboundEmail, at);
        else continue;
        if (at >= latestEmailMs) {
          latestEmail = a;
          latestEmailMs = at;
        }
      } else {
        const action = String(a.data.action);
        if (TOUCH_ACTIONS.has(action)) lastTouch = Math.max(lastTouch, at);
        if (action === "sent") lastSent = Math.max(lastSent, at);
        if (action === "drafted") lastDraft = Math.max(lastDraft, at);
      }
    }

    const lastOutbound = Math.max(lastOutboundEmail, lastSent);
    if (lastInbound === 0 && lastOutbound === 0) continue;

    if (lastTouch && nowMs - lastTouch < settings.min_days_between_touches * DAY_MS) {
      skipped.push({ contactId, reason: "recent_touch" });
      continue;
    }

    const awaitingUs = lastInbound > lastOutbound;
    if (
      lastDraft > lastOutbound &&
      lastDraft > lastInbound &&
      nowMs - lastDraft < PENDING_DRAFT_MAX_DAYS * DAY_MS
    ) {
      skipped.push({ contactId, reason: "draft_pending_review" });
      continue;
    }

    const sinceMs = awaitingUs ? lastInbound : lastOutbound;
    const daysSince = Math.floor((nowMs - sinceMs) / DAY_MS);
    const followUpsSinceReply = list.filter(
      (a) =>
        a.data.type === "follow_up_automation" &&
        CAP_ACTIONS.has(String(a.data.action)) &&
        a.data.kind === "follow_up" &&
        ts(a.occurredAt) > lastInbound,
    ).length;

    let kind: FollowUpKind;
    if (awaitingUs) {
      if (daysSince > REPLY_MAX_AGE_DAYS) continue;
      if (!settings.handle_replies) {
        skipped.push({ contactId, reason: "replies_disabled" });
        continue;
      }
      kind = "reply";
    } else {
      if (daysSince < settings.follow_up_after_days || daysSince > FOLLOW_UP_MAX_AGE_DAYS) continue;
      if (followUpsSinceReply >= settings.max_follow_ups_per_contact) {
        skipped.push({ contactId, reason: "max_follow_ups_reached" });
        continue;
      }
      kind = "follow_up";
    }

    candidates.push({
      contactId,
      dealId,
      kind,
      daysSince,
      lastSubject: latestEmail ? str(latestEmail.data.subject) : null,
      threadId: latestEmail ? str(latestEmail.data.thread_id) : null,
      followUpsSinceLastReply: followUpsSinceReply,
    });
  }

  candidates.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "reply" ? -1 : 1;
    return b.daysSince - a.daysSince;
  });

  return { candidates, skipped, actionsToday, remainingToday, runLimit };
}
