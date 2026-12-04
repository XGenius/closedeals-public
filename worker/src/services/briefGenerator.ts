/**
 * Morning brief generator.
 *
 * Composes a structured brief from the user's CRM data plus optional
 * connector payloads (calendar events, recent emails). Ported from the
 * Express implementation at `server/services/briefGenerator.ts` and
 * adapted to the Worker idiom:
 *
 *   - Queries flow through `supabaseAdmin()` from `../db`.
 *   - Entry point is still `generateMorningBrief(userId, options)` so the
 *     existing MCP tool wiring keeps working.
 *   - The section keys match the Node reference so the Cowork agent sees
 *     the same shape.
 *
 */

import { supabaseAdmin } from "../db";
import { storage } from "../storage";
import { isAutoFilteredEmail } from "./emailFilter";
import {
  getConnectorQueryVerification,
  type ConnectorObservedSourceCount,
  type ConnectorQueryVerification,
  type ConnectorQueryVerificationOptions,
  type ConnectorQuerySource,
  type ConnectorQueryStatus,
  type ResolvedConnectorQueryStatus,
} from "./connectorQueryVerification";
import {
  buildCalendarConnectorSourceKey,
  buildConnectorSourceKey,
  normalizeCalendarConnectorProvider,
  normalizeEmailConnectorProvider,
} from "./connectorIdentity";
import { getConnectorExpectations } from "./connectorExpectations";
import { effectiveProbability, weightedDealValue } from "./pipelineWeighting";
import {
  isClosedLostStage,
  isClosedStage,
  isClosedWonStage,
  isParkedDeal,
  stageProbabilityMap,
} from "./dealStage";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface CalendarEvent {
  title: string;
  start: string;
  end: string;
  attendees?: string[];
  location?: string;
  description?: string;
  provider?: string;
  calendar_provider?: string;
  account_id?: string;
  calendar_id?: string;
  event_id?: string;
  calendar_event_uid?: string;
  occurrence_key?: string;
  source_url?: string;
  is_all_day?: boolean;
  calendar_status?: string;
  user_response_status?: string;
  is_cancelled?: boolean;
  is_internal_only?: boolean;
}

export type CalendarQueryStatus = ConnectorQueryStatus;
export type ResolvedCalendarQueryStatus = ResolvedConnectorQueryStatus;

export interface CalendarVerification {
  query_status: ResolvedCalendarQueryStatus;
  is_complete: boolean;
  empty_day_verified: boolean;
  meetings_found: number;
  expected_sources: number;
  complete_sources: number;
  reported_source_items: number;
  validation_errors: string[];
  sources: ConnectorQuerySource[];
}

export interface EmailVerification {
  query_status: ResolvedConnectorQueryStatus;
  is_complete: boolean;
  empty_result_verified: boolean;
  emails_found: number;
  expected_sources: number;
  complete_sources: number;
  reported_source_items: number;
  validation_errors: string[];
  sources: ConnectorQuerySource[];
}

export interface RecentEmail {
  from: string;
  to?: string;
  subject: string;
  date: string;
  body_preview?: string;
  thread_id?: string;
  is_unread?: boolean;
  is_read?: boolean;
  isRead?: boolean;
  provider?: string;
  account_id?: string;
  message_id?: string;
  internet_message_id?: string;
  conversation_id?: string;
  source_url?: string;
}

export interface ExternalBriefData {
  calendarEvents?: Array<Record<string, unknown>>;
  calendarQueryStatus?: CalendarQueryStatus;
  calendarSources?: ConnectorQuerySource[];
  recentEmails?: Array<Record<string, unknown>>;
  emailQueryStatus?: ConnectorQueryStatus;
  emailSources?: ConnectorQuerySource[];
  emailQueryAsOf?: string;
  productKey?: string;
}

export interface BriefSection {
  label: string;
  items: BriefItem[];
}

export interface BriefItem {
  type: string;
  id?: string;
  title: string;
  subtitle?: string;
  action?: string;
  urgency?: "high" | "normal" | "low";
  metadata?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toCalendarEvents(raw: Array<Record<string, unknown>> | undefined): CalendarEvent[] {
  if (!raw) return [];
  return raw
    .filter((r) => typeof r.title === "string" && typeof r.start === "string" && typeof r.end === "string")
    .map((r) => ({
      title: r.title as string,
      start: r.start as string,
      end: r.end as string,
      attendees: Array.isArray(r.attendees) ? (r.attendees as string[]) : undefined,
      location: typeof r.location === "string" ? r.location : undefined,
      description: typeof r.description === "string" ? r.description : undefined,
      provider: typeof r.provider === "string" ? r.provider : undefined,
      calendar_provider: typeof r.calendar_provider === "string" ? r.calendar_provider : undefined,
      account_id: typeof r.account_id === "string" ? r.account_id : undefined,
      calendar_id: typeof r.calendar_id === "string" ? r.calendar_id : undefined,
      event_id: typeof r.event_id === "string" ? r.event_id : undefined,
      calendar_event_uid: typeof r.calendar_event_uid === "string" ? r.calendar_event_uid : undefined,
      occurrence_key: typeof r.occurrence_key === "string" ? r.occurrence_key : undefined,
      source_url: typeof r.source_url === "string" ? r.source_url : undefined,
      is_all_day: typeof r.is_all_day === "boolean" ? r.is_all_day : undefined,
      calendar_status: typeof r.calendar_status === "string" ? r.calendar_status : undefined,
      user_response_status: typeof r.user_response_status === "string" ? r.user_response_status : undefined,
      is_cancelled: typeof r.is_cancelled === "boolean" ? r.is_cancelled : undefined,
      is_internal_only: typeof r.is_internal_only === "boolean" ? r.is_internal_only : undefined,
    }));
}

function toRecentEmails(raw: Array<Record<string, unknown>> | undefined): RecentEmail[] {
  if (!raw) return [];
  return raw
    .filter((r) => typeof r.from === "string" && typeof r.subject === "string" && typeof r.date === "string")
    .map((r) => ({
      from: r.from as string,
      to: typeof r.to === "string" ? r.to as string : undefined,
      subject: r.subject as string,
      date: r.date as string,
      body_preview: typeof r.body_preview === "string" ? r.body_preview as string : undefined,
      thread_id: typeof r.thread_id === "string" ? r.thread_id as string : undefined,
      is_unread: typeof r.is_unread === "boolean"
        ? r.is_unread as boolean
        : typeof r.is_read === "boolean"
          ? !(r.is_read as boolean)
          : typeof r.isRead === "boolean"
            ? !(r.isRead as boolean)
            : undefined,
      is_read: typeof r.is_read === "boolean" ? r.is_read as boolean : undefined,
      isRead: typeof r.isRead === "boolean" ? r.isRead as boolean : undefined,
      provider: typeof r.provider === "string" ? r.provider : undefined,
      account_id: typeof r.account_id === "string" ? r.account_id : undefined,
      message_id: typeof r.message_id === "string" ? r.message_id : undefined,
      internet_message_id: typeof r.internet_message_id === "string" ? r.internet_message_id : undefined,
      conversation_id: typeof r.conversation_id === "string" ? r.conversation_id : undefined,
      source_url: typeof r.source_url === "string" ? r.source_url : undefined,
    }));
}

function formatTime(dt: Date | string | null | undefined, timezone: string | null | undefined): string {
  if (!dt) return "";
  const d = dt instanceof Date ? dt : new Date(String(dt));
  try {
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone ?? undefined,
    });
  } catch {
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  }
}

export function dateInTimezone(
  value: Date | string,
  timezone: string | null | undefined,
): string {
  const tz = timezone ?? "UTC";
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return typeof value === "string" ? value.split("T")[0] : new Date().toISOString().split("T")[0];
  }

  try {
    // en-CA gives YYYY-MM-DD regardless of locale settings.
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(date);
  } catch {
    return date.toISOString().split("T")[0];
  }
}

function todayInTimezone(timezone: string | null | undefined): string {
  return dateInTimezone(new Date(), timezone);
}

function addDaysISO(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
}

export function getCalendarVerification(
  meetingCount: number,
  queryStatus?: CalendarQueryStatus,
  sources?: ConnectorQuerySource[],
  options?: ConnectorQueryVerificationOptions,
): CalendarVerification {
  const verification = getConnectorQueryVerification(meetingCount, sources, queryStatus, options);

  return {
    query_status: verification.query_status,
    is_complete: verification.is_complete,
    empty_day_verified: verification.empty_result_verified,
    meetings_found: meetingCount,
    expected_sources: verification.expected_sources,
    complete_sources: verification.complete_sources,
    reported_source_items: verification.reported_source_items,
    validation_errors: verification.validation_errors,
    sources: verification.sources,
  };
}

export function getEmailVerification(
  emailCount: number,
  queryStatus?: ConnectorQueryStatus,
  sources?: ConnectorQuerySource[],
  options?: ConnectorQueryVerificationOptions,
): EmailVerification {
  const verification = getConnectorQueryVerification(emailCount, sources, queryStatus, options);
  return {
    query_status: verification.query_status,
    is_complete: verification.is_complete,
    empty_result_verified: verification.empty_result_verified,
    emails_found: emailCount,
    expected_sources: verification.expected_sources,
    complete_sources: verification.complete_sources,
    reported_source_items: verification.reported_source_items,
    validation_errors: verification.validation_errors,
    sources: verification.sources,
  };
}

/**
 * Return only source ledgers that can safely replace cached calendar rows.
 *
 * Aggregate verification can be partial while one provider/account is still
 * authoritative. Suppression therefore operates per exact source, but fails
 * closed for global payload ambiguity, duplicate ledgers, incomplete source
 * inventory, or a mismatch between reported and exactly attributed items.
 */
export function authoritativeCalendarSnapshotSources(
  verification: ConnectorQueryVerification,
  observedItems: ConnectorObservedSourceCount[],
  expectedSourceInventoryComplete: boolean | undefined,
): ConnectorQuerySource[] {
  if (expectedSourceInventoryComplete !== true) return [];

  const sourceLabel = (source: Pick<ConnectorQuerySource, "provider" | "account_id">): string =>
    `${source.provider}${source.account_id ? `/${source.account_id}` : ""}`;
  const sourceKey = (source: Pick<ConnectorQuerySource, "provider" | "account_id">): string =>
    `${normalizeCalendarConnectorProvider(source.provider, "unknown")}\u0000${source.account_id ?? ""}`;
  const sourceLabels = new Set(verification.sources.map(sourceLabel));
  const hasGlobalAmbiguity = verification.validation_errors.some((error) =>
    error === "expected_source_inventory_unverified" ||
    error.startsWith("source_item_count_mismatch:") ||
    error.endsWith(":unattributed_or_ambiguous_payload_items") ||
    ![...sourceLabels].some((label) => error.startsWith(`${label}:`))
  );
  if (hasGlobalAmbiguity) return [];
  if (verification.query_status !== "complete" &&
      verification.sources.every((source) => source.query_status === "complete")) {
    // A contradictory legacy aggregate status is evidence that the source
    // ledger alone does not describe why the query was incomplete.
    return [];
  }

  const ledgerCounts = new Map<string, number>();
  for (const source of verification.sources) {
    const key = sourceKey(source);
    ledgerCounts.set(key, (ledgerCounts.get(key) ?? 0) + 1);
  }

  const observedCounts = new Map<string, number>();
  for (const observed of observedItems) {
    if (!Number.isInteger(observed.items) || observed.items < 0) return [];
    const key = sourceKey(observed);
    observedCounts.set(key, (observedCounts.get(key) ?? 0) + observed.items);
  }

  return verification.sources.filter((source) => {
    if (source.query_status !== "complete") return false;
    const key = sourceKey(source);
    if (ledgerCounts.get(key) !== 1) return false;
    if (!Number.isInteger(source.items_supplied) || (source.items_supplied ?? -1) < 0) return false;
    if (verification.validation_errors.some((error) => error.startsWith(`${sourceLabel(source)}:`))) {
      return false;
    }
    return (observedCounts.get(key) ?? 0) === source.items_supplied;
  });
}

function calendarEventSourceKey(event: CalendarEvent): string | null {
  const provider = event.provider ?? event.calendar_provider;
  if (!provider || !event.event_id) return null;
  return buildCalendarConnectorSourceKey({
    provider,
    accountId: event.account_id,
    calendarId: event.calendar_id,
    eventId: event.event_id,
    eventUid: event.calendar_event_uid,
    occurrenceKey: event.occurrence_key,
  });
}

function recentEmailSourceKey(email: RecentEmail): string | null {
  if (!email.provider) return null;
  const provider = normalizeEmailConnectorProvider(email.provider);
  const objectId = provider === "microsoft_365"
    ? email.internet_message_id ?? email.message_id ?? email.conversation_id ?? email.thread_id
    : email.message_id ?? email.internet_message_id ?? email.conversation_id ?? email.thread_id;
  if (!objectId) return null;
  return buildConnectorSourceKey({ provider, accountId: email.account_id, objectId });
}

export function calendarDisplayFingerprint(event: { title: string; start: string; end: string }): string {
  const normalizeTimestamp = (value: string): string => {
    const timestamp = new Date(value);
    return Number.isNaN(timestamp.getTime()) ? value.trim() : timestamp.toISOString();
  };
  return [
    event.title.trim().toLowerCase(),
    normalizeTimestamp(event.start),
    normalizeTimestamp(event.end),
  ].join("|");
}

export function isActiveExternalCalendarEvent(event: {
  is_all_day?: boolean;
  calendar_status?: string;
  user_response_status?: string;
  is_cancelled?: boolean;
}): boolean {
  const status = (event.calendar_status ?? "").trim().toLowerCase();
  const response = (event.user_response_status ?? "").trim().toLowerCase();
  return event.is_all_day !== true &&
    event.is_cancelled !== true &&
    !["cancelled", "canceled", "deleted"].includes(status) &&
    response !== "declined";
}

function isValidTimedCalendarEvent(event: { start: string; end: string }): boolean {
  const start = new Date(event.start);
  const end = new Date(event.end);
  return Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && end > start;
}

function normalizedConnectorCalendarEvents(events: CalendarEvent[]): CalendarEvent[] {
  const sourceKeys = new Set<string>();
  const fingerprints = new Set<string>();
  const normalized: CalendarEvent[] = [];

  for (const event of events) {
    if (!isActiveExternalCalendarEvent(event) || !isValidTimedCalendarEvent(event)) continue;
    const sourceKey = calendarEventSourceKey(event);
    const fingerprint = calendarDisplayFingerprint(event);
    if ((sourceKey && sourceKeys.has(sourceKey)) || fingerprints.has(fingerprint)) continue;
    if (sourceKey) sourceKeys.add(sourceKey);
    fingerprints.add(fingerprint);
    normalized.push(event);
  }
  return normalized;
}

function normalizedRecentEmails(emails: RecentEmail[]): RecentEmail[] {
  const identities = new Set<string>();
  const normalized: RecentEmail[] = [];
  for (const email of emails) {
    const sourceKey = recentEmailSourceKey(email);
    const fallback = [email.from.trim().toLowerCase(), email.date, email.subject.trim().toLowerCase()].join("|");
    const identity = sourceKey ?? fallback;
    if (identities.has(identity)) continue;
    identities.add(identity);
    normalized.push({
      ...email,
      ...(email.provider ? { provider: normalizeEmailConnectorProvider(email.provider) } : {}),
    });
  }
  return normalized;
}

function observedItemsBySource(
  items: Array<{ provider?: string; calendar_provider?: string; account_id?: string }>,
  lane: "calendar" | "email",
): Array<{ provider: string; account_id?: string; items: number }> {
  const counts = new Map<string, { provider: string; account_id?: string; items: number }>();
  for (const item of items) {
    const rawProvider = item.provider ?? item.calendar_provider;
    const provider = lane === "calendar"
      ? normalizeCalendarConnectorProvider(rawProvider, "unknown")
      : normalizeEmailConnectorProvider(rawProvider, "unknown");
    const key = `${provider}\u0000${item.account_id ?? ""}`;
    const existing = counts.get(key);
    if (existing) existing.items++;
    else counts.set(key, {
      provider,
      ...(item.account_id ? { account_id: item.account_id } : {}),
      items: 1,
    });
  }
  return [...counts.values()];
}

export function eventOverlapsLocalDate(
  startValue: Date | string,
  endValue: Date | string,
  localDate: string,
  timezone: string,
): boolean {
  const start = startValue instanceof Date ? startValue : new Date(startValue);
  const end = endValue instanceof Date ? endValue : new Date(endValue);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) return false;
  const inclusiveEnd = new Date(end.getTime() - 1);
  return dateInTimezone(start, timezone) <= localDate &&
    dateInTimezone(inclusiveEnd, timezone) >= localDate;
}

export function getMeetingSummaryPart(verification: CalendarVerification): string {
  const count = verification.meetings_found;
  const noun = count === 1 ? "meeting" : "meetings";

  if (verification.is_complete) return `${count} ${noun} today`;
  if (count > 0) return `${count} known ${noun} today`;
  return "Calendar not verified";
}

// ---------------------------------------------------------------------------
// Stage-change activities (last 24h)
// ---------------------------------------------------------------------------

interface StageChangeActivity {
  id: string;
  deal_id: string | null;
  deal_name: string | null;
  old_stage: string;
  new_stage: string;
  occurred_at: Date;
}

export async function loadStageChangeActivities(userId: string): Promise<StageChangeActivity[]> {
  const since = new Date();
  since.setDate(since.getDate() - 1);
  try {
    const { data: rows, error } = await supabaseAdmin()
      .from("activities")
      .select("id, deal_id, data, occurred_at")
      .eq("user_id", userId)
      .eq("data->>type", "stage_change")
      .gte("occurred_at", since.toISOString())
      .order("occurred_at", { ascending: false })
      .limit(20);
    if (error) throw error;
    const activityRows = (rows ?? []) as Array<{
      id: string;
      deal_id: string | null;
      data: Record<string, unknown> | null;
      occurred_at: string;
    }>;

    const dealIds = Array.from(
      new Set(activityRows.map((r) => r.deal_id).filter((id): id is string => !!id)),
    );
    const dealNameById = new Map<string, string>();
    const deletedDealIds = new Set<string>();
    if (dealIds.length > 0) {
      // Scoped to the caller: an activity's deal_id is an id, not proof of
      // ownership, so the name lookup must never resolve another account's deal.
      const { data: dealRows, error: dealErr } = await supabaseAdmin()
        .from("deals")
        .select("id, data, deleted_at")
        .eq("user_id", userId)
        .in("id", dealIds);
      if (dealErr) throw dealErr;
      for (const d of (dealRows ?? []) as Array<{
        id: string;
        data: Record<string, unknown> | null;
        deleted_at: string | null;
      }>) {
        if (d.deleted_at) {
          deletedDealIds.add(d.id);
          continue;
        }
        const name = (d.data as { name?: string } | null)?.name;
        if (name) dealNameById.set(d.id, name);
      }
    }

    return activityRows
      .filter((r) => !r.deal_id || !deletedDealIds.has(r.deal_id))
      .map((r) => {
        // Writers store old_stage/new_stage at the top level of the activity
        // data; older rows may carry them under data.metadata.
        const data = (r.data ?? {}) as {
          old_stage?: string;
          new_stage?: string;
          metadata?: { old_stage?: string; new_stage?: string };
        };
        return {
          id: r.id,
          deal_id: r.deal_id,
          deal_name: r.deal_id ? dealNameById.get(r.deal_id) ?? null : null,
          old_stage: data.old_stage ?? data.metadata?.old_stage ?? "unknown",
          new_stage: data.new_stage ?? data.metadata?.new_stage ?? "unknown",
          occurred_at: new Date(r.occurred_at),
        };
      });
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Recent activity (with sentiment signals, last 7 days)
// ---------------------------------------------------------------------------

export async function loadRecentActivity(userId: string, limit: number): Promise<Array<Record<string, unknown>>> {
  const all = await storage.getRecentActivities(userId, 7);
  const dealIds = Array.from(new Set(all.map((a) => a.dealId).filter((id): id is string => !!id)));
  const deletedDealIds = new Set<string>();
  if (dealIds.length > 0) {
    try {
      const { data: rows, error } = await supabaseAdmin()
        .from("deals")
        .select("id")
        .in("id", dealIds)
        .not("deleted_at", "is", null);
      if (error) throw error;
      for (const r of (rows ?? []) as Array<{ id: string }>) deletedDealIds.add(r.id);
    } catch {
      // Best effort: show the activity rather than hide the whole section.
    }
  }
  // Drop activity on soft-deleted deals; the record_deleted audit row stays.
  const activities = all.filter(
    (a) =>
      !a.dealId ||
      !deletedDealIds.has(a.dealId) ||
      (a.data as { type?: string } | null)?.type === "record_deleted",
  );
  return activities.slice(0, limit).map((a) => {
    const data = (a.data ?? {}) as Record<string, unknown>;
    return {
      id: a.id,
      type: data.type ?? null,
      subject: data.subject ?? null,
      sentiment: data.sentiment ?? null,
      sentiment_score: data.sentiment_score ?? null,
      direction: data.direction ?? null,
      occurred_at: a.occurredAt,
      contact_id: a.contactId,
      deal_id: a.dealId,
    };
  });
}

// ---------------------------------------------------------------------------
// Pipeline: weighted value, win rate, top active deals, stale deals
// ---------------------------------------------------------------------------

interface PipelineSummary {
  weighted_value: number;
  total_value: number;
  open_deal_count: number;
  win_rate: number;
  unweighted_open_deal_count: number;
  top_active_deals: Array<Record<string, unknown>>;
  stale_deals: Array<Record<string, unknown>>;
}

export async function computePipelineSummary(
  userId: string,
  staleThresholdDays: number,
  productKey?: string,
  stageProbabilities?: Map<string, number>,
): Promise<{ summary: PipelineSummary; openDeals: Awaited<ReturnType<typeof storage.listDeals>> }> {
  if (!stageProbabilities) {
    try {
      const profile = await storage.getExistingUserProfile(userId);
      stageProbabilities = stageProbabilityMap(profile?.salesProcess);
    } catch (err) {
      console.error("[briefGenerator] could not load stage probabilities:", err);
    }
  }
  const openDeals = await storage.listDeals(userId, {
    limit: 200,
    ...(productKey ? { productKey } : {}),
  });

  let totalValue = 0;
  let weightedValue = 0;
  let openDealCount = 0;
  let closedWonCount = 0;
  let closedTotal = 0;
  let unweightedOpenDealCount = 0;

  for (const d of openDeals) {
    const data = (d.data ?? {}) as Record<string, unknown>;
    const stage = String(data.stage ?? "");
    const rawValue = data.value;
    const value =
      typeof rawValue === "number"
        ? rawValue
        : typeof rawValue === "string" && /^\d+(\.\d+)?$/.test(rawValue)
          ? parseFloat(rawValue)
          : 0;

    if (isClosedWonStage(stage)) {
      closedWonCount += 1;
      closedTotal += 1;
      continue;
    }
    if (isClosedLostStage(stage)) {
      closedTotal += 1;
      continue;
    }

    openDealCount += 1;
    totalValue += value;
    weightedValue += weightedDealValue(data, stageProbabilities);
    if (value > 0 && effectiveProbability(data, stageProbabilities) === 0) unweightedOpenDealCount += 1;
  }

  const winRate = closedTotal > 0 ? Math.round((closedWonCount / closedTotal) * 100) : 0;

  const now = new Date();
  const staleCutoff = new Date(now);
  staleCutoff.setDate(staleCutoff.getDate() - staleThresholdDays);

  const activeOpenDeals = openDeals.filter((d) => {
    const data = (d.data ?? {}) as Record<string, unknown>;
    return !isClosedStage(data.stage);
  });

  const topActive = [...activeOpenDeals]
    .sort((a, b) => {
      const av = Number(((a.data as Record<string, unknown>)?.value as number | string | undefined) ?? 0);
      const bv = Number(((b.data as Record<string, unknown>)?.value as number | string | undefined) ?? 0);
      return (isNaN(bv) ? 0 : bv) - (isNaN(av) ? 0 : av);
    })
    .slice(0, 5)
    .map((d) => {
      const data = (d.data ?? {}) as Record<string, unknown>;
      return {
        id: d.id,
        name: data.name ?? null,
        stage: data.stage ?? null,
        value: data.value ?? null,
        last_activity_at: d.lastActivityAt ?? null,
        product_key: data.product_key ?? null,
      };
    });

  const stale = activeOpenDeals
    .filter((d) => !isParkedDeal((d.data ?? {}) as Record<string, unknown>))
    .filter((d) => {
      const last = d.lastActivityAt ?? d.updatedAt ?? d.createdAt;
      const lastDate = last instanceof Date ? last : new Date(String(last ?? new Date()));
      return lastDate < staleCutoff;
    })
    .map((d) => {
      const data = (d.data ?? {}) as Record<string, unknown>;
      const last = d.lastActivityAt ?? d.updatedAt ?? d.createdAt;
      const lastDate = last instanceof Date ? last : new Date(String(last ?? new Date()));
      return {
        id: d.id,
        name: data.name ?? null,
        stage: data.stage ?? null,
        value: data.value ?? null,
        last_activity_at: d.lastActivityAt ?? null,
        days_stale: Math.floor((now.getTime() - lastDate.getTime()) / 86400000),
        product_key: data.product_key ?? null,
        next_step: data.next_step ?? null,
      };
    })
    .sort((a, b) => {
      const av = Number(a.value ?? 0);
      const bv = Number(b.value ?? 0);
      const byValue = (Number.isFinite(bv) ? bv : 0) - (Number.isFinite(av) ? av : 0);
      return byValue !== 0 ? byValue : b.days_stale - a.days_stale;
    })
    .slice(0, 10);

  return {
    summary: {
      weighted_value: Math.round(weightedValue * 100) / 100,
      total_value: Math.round(totalValue * 100) / 100,
      open_deal_count: openDealCount,
      win_rate: winRate,
      unweighted_open_deal_count: unweightedOpenDealCount,
      top_active_deals: topActive,
      stale_deals: stale,
    },
    openDeals,
  };
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Task data is schemaless JSONB and create_task stores the key as snake_case
 * (`due_date`), so read that first and accept camelCase as a fallback.
 */
export function taskDueDate(task: { data: unknown }): string | undefined {
  const data = (task.data ?? {}) as Record<string, unknown>;
  const raw = data.due_date ?? data.dueDate;
  return typeof raw === "string" && raw.length > 0 ? raw.slice(0, 10) : undefined;
}

export function splitPendingTasks<T extends { data: unknown }>(
  pendingTasks: T[],
  todayStr: string,
  tomorrowStr: string,
  endOfWeekStr: string,
) {
  const isFollowUp = (t: T) => ((t.data ?? {}) as Record<string, unknown>).type === "follow_up";
  const dueToday = pendingTasks.filter((t) => taskDueDate(t) === todayStr);
  return {
    // Follow-ups due today are listed on their own, so keep them out of this list.
    todayTasks: dueToday.filter((t) => !isFollowUp(t)),
    followUpsDueToday: dueToday.filter(isFollowUp),
    tomorrowTasks: pendingTasks.filter((t) => taskDueDate(t) === tomorrowStr),
    weekTasks: pendingTasks.filter((t) => {
      const due = taskDueDate(t);
      return !!due && due > todayStr && due <= endOfWeekStr;
    }),
    undatedTasks: pendingTasks.filter((t) => !taskDueDate(t)),
  };
}

/** Names for the contacts attached to listed tasks, one scoped query. Degrades to an empty map. */
async function loadContactNames(userId: string, contactIds: string[]): Promise<Map<string, string | null>> {
  const names = new Map<string, string | null>();
  if (contactIds.length === 0) return names;
  try {
    const { data: rows, error } = await supabaseAdmin()
      .from("contacts")
      .select("id, data")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .in("id", contactIds);
    if (error) throw error;
    for (const r of (rows ?? []) as Array<{ id: string; data: Record<string, unknown> | null }>) {
      const name = r.data?.name;
      names.set(r.id, typeof name === "string" && name.trim() ? name : null);
    }
  } catch (err) {
    console.error("[briefGenerator] contact name lookup failed:", err);
  }
  return names;
}

/** True number of pending tasks; null when the count cannot be read. */
async function countPendingTasks(userId: string): Promise<number | null> {
  try {
    const { count, error } = await supabaseAdmin()
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("data->>status", "pending")
      .is("deleted_at", null);
    if (error) throw error;
    return typeof count === "number" ? count : null;
  } catch (err) {
    console.error("[briefGenerator] pending task count failed:", err);
    return null;
  }
}

export async function generateMorningBrief(
  userId: string,
  options: ExternalBriefData = {},
): Promise<Record<string, unknown>> {
  const now = new Date();
  const profile = await storage.getUserProfile(userId);
  const timezone = profile?.timezone ?? "UTC";
  const connectorExpectations = getConnectorExpectations(profile?.scheduledTaskPreferences);
  const todayStr = todayInTimezone(timezone);
  const tomorrowStr = addDaysISO(todayStr, 1);
  const dayAfterTomorrowStr = addDaysISO(todayStr, 2);
  const endOfWeekStr = addDaysISO(todayStr, 7);

  const productKey = options.productKey ?? undefined;
  const autoFilterEnabled = profile?.autoEmailFilterEnabled ?? true;
  const coldThresholdDays = profile?.coldThresholdDays ?? 14;
  const staleThresholdDays = profile?.staleDealThresholdDays ?? 14;

  const calendarEvents = normalizedConnectorCalendarEvents(toCalendarEvents(options.calendarEvents));
  const recentEmails = normalizedRecentEmails(toRecentEmails(options.recentEmails));
  const calendarObservedBySource = observedItemsBySource(calendarEvents, "calendar");
  const emailObservedBySource = observedItemsBySource(recentEmails, "email");
  const calendarVerificationOptions: ConnectorQueryVerificationOptions = {
    expectedRange: {
      start: `${todayStr}T00:00:00`,
      end: `${dayAfterTomorrowStr}T00:00:00`,
      timezone,
    },
    observedSourceItemCount: calendarEvents.length,
    observedItemsBySource: calendarObservedBySource,
    expectedSources: connectorExpectations.calendar,
    expectedSourceInventoryComplete: connectorExpectations.inventory.calendar.complete,
    providerLane: "calendar",
  };
  const liveCalendarSnapshot = getConnectorQueryVerification(
    calendarEvents.length,
    options.calendarSources,
    options.calendarQueryStatus,
    calendarVerificationOptions,
  );

  // Fan these queries out in parallel. They're all independent.
  const [
    todaysMeetings,
    tomorrowStoredMeetings,
    pendingTasks,
    overdueTasks,
    stageChanges,
    recentActivity,
    { summary: pipeline, openDeals },
    pendingTasksTotal,
  ] = await Promise.all([
    storage.getTodaysMeetings(userId, timezone),
    storage.getMeetingsForLocalDate(userId, tomorrowStr, timezone),
    storage.listTasks(userId, { status: "pending", limit: 50 }),
    storage.getOverdueTasks(userId),
    loadStageChangeActivities(userId),
    loadRecentActivity(userId, 15),
    computePipelineSummary(
      userId,
      staleThresholdDays,
      productKey,
      stageProbabilityMap(profile?.salesProcess),
    ),
    countPendingTasks(userId),
  ]);

  // ---- Names for task items (deal and contact), so Claude need not look them up ----
  const dealNameById = new Map<string, string | null>();
  for (const d of openDeals) {
    const name = (d.data as Record<string, unknown>)?.name;
    dealNameById.set(d.id, typeof name === "string" ? name : null);
  }
  const listedTasks = [...pendingTasks, ...overdueTasks];
  const contactNameById = await loadContactNames(
    userId,
    Array.from(new Set(listedTasks.map((t) => t.contactId).filter((id): id is string => !!id))),
  );
  const taskNameMeta = (t: { dealId: string | null; contactId: string | null }) => ({
    deal_name: t.dealId ? dealNameById.get(t.dealId) ?? null : null,
    contact_id: t.contactId ?? null,
    contact_name: t.contactId ? contactNameById.get(t.contactId) ?? null : null,
  });

  // ---- Tasks split by due date ----
  const { todayTasks, tomorrowTasks, weekTasks, undatedTasks, followUpsDueToday } = splitPendingTasks(
    pendingTasks,
    todayStr,
    tomorrowStr,
    endOfWeekStr,
  );

  // ---- Tomorrow's meetings ----
  const completeCalendarSources = authoritativeCalendarSnapshotSources(
    liveCalendarSnapshot,
    calendarObservedBySource,
    connectorExpectations.inventory.calendar.complete,
  );
  const omitConnectorSnapshotRows = <T extends { data: unknown }>(meetings: T[]): T[] =>
    meetings.filter((meeting) => {
      if (completeCalendarSources.length === 0) return true;
      const data = (meeting.data ?? {}) as Record<string, unknown>;
      const rawProvider = typeof data.calendar_provider === "string"
        ? data.calendar_provider
        : typeof data.provider === "string"
          ? data.provider
          : typeof data.calendar_event_id === "string"
            ? "google_calendar"
            : null;
      const hasConnectorIdentity = typeof data.calendar_source_key === "string" ||
        typeof data.calendar_event_id === "string";
      if (!rawProvider || !hasConnectorIdentity) return true;
      const provider = normalizeCalendarConnectorProvider(rawProvider, "unknown");
      const accountId = typeof data.source_account_id === "string"
        ? data.source_account_id
        : typeof data.calendar_account_id === "string"
          ? data.calendar_account_id
          : undefined;
      return !completeCalendarSources.some((source) => source.provider === provider &&
        (source.account_id ?? "") === (accountId ?? ""));
    });
  // A complete live snapshot is authoritative for connector-backed rows. Use
  // it instead of stale cached times/statuses, while retaining manual meetings
  // and provider rows whose source did not complete.
  const effectiveTodaysMeetings = omitConnectorSnapshotRows(todaysMeetings);
  const tomorrowMeetings = omitConnectorSnapshotRows(tomorrowStoredMeetings);

  // ---- Deal -> product key map (used to tag items + cold contacts) ----
  const dealProductKeyMap = new Map<string, string>();
  for (const d of openDeals) {
    const pk = (d.data as Record<string, unknown>)?.product_key;
    if (typeof pk === "string") dealProductKeyMap.set(d.id, pk);
  }

  // ---- Cold contacts (used for horizon items in open_tasks section) ----
  const contacts = await storage.listContacts(userId, { limit: 200 });
  const coldCutoff = new Date(now);
  coldCutoff.setDate(coldCutoff.getDate() - coldThresholdDays);
  const coldContacts = contacts
    .filter((c) => {
      if (!c.lastActivityAt) return false;
      const last = c.lastActivityAt instanceof Date ? c.lastActivityAt : new Date(c.lastActivityAt as string);
      return last < coldCutoff;
    })
    .slice(0, 5);

  // ---- Today's meetings section ----
  const meetingItems: BriefItem[] = effectiveTodaysMeetings.map((m) => {
    const data = (m.data as Record<string, unknown>) ?? {};
    return {
      type: "meeting",
      id: m.id,
      title: (data.title as string) ?? "Untitled Meeting",
      subtitle: formatTime(m.startsAt, timezone),
      action: "get_meeting",
      urgency: "high",
      metadata: {
        starts_at: m.startsAt,
        ends_at: m.endsAt,
        deal_id: m.dealId,
        product_key: m.dealId ? dealProductKeyMap.get(m.dealId) ?? null : null,
      },
    };
  });

  // Merge external events by provider-qualified identity. A title/time
  // fingerprint is a display-only fallback for legacy rows without source IDs.
  const seenSourceKeys = new Set(effectiveTodaysMeetings
    .map((meeting) => (meeting.data as Record<string, unknown>)?.calendar_source_key)
    .filter((key): key is string => typeof key === "string"));
  const seenFingerprints = new Set(effectiveTodaysMeetings.map((meeting) => calendarDisplayFingerprint({
    title: String((meeting.data as Record<string, unknown>)?.title ?? ""),
    start: meeting.startsAt instanceof Date ? meeting.startsAt.toISOString() : String(meeting.startsAt),
    end: meeting.endsAt instanceof Date ? meeting.endsAt.toISOString() : String(meeting.endsAt),
  })));
  for (const ev of calendarEvents) {
    if (!isActiveExternalCalendarEvent(ev)) continue;
    if (!eventOverlapsLocalDate(ev.start, ev.end, todayStr, timezone)) continue;
    const sourceKey = calendarEventSourceKey(ev);
    const fingerprint = calendarDisplayFingerprint(ev);
    if ((sourceKey && seenSourceKeys.has(sourceKey)) || seenFingerprints.has(fingerprint)) continue;
    meetingItems.push({
      type: "calendar_event",
      title: ev.title || "Untitled Event",
      subtitle: formatTime(ev.start, timezone) + (ev.location ? ` @ ${ev.location}` : ""),
      urgency: "high",
      metadata: {
        start: ev.start,
        end: ev.end,
        attendees: ev.attendees,
        location: ev.location,
        provider: ev.provider ?? ev.calendar_provider,
        account_id: ev.account_id,
        calendar_id: ev.calendar_id,
        event_id: ev.event_id,
        calendar_event_uid: ev.calendar_event_uid,
        occurrence_key: ev.occurrence_key,
        is_internal_only: ev.is_internal_only,
        calendar_source_key: sourceKey,
        source_url: ev.source_url,
      },
    });
    if (sourceKey) seenSourceKeys.add(sourceKey);
    seenFingerprints.add(fingerprint);
  }

  // ---- Tomorrow preview, including provider-native connector events ----
  const tomorrowItems: BriefItem[] = tomorrowMeetings.map((meeting) => {
    const data = (meeting.data as Record<string, unknown>) ?? {};
    return {
      type: "meeting",
      id: meeting.id,
      title: (data.title as string) ?? "Untitled Meeting",
      subtitle: formatTime(meeting.startsAt, timezone),
      action: "get_meeting",
      urgency: "normal",
      metadata: {
        starts_at: meeting.startsAt,
        ends_at: meeting.endsAt,
        deal_id: meeting.dealId,
        product_key: meeting.dealId ? dealProductKeyMap.get(meeting.dealId) ?? null : null,
      },
    };
  });
  const tomorrowSourceKeys = new Set(tomorrowMeetings
    .map((meeting) => (meeting.data as Record<string, unknown>)?.calendar_source_key)
    .filter((key): key is string => typeof key === "string"));
  const tomorrowFingerprints = new Set(tomorrowMeetings.map((meeting) => calendarDisplayFingerprint({
    title: String((meeting.data as Record<string, unknown>)?.title ?? ""),
    start: meeting.startsAt instanceof Date ? meeting.startsAt.toISOString() : String(meeting.startsAt),
    end: meeting.endsAt instanceof Date ? meeting.endsAt.toISOString() : String(meeting.endsAt),
  })));
  for (const event of calendarEvents) {
    if (!isActiveExternalCalendarEvent(event)) continue;
    if (!eventOverlapsLocalDate(event.start, event.end, tomorrowStr, timezone)) continue;
    const sourceKey = calendarEventSourceKey(event);
    const fingerprint = calendarDisplayFingerprint(event);
    if ((sourceKey && tomorrowSourceKeys.has(sourceKey)) || tomorrowFingerprints.has(fingerprint)) continue;
    tomorrowItems.push({
      type: "calendar_event",
      title: event.title || "Untitled Event",
      subtitle: formatTime(event.start, timezone) + (event.location ? ` @ ${event.location}` : ""),
      urgency: "normal",
      metadata: {
        start: event.start,
        end: event.end,
        attendees: event.attendees,
        location: event.location,
        provider: event.provider ?? event.calendar_provider,
        account_id: event.account_id,
        calendar_id: event.calendar_id,
        event_id: event.event_id,
        calendar_event_uid: event.calendar_event_uid,
        occurrence_key: event.occurrence_key,
        is_internal_only: event.is_internal_only,
        calendar_source_key: sourceKey,
        source_url: event.source_url,
      },
    });
    if (sourceKey) tomorrowSourceKeys.add(sourceKey);
    tomorrowFingerprints.add(fingerprint);
  }
  tomorrowItems.push(...tomorrowTasks.map((task): BriefItem => {
    const data = (task.data as Record<string, unknown>) ?? {};
    return {
      type: "task",
      id: task.id,
      title: (data.description as string) ?? "",
      subtitle: `Due tomorrow · ${data.priority ?? "normal"}`,
      urgency: "normal",
      metadata: {
        deal_id: task.dealId,
        product_key: task.dealId ? dealProductKeyMap.get(task.dealId) ?? null : null,
        ...taskNameMeta(task),
      },
    };
  }));

  // ---- Open tasks (due today, overdue, follow-ups) ----
  const openTaskItems: BriefItem[] = [
    ...overdueTasks.map((t): BriefItem => {
      const data = (t.data as Record<string, unknown>) ?? {};
      return {
        type: "overdue_task",
        id: t.id,
        title: (data.description as string) ?? "",
        subtitle: `Overdue since ${taskDueDate(t) ?? "?"}`,
        action: "complete_task",
        urgency: "high",
        metadata: {
          deal_id: t.dealId,
          product_key: t.dealId ? dealProductKeyMap.get(t.dealId) ?? null : null,
          ...taskNameMeta(t),
        },
      };
    }),
    ...todayTasks.map((t): BriefItem => {
      const data = (t.data as Record<string, unknown>) ?? {};
      const priority = String(data.priority ?? "normal");
      return {
        type: "task",
        id: t.id,
        title: (data.description as string) ?? "",
        subtitle: `Due today · ${priority}`,
        action: "complete_task",
        urgency: priority === "urgent" || priority === "high" ? "high" : "normal",
        metadata: {
          deal_id: t.dealId,
          product_key: t.dealId ? dealProductKeyMap.get(t.dealId) ?? null : null,
          ...taskNameMeta(t),
        },
      };
    }),
    ...followUpsDueToday.map((t): BriefItem => {
      const data = (t.data as Record<string, unknown>) ?? {};
      return {
        type: "follow_up",
        id: t.id,
        title: (data.description as string) ?? "",
        subtitle: `Follow-up due today · ${data.priority ?? "normal"}`,
        action: "complete_task",
        urgency: "high",
        metadata: {
          deal_id: t.dealId,
          product_key: t.dealId ? dealProductKeyMap.get(t.dealId) ?? null : null,
          ...taskNameMeta(t),
        },
      };
    }),
    ...weekTasks.map((t): BriefItem => {
      const data = (t.data as Record<string, unknown>) ?? {};
      return {
        type: "task",
        id: t.id,
        title: (data.description as string) ?? "",
        subtitle: `Due ${taskDueDate(t)} · ${data.priority ?? "normal"}`,
        urgency: "low",
        metadata: {
          deal_id: t.dealId,
          product_key: t.dealId ? dealProductKeyMap.get(t.dealId) ?? null : null,
          ...taskNameMeta(t),
        },
      };
    }),
    ...undatedTasks.map((t): BriefItem => {
      const data = (t.data as Record<string, unknown>) ?? {};
      return {
        type: "task",
        id: t.id,
        title: (data.description as string) ?? "",
        subtitle: `No due date · ${data.priority ?? "normal"}`,
        action: "complete_task",
        urgency: "low",
        metadata: {
          deal_id: t.dealId,
          product_key: t.dealId ? dealProductKeyMap.get(t.dealId) ?? null : null,
          ...taskNameMeta(t),
        },
      };
    }),
  ];

  // ---- Unanswered emails from connectors (filtered) ----
  const unansweredEmails = recentEmails
    .filter((email) => {
      if (!email.is_unread) return false;
      if (autoFilterEnabled && isAutoFilteredEmail(email.from, email.subject)) return false;
      return true;
    })
    .slice(0, 20)
    .map((email) => ({
      thread_id: email.thread_id ?? null,
      from: email.from,
      subject: email.subject,
      date: email.date,
      body_preview: email.body_preview ?? null,
      provider: email.provider ? normalizeEmailConnectorProvider(email.provider) : null,
      account_id: email.account_id ?? null,
      message_id: email.message_id ?? null,
      internet_message_id: email.internet_message_id ?? null,
      conversation_id: email.conversation_id ?? email.thread_id ?? null,
      source_url: email.source_url ?? null,
    }));

  const todaySectionItems: BriefItem[] = [
    ...meetingItems,
    ...openTaskItems.filter((item) => item.urgency !== "low"),
    ...stageChanges.map((change): BriefItem => ({
      type: "stage_change",
      id: change.id,
      title: change.deal_name ?? "Unknown Deal",
      subtitle: `${change.old_stage} → ${change.new_stage}`,
      action: change.deal_id ? "get_deal" : undefined,
      urgency: "normal",
      metadata: { deal_id: change.deal_id },
    })),
    ...unansweredEmails.map((email): BriefItem => ({
      type: "unanswered_email",
      id: recentEmailSourceKey(email as RecentEmail) ?? email.thread_id ?? undefined,
      title: email.subject || "No subject",
      subtitle: `From ${email.from} · ${email.date}`,
      action: "view_email",
      urgency: "normal",
      metadata: {
        provider: email.provider,
        account_id: email.account_id,
        message_id: email.message_id,
        internet_message_id: email.internet_message_id,
        conversation_id: email.conversation_id,
        source_url: email.source_url,
      },
    })),
  ];
  const thisWeekItems = openTaskItems.filter((item) => item.urgency === "low");
  const horizonItems: BriefItem[] = [
    ...pipeline.stale_deals.map((deal): BriefItem => ({
      type: "stale_deal",
      id: typeof deal.id === "string" ? deal.id : undefined,
      title: typeof deal.name === "string" ? deal.name : "Unnamed Deal",
      subtitle: `Stage: ${String(deal.stage ?? "unknown")} · ${deal.days_stale} days without activity`,
      action: "get_deal",
      urgency: "normal",
      metadata: {
        product_key: deal.product_key,
        next_step: deal.next_step ?? null,
        days_stale: deal.days_stale,
      },
    })),
    ...coldContacts.map((contact): BriefItem => {
      const data = (contact.data as Record<string, unknown>) ?? {};
      return {
        type: "cold_contact",
        id: contact.id,
        title: typeof data.name === "string" ? data.name : "Unnamed Contact",
        subtitle: `No activity for ${coldThresholdDays}+ days`,
        action: "get_contact",
        urgency: "normal",
      };
    }),
  ];

  // ---- Counts / summary ----
  const totalOpenTasks = openTaskItems.length;
  const calendarVerification = getCalendarVerification(
    meetingItems.length,
    options.calendarQueryStatus,
    options.calendarSources,
    calendarVerificationOptions,
  );
  const suppliedEmailAsOf = options.emailQueryAsOf ? new Date(options.emailQueryAsOf) : null;
  const validEmailAsOf = suppliedEmailAsOf && Number.isFinite(suppliedEmailAsOf.getTime()) &&
    suppliedEmailAsOf.getTime() <= now.getTime() + 60_000 &&
    suppliedEmailAsOf.getTime() >= now.getTime() - 2 * 60 * 60 * 1000
    ? suppliedEmailAsOf
    : null;
  const emailRangeAnchor = validEmailAsOf ?? now;
  const fallbackLagTolerance = validEmailAsOf ? 0 : 30 * 60 * 1000;
  const emailRangeEnd = new Date(emailRangeAnchor.getTime() - fallbackLagTolerance);
  const emailRangeStart = new Date(emailRangeAnchor.getTime() - 24 * 60 * 60 * 1000 + fallbackLagTolerance);
  const emailVerification = getEmailVerification(
    recentEmails.length,
    options.emailQueryStatus,
    options.emailSources,
    {
      expectedRange: {
        start: emailRangeStart.toISOString(),
        end: emailRangeEnd.toISOString(),
      },
      observedSourceItemCount: recentEmails.length,
      observedItemsBySource: emailObservedBySource,
      expectedSources: connectorExpectations.email,
      expectedSourceInventoryComplete: connectorExpectations.inventory.email.complete,
      providerLane: "email",
      preValidationErrors: options.emailQueryAsOf && !validEmailAsOf
        ? ["email_query_as_of_outside_allowed_window"]
        : [],
    },
  );
  const summaryParts = [
    getMeetingSummaryPart(calendarVerification),
    overdueTasks.length > 0 ? `${overdueTasks.length} overdue task${overdueTasks.length !== 1 ? "s" : ""}` : null,
    stageChanges.length > 0 ? `${stageChanges.length} deal stage change${stageChanges.length !== 1 ? "s" : ""}` : null,
    followUpsDueToday.length > 0 ? `${followUpsDueToday.length} follow-up${followUpsDueToday.length !== 1 ? "s" : ""} due` : null,
    pipeline.stale_deals.length > 0 ? `${pipeline.stale_deals.length} stale deal${pipeline.stale_deals.length !== 1 ? "s" : ""}` : null,
    coldContacts.length > 0 ? `${coldContacts.length} cold contact${coldContacts.length !== 1 ? "s" : ""}` : null,
  ].filter((p): p is string => !!p);

  const summary = summaryParts.length > 0 ? summaryParts.join(" · ") : "All clear. No urgent items.";

  // ---- Final brief object ----
  return {
    generated_at: now.toISOString(),
    user_id: userId,
    product_key: productKey ?? null,
    timezone,
    summary,
    calendar_verification: calendarVerification,
    email_verification: emailVerification,
    today: { label: "Today", items: todaySectionItems },
    tomorrow: { label: "Tomorrow", items: tomorrowItems },
    this_week: { label: "This Week", items: thisWeekItems },
    horizon: { label: "Horizon", items: horizonItems },
    pipeline: {
      weighted_value: pipeline.weighted_value,
      total_value: pipeline.total_value,
      open_deal_count: pipeline.open_deal_count,
      win_rate: pipeline.win_rate,
      unweighted_open_deal_count: pipeline.unweighted_open_deal_count,
      top_active_deals: pipeline.top_active_deals,
      stale_deals: pipeline.stale_deals,
    },
    todays_meetings: meetingItems,
    open_tasks: openTaskItems,
    recent_activity: recentActivity,
    stage_changes: stageChanges.map((s) => ({
      id: s.id,
      deal_id: s.deal_id,
      deal_name: s.deal_name,
      old_stage: s.old_stage,
      new_stage: s.new_stage,
      occurred_at: s.occurred_at.toISOString(),
    })),
    cold_contacts: coldContacts.map((c) => {
      const data = (c.data as Record<string, unknown>) ?? {};
      const last = c.lastActivityAt instanceof Date ? c.lastActivityAt : c.lastActivityAt ? new Date(c.lastActivityAt as string) : null;
      return {
        id: c.id,
        name: data.name ?? null,
        email: data.email ?? null,
        last_activity_at: c.lastActivityAt,
        days_cold: last ? Math.floor((now.getTime() - last.getTime()) / 86400000) : null,
      };
    }),
    calendar_events: calendarEvents,
    recent_emails: recentEmails,
    unanswered_emails: unansweredEmails,
    counts: {
      meetings_today: meetingItems.length,
      meetings_tomorrow: tomorrowItems.filter((item) => item.type === "meeting" || item.type === "calendar_event").length,
      open_tasks: totalOpenTasks,
      pending_tasks_total: pendingTasksTotal ?? pendingTasks.length,
      overdue_tasks: overdueTasks.length,
      week_tasks: weekTasks.length,
      undated_tasks: undatedTasks.length,
      stage_changes: stageChanges.length,
      stale_deals: pipeline.stale_deals.length,
      cold_contacts: coldContacts.length,
      unanswered_emails: unansweredEmails.length,
    },
  };
}
