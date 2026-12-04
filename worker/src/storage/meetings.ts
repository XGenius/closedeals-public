import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { assertOwnedRow } from "./ownership";
import {
  buildCalendarConnectorSourceKey,
  isLegacyGoogleProvider,
  normalizeConnectorProvider,
} from "../services/connectorIdentity";
import type {
  Contact,
  InsertMeeting,
  InsertMeetingAttendee,
  Meeting,
  MeetingAttendee,
} from "../schema";

export interface CalendarSourceIdentity {
  calendarProvider?: string | null;
  sourceAccountId?: string | null;
  sourceCalendarId?: string | null;
  calendarEventUid?: string | null;
  occurrenceKey?: string | null;
}

const LEGACY_CALENDAR_PROVIDER = "google_calendar";

/**
 * Normalize only the provider namespace. Upstream event, account, and calendar
 * IDs remain opaque and case-sensitive.
 */
export function normalizeCalendarProvider(provider?: string | null): string {
  const calendarAlias = provider?.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
  if (calendarAlias === "google" || calendarAlias === "google_workspace" || calendarAlias === "gcal") {
    return LEGACY_CALENDAR_PROVIDER;
  }
  if (calendarAlias === "outlook_calendar") return "microsoft_365";
  return normalizeConnectorProvider(provider, LEGACY_CALENDAR_PROVIDER);
}

/**
 * Build a collision-safe, provider-qualified identity without changing any
 * upstream ID. Account and calendar namespaces are included when available.
 */
export function buildCalendarSourceKey(
  calendarEventId: string,
  identity: CalendarSourceIdentity = {},
): string {
  return buildCalendarConnectorSourceKey({
    provider: normalizeCalendarProvider(identity.calendarProvider),
    eventId: calendarEventId,
    accountId: identity.sourceAccountId,
    calendarId: identity.sourceCalendarId,
    eventUid: identity.calendarEventUid,
    occurrenceKey: identity.occurrenceKey,
  });
}

// REQUIRED RPC FUNCTIONS:
//   merge_meeting_data(
//     p_id text,
//     p_user_id text,
//     p_data jsonb,
//     p_deal_id text,
//     p_starts_at timestamptz,
//     p_ends_at timestamptz,
//     p_source_calendar_id text,
//     p_source_calendar_name text
//   ) RETURNS SETOF meetings
//     Performs JSONB merge: data = data || p_data, and applies COALESCE(p_<col>, <col>)
//     for deal_id, starts_at, ends_at, source_calendar_id, source_calendar_name.
//     Sets updated_at = now(). Scoped to WHERE id = p_id AND user_id = p_user_id.

export async function createMeeting(data: InsertMeeting): Promise<Meeting> {
  const payload = toSnake<Record<string, unknown>>(data as Record<string, unknown>);
  const { data: result, error } = await supabaseAdmin()
    .from("meetings")
    .insert(payload as never)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Meeting>(result);
}

export async function getMeeting(id: string, userId: string): Promise<Meeting | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("meetings")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Meeting>(data) : undefined;
}

export async function updateMeeting(
  id: string,
  userId: string,
  data: Partial<InsertMeeting>,
): Promise<Meeting> {
  if (data.data && typeof data.data === "object") {
    const { data: rpcResult, error: rpcError } = await supabaseAdmin().rpc("merge_meeting_data", {
      p_id: id,
      p_user_id: userId,
      p_data: data.data,
      p_deal_id: data.dealId ?? null,
      p_starts_at: data.startsAt instanceof Date ? data.startsAt.toISOString() : (data.startsAt ?? null),
      p_ends_at: data.endsAt instanceof Date ? data.endsAt.toISOString() : (data.endsAt ?? null),
      p_source_calendar_id: data.sourceCalendarId ?? null,
      p_source_calendar_name: data.sourceCalendarName ?? null,
    } as never);
    if (rpcError) throw rpcError;
    const row = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
    return toCamel<Meeting>(row as Record<string, unknown>);
  }

  const payload = toSnake<Record<string, unknown>>({
    ...(data as Record<string, unknown>),
    updatedAt: new Date().toISOString(),
  });
  const { data: result, error } = await supabaseAdmin()
    .from("meetings")
    .update(payload as never)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Meeting>(result);
}

function dateKeyInTimezone(value: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(value);
  } catch {
    return value.toISOString().split("T")[0];
  }
}

function isActiveCalendarMeeting(meeting: Meeting): boolean {
  const data = (meeting.data ?? {}) as Record<string, unknown>;
  const status = String(data.calendar_status ?? data.status ?? "").trim().toLowerCase();
  const response = String(data.user_response_status ?? data.attendee_response ?? data.response_status ?? "").trim().toLowerCase();
  return !["cancelled", "canceled", "deleted"].includes(status) &&
    response !== "declined" && data.is_cancelled !== true && data.is_all_day !== true;
}

function overlapsLocalDate(meeting: Meeting, localDate: string, timezone: string): boolean {
  const startsAt = meeting.startsAt instanceof Date
    ? meeting.startsAt
    : new Date(String(meeting.startsAt));
  const endsAt = meeting.endsAt instanceof Date
    ? meeting.endsAt
    : new Date(String(meeting.endsAt));
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) {
    return false;
  }
  return dateKeyInTimezone(startsAt, timezone) <= localDate &&
    dateKeyInTimezone(new Date(endsAt.getTime() - 1), timezone) >= localDate;
}

export async function getMeetingsForLocalDate(
  userId: string,
  localDate: string,
  timezone = "UTC",
): Promise<Meeting[]> {
  const utcAnchor = new Date(`${localDate}T00:00:00Z`);
  const queryStart = new Date(utcAnchor.getTime() - 24 * 60 * 60 * 1000);
  const queryEnd = new Date(utcAnchor.getTime() + 48 * 60 * 60 * 1000);

  const { data, error } = await supabaseAdmin()
    .from("meetings")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .lt("starts_at", queryEnd.toISOString())
    .gt("ends_at", queryStart.toISOString())
    .order("starts_at", { ascending: true });
  if (error) throw error;
  return toCamelArray<Meeting>((data ?? []) as Record<string, unknown>[])
    .filter((meeting) => overlapsLocalDate(meeting, localDate, timezone) && isActiveCalendarMeeting(meeting));
}

export async function getTodaysMeetings(
  userId: string,
  timezone = "UTC",
): Promise<Meeting[]> {
  const today = dateKeyInTimezone(new Date(), timezone);
  return getMeetingsForLocalDate(userId, today, timezone);
}

export async function getUpcomingMeetings(userId: string, days = 7): Promise<Meeting[]> {
  const now = new Date();
  const future = new Date();
  future.setDate(future.getDate() + days);

  const { data, error } = await supabaseAdmin()
    .from("meetings")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .gte("starts_at", now.toISOString())
    .lte("starts_at", future.toISOString())
    .order("starts_at", { ascending: true })
    .limit(50);
  if (error) throw error;
  return toCamelArray<Meeting>((data ?? []) as Record<string, unknown>[])
    .filter(isActiveCalendarMeeting);
}

const NOTES_WINDOW_SCAN_LIMIT = 300;
const NOTES_CANDIDATE_LIMIT = 100;

function isSyncedCalendarMeeting(meeting: Meeting): boolean {
  const data = (meeting.data ?? {}) as Record<string, unknown>;
  return data.created_via !== "process_meeting_notes" && data.source !== "manual";
}

/**
 * Synced calendar meetings that post-meeting notes might belong to: started
 * inside [windowStart, windowEnd] and either attended by one of contactIds or
 * linked to dealId. Meetings created by process_meeting_notes or entered by
 * hand are excluded, as are cancelled, declined and all-day ones.
 *
 * The window is short, so the user's meetings in it are loaded first and the
 * attendee match happens against that bounded set. That keeps both queries
 * small however many meetings a contact has had over time.
 */
export async function findMeetingCandidatesForNotes(
  userId: string,
  input: { contactIds: string[]; dealId?: string; windowStart: Date; windowEnd: Date },
): Promise<Meeting[]> {
  const contactIds = new Set(input.contactIds.filter(Boolean));
  if (contactIds.size === 0 && !input.dealId) return [];

  const { data, error } = await supabaseAdmin()
    .from("meetings")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .gte("starts_at", input.windowStart.toISOString())
    .lte("starts_at", input.windowEnd.toISOString())
    .order("starts_at", { ascending: false })
    .limit(NOTES_WINDOW_SCAN_LIMIT);
  if (error) throw error;

  const inWindow = toCamelArray<Meeting>((data ?? []) as Record<string, unknown>[])
    .filter((meeting) => isActiveCalendarMeeting(meeting) && isSyncedCalendarMeeting(meeting))
    .slice(0, NOTES_CANDIDATE_LIMIT);
  if (inWindow.length === 0) return [];

  const attended = new Set<string>();
  if (contactIds.size > 0) {
    const { data: attendeeRows, error: attendeeError } = await supabaseAdmin()
      .from("meeting_attendees")
      .select("meeting_id, contact_id")
      .in("meeting_id", inWindow.map((meeting) => meeting.id));
    if (attendeeError) throw attendeeError;
    for (const row of (attendeeRows ?? []) as Array<{ meeting_id: string; contact_id: string }>) {
      if (contactIds.has(row.contact_id)) attended.add(row.meeting_id);
    }
  }

  return inWindow.filter(
    (meeting) => attended.has(meeting.id) || (!!input.dealId && meeting.dealId === input.dealId),
  );
}

export async function findMeetingByCalendarEventId(
  calendarEventId: string,
  userId: string,
  identity: CalendarSourceIdentity = {},
): Promise<Meeting | undefined> {
  const calendarProvider = normalizeCalendarProvider(identity.calendarProvider);
  const calendarSourceKey = buildCalendarSourceKey(calendarEventId, {
    ...identity,
    calendarProvider,
  });

  // Always try the provider-qualified identity first. Values are passed through
  // Supabase filters rather than interpolated into PostgREST `.or()` syntax.
  const { data: exactMatch, error: exactError } = await supabaseAdmin()
    .from("meetings")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .eq("data->>calendar_source_key", calendarSourceKey)
    .limit(1)
    .maybeSingle();
  if (exactError) throw exactError;
  if (exactMatch) return toCamel<Meeting>(exactMatch);

  const identityMatches = (row: Record<string, unknown>): boolean => {
    const rowData = row.data && typeof row.data === "object"
      ? row.data as Record<string, unknown>
      : {};
    const rowProvider = typeof rowData.calendar_provider === "string"
      ? normalizeCalendarProvider(rowData.calendar_provider)
      : "unknown";
    if (rowProvider !== calendarProvider) return false;

    const requestedUid = identity.calendarEventUid?.trim();
    const rowUid = typeof rowData.calendar_event_uid === "string"
      ? rowData.calendar_event_uid.trim()
      : undefined;
    if (requestedUid && rowUid === requestedUid) {
      if (calendarProvider === "microsoft_365") return true;
      // Other providers may reuse a UID across every occurrence in a
      // recurring series. Only let that UID identify a row when the caller
      // also supplied the occurrence key; otherwise fall through to the
      // opaque raw event ID comparison below.
      if (identity.occurrenceKey) {
        return rowData.occurrence_key === identity.occurrenceKey;
      }
    }

    if (rowData.calendar_event_id !== calendarEventId) return false;
    if (calendarProvider === "microsoft_365") {
      const requestedAccount = identity.sourceAccountId ?? "";
      const rowAccount = typeof rowData.source_account_id === "string" ? rowData.source_account_id : "";
      return !requestedAccount || !rowAccount || requestedAccount === rowAccount;
    }

    const requestedAccount = identity.sourceAccountId ?? "";
    const requestedCalendar = identity.sourceCalendarId ?? "";
    const rowAccount = typeof rowData.source_account_id === "string" ? rowData.source_account_id : "";
    const rowCalendar = typeof rowData.source_calendar_id === "string" ? rowData.source_calendar_id : "";
    return (!requestedAccount || !rowAccount || requestedAccount === rowAccount) &&
      (!requestedCalendar || !rowCalendar || requestedCalendar === rowCalendar);
  };

  const candidateRows: Array<Record<string, unknown>> = [];
  if (identity.calendarEventUid) {
    const { data: uidRows, error: uidError } = await supabaseAdmin()
      .from("meetings")
      .select("*")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .eq("data->>calendar_event_uid", identity.calendarEventUid)
      .limit(25);
    if (uidError) throw uidError;
    candidateRows.push(...((uidRows ?? []) as Array<Record<string, unknown>>));
  }

  const { data: rawRows, error: rawError } = await supabaseAdmin()
    .from("meetings")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .eq("data->>calendar_event_id", calendarEventId)
    .limit(25);
  if (rawError) throw rawError;
  candidateRows.push(...((rawRows ?? []) as Array<Record<string, unknown>>));

  const providerCandidates = Array.from(
    new Map(candidateRows.filter(identityMatches).map((row) => [String(row.id), row])).values(),
  );
  if (providerCandidates.length > 1) {
    throw new Error(`Ambiguous calendar event identity for event ${calendarEventId}`);
  }
  if (providerCandidates[0]) return toCamel<Meeting>(providerCandidates[0]);

  // Historic rows predate provider-qualified keys and came from the Google
  // Calendar-only automation. Never let M365 or another provider claim one.
  if (!isLegacyGoogleProvider(calendarProvider)) return undefined;

  const candidates = ((rawRows ?? []) as Array<Record<string, unknown>>).filter((row) => {
    const rowData = row.data && typeof row.data === "object"
      ? row.data as Record<string, unknown>
      : {};
    if (typeof rowData.calendar_source_key === "string" && rowData.calendar_source_key.length > 0) {
      return false;
    }

    const rowProvider = typeof rowData.calendar_provider === "string"
      ? normalizeCalendarProvider(rowData.calendar_provider)
      : "unknown";
    return isLegacyGoogleProvider(rowProvider);
  });

  if (candidates.length > 1) {
    throw new Error(`Ambiguous legacy calendar event identity for event ${calendarEventId}`);
  }
  return candidates[0] ? toCamel<Meeting>(candidates[0]) : undefined;
}

export async function addMeetingAttendee(
  data: InsertMeetingAttendee,
  userId: string,
): Promise<MeetingAttendee> {
  await assertOwnedRow("contacts", data.contactId, userId, "Contact");
  await assertOwnedRow("meetings", data.meetingId, userId, "Meeting");
  const payload = toSnake<Record<string, unknown>>(data as Record<string, unknown>);
  const { data: result, error } = await supabaseAdmin()
    .from("meeting_attendees")
    .upsert(payload as never, { onConflict: "meeting_id,contact_id", ignoreDuplicates: true })
    .select()
    .maybeSingle();
  if (error) throw error;
  return toCamel<MeetingAttendee>((result ?? payload) as Record<string, unknown>);
}

export async function getMeetingAttendees(meetingId: string, userId: string): Promise<Contact[]> {
  const { data, error } = await supabaseAdmin()
    .from("meeting_attendees")
    .select("contact:contacts(*)")
    .eq("meeting_id", meetingId);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Array<{ contact: Record<string, unknown> | null }>;
  const contacts = rows
    .map((r) => r.contact)
    .filter((c): c is Record<string, unknown> => c !== null && c.deleted_at === null && c.user_id === userId);
  return toCamelArray<Contact>(contacts);
}

export async function reconcileMeetingAttendees(
  meetingId: string,
  currentContactIds: string[],
): Promise<number> {
  const { data: rows, error: readError } = await supabaseAdmin()
    .from("meeting_attendees")
    .select("contact_id")
    .eq("meeting_id", meetingId);
  if (readError) throw readError;
  const keep = new Set(currentContactIds);
  const staleIds = (rows ?? [])
    .map((row) => row.contact_id as string)
    .filter((contactId) => !keep.has(contactId));
  if (staleIds.length === 0) return 0;

  const { error: deleteError } = await supabaseAdmin()
    .from("meeting_attendees")
    .delete()
    .eq("meeting_id", meetingId)
    .in("contact_id", staleIds);
  if (deleteError) throw deleteError;
  return staleIds.length;
}


export interface CalendarSnapshotRetainedEvent extends CalendarSourceIdentity {
  calendarEventId: string;
}

export interface CalendarSnapshotReconciliationInput {
  calendarProvider: string;
  sourceAccountId: string;
  sourceCalendarId?: string | null;
  rangeStart: Date;
  rangeEnd: Date;
  retainedEvents: CalendarSnapshotRetainedEvent[];
}

function overlapsCalendarRange(meeting: Meeting, rangeStart: Date, rangeEnd: Date): boolean {
  const startsAt = meeting.startsAt instanceof Date ? meeting.startsAt : new Date(String(meeting.startsAt));
  const endsAt = meeting.endsAt instanceof Date ? meeting.endsAt : new Date(String(meeting.endsAt));
  return Number.isFinite(startsAt.getTime()) && Number.isFinite(endsAt.getTime()) &&
    startsAt < rangeEnd && endsAt > rangeStart;
}

/**
 * Retire stored events omitted from an authoritative, complete provider/account
 * snapshot. This is intentionally account-scoped: an accountless result cannot
 * delete events from an unknown or shared mailbox. Callers must never invoke it
 * for partial, capped, or unenumerated connector results.
 */
export async function reconcileCalendarSnapshot(
  userId: string,
  input: CalendarSnapshotReconciliationInput,
): Promise<number> {
  if (input.rangeEnd <= input.rangeStart) {
    throw new Error("Calendar snapshot rangeEnd must be later than rangeStart");
  }
  const provider = normalizeCalendarProvider(input.calendarProvider);
  const retainedSourceKeys = new Set(input.retainedEvents.map((event) =>
    buildCalendarSourceKey(event.calendarEventId, {
      calendarProvider: provider,
      sourceAccountId: input.sourceAccountId,
      sourceCalendarId: event.sourceCalendarId ?? input.sourceCalendarId,
      calendarEventUid: event.calendarEventUid,
      occurrenceKey: event.occurrenceKey,
    }),
  ));
  const retainedRawIds = new Set(input.retainedEvents.map((event) => event.calendarEventId));

  const { data: rows, error } = await supabaseAdmin()
    .from("meetings")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .lt("starts_at", input.rangeEnd.toISOString())
    .gt("ends_at", input.rangeStart.toISOString())
    .limit(500);
  if (error) throw error;

  const missing = toCamelArray<Meeting>((rows ?? []) as Record<string, unknown>[]).filter((meeting) => {
    const data = (meeting.data ?? {}) as Record<string, unknown>;
    if (normalizeCalendarProvider(typeof data.calendar_provider === "string" ? data.calendar_provider : undefined) !== provider) {
      return false;
    }
    if (data.source_account_id !== input.sourceAccountId) return false;
    if (input.sourceCalendarId && data.source_calendar_id !== input.sourceCalendarId) return false;
    if (!overlapsCalendarRange(meeting, input.rangeStart, input.rangeEnd) || !isActiveCalendarMeeting(meeting)) return false;
    const storedKey = typeof data.calendar_source_key === "string" ? data.calendar_source_key : undefined;
    const rawId = typeof data.calendar_event_id === "string" ? data.calendar_event_id : undefined;
    return !(storedKey && retainedSourceKeys.has(storedKey)) && !(rawId && retainedRawIds.has(rawId));
  });

  await Promise.all(missing.map((meeting) => updateMeeting(meeting.id, userId, {
    data: {
      is_cancelled: true,
      calendar_status: "deleted",
      calendar_snapshot_reconciled_at: new Date().toISOString(),
    },
  })));
  return missing.length;
}
