/**
 * Picks the synced calendar meeting that a set of post-meeting notes belongs to.
 *
 * Pure and storage-free so it can be unit tested. The caller loads candidates
 * (see storage.findMeetingCandidatesForNotes) and passes them in.
 */
import type { Meeting } from "../schema";

/** Meeting data key stamped by processPostMeetingNotes once notes were saved. */
export const POST_MEETING_PROCESSED_KEY = "post_meeting_processed_at";

const HOUR_MS = 60 * 60 * 1000;
export const ANCHOR_WINDOW_MS = 36 * HOUR_MS;
export const NO_ANCHOR_WINDOW_MS = 7 * 24 * HOUR_MS;

/**
 * Parses meeting_date. A date-only value (YYYY-MM-DD) becomes noon UTC of that
 * day; a date-time is used directly. Anything invalid returns undefined.
 */
export function parseMeetingDate(value: unknown): Date | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (!text) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const date = new Date(`${text}T12:00:00Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) return undefined;
    return date;
  }
  if (!/^\d{4}-\d{2}-\d{2}T/.test(text)) return undefined;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** The search window for candidates: 36 hours around the anchor, else the last 7 days. */
export function meetingSearchWindow(anchor: Date | undefined, now: Date): { windowStart: Date; windowEnd: Date } {
  if (anchor) {
    return {
      windowStart: new Date(anchor.getTime() - ANCHOR_WINDOW_MS),
      windowEnd: new Date(anchor.getTime() + ANCHOR_WINDOW_MS),
    };
  }
  return { windowStart: new Date(now.getTime() - NO_ANCHOR_WINDOW_MS), windowEnd: now };
}

export function isMeetingProcessed(meeting: Pick<Meeting, "data">): boolean {
  const data = (meeting.data ?? {}) as Record<string, unknown>;
  const stamp = data[POST_MEETING_PROCESSED_KEY];
  return typeof stamp === "string" && stamp.length > 0;
}

function startMs(meeting: Pick<Meeting, "startsAt">): number {
  return new Date(meeting.startsAt as unknown as string | Date).getTime();
}

export function pickMeetingForNotes<T extends Pick<Meeting, "startsAt" | "data">>(
  candidates: T[],
  opts: { anchor?: Date; now: Date },
): T | undefined {
  const { anchor, now } = opts;
  const nowMs = now.getTime();
  const windowStart = meetingSearchWindow(anchor, now).windowStart.getTime();
  const windowEnd = anchor ? anchor.getTime() + ANCHOR_WINDOW_MS : nowMs;

  const inWindow = candidates.filter((meeting) => {
    const ms = startMs(meeting);
    return Number.isFinite(ms) && ms <= nowMs && ms >= windowStart && ms <= windowEnd;
  });
  if (inWindow.length === 0) return undefined;

  const unprocessed = inWindow.filter((meeting) => !isMeetingProcessed(meeting));

  if (anchor) {
    const anchorMs = anchor.getTime();
    const closest = (list: T[]) =>
      [...list].sort((a, b) => Math.abs(startMs(a) - anchorMs) - Math.abs(startMs(b) - anchorMs))[0];
    // Reprocessing the same call must land on the same meeting, so fall back to
    // the closest processed one when everything in the window is processed.
    return unprocessed.length > 0 ? closest(unprocessed) : closest(inWindow);
  }

  if (unprocessed.length === 0) return undefined;
  return [...unprocessed].sort((a, b) => startMs(b) - startMs(a))[0];
}
