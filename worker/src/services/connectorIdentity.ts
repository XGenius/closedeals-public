/**
 * Provider-qualified identity for opaque objects returned by native connectors.
 *
 * Object, account, and container IDs are intentionally case-sensitive. Provider
 * names are canonicalized only to prevent aliases such as "outlook" and
 * "m365" from creating separate namespaces for the same connector.
 */
export interface ConnectorSourceIdentity {
  provider: string;
  objectId: string;
  accountId?: string | null;
  /** Stable drive, library, workspace, mailbox, or recorder namespace. */
  namespaceId?: string | null;
  /** @deprecated A movable folder/container must not be used as durable identity. */
  containerId?: string | null;
}

export interface CalendarConnectorSourceIdentity {
  provider: string;
  eventId: string;
  accountId?: string | null;
  calendarId?: string | null;
  eventUid?: string | null;
  occurrenceKey?: string | null;
}

const PROVIDER_ALIASES: Record<string, string> = {
  google: "google_workspace",
  google_email: "gmail",
  google_mail: "gmail",
  google_workspace_email: "gmail",
  google_workspace_gmail: "gmail",
  google_calendar: "google_calendar",
  google_workspace_calendar: "google_calendar",
  gcal: "google_calendar",
  gmail: "gmail",
  google_drive: "google_drive",
  google_workspace_drive: "google_drive",
  google_workspace_files: "google_drive",
  gdrive: "google_drive",
  m365: "microsoft_365",
  microsoft: "microsoft_365",
  microsoft365: "microsoft_365",
  microsoft_365: "microsoft_365",
  microsoft_365_calendar: "microsoft_365",
  microsoft_365_chat: "microsoft_365",
  microsoft_365_email: "microsoft_365",
  microsoft_365_files: "microsoft_365",
  outlook: "microsoft_365",
  outlook_calendar: "microsoft_365",
  outlook_email: "microsoft_365",
  outlook_mail: "microsoft_365",
  office365: "microsoft_365",
  office_365: "microsoft_365",
  office_365_calendar: "microsoft_365",
  office_365_email: "microsoft_365",
  one_drive: "microsoft_365",
  onedrive: "microsoft_365",
  sharepoint: "microsoft_365",
  microsoft_teams: "microsoft_365",
  teams: "microsoft_365",
  teams_chat: "microsoft_365",
};

export function normalizeConnectorProvider(
  provider: string | null | undefined,
  fallback = "unknown",
): string {
  const normalized = (provider ?? fallback)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return (PROVIDER_ALIASES[normalized] ?? normalized) || fallback;
}

export type ConnectorCapabilityLane = "calendar" | "email" | "files" | "transcripts";

/**
 * Normalize suite-level aliases into the provider namespace for a capability
 * lane. Google Workspace objects must not alternate between the suite label
 * and Gmail/Calendar/Drive labels, otherwise identical opaque IDs can produce
 * different source keys across task revisions.
 */
export function normalizeConnectorProviderForLane(
  provider: string | null | undefined,
  lane: ConnectorCapabilityLane,
  fallback = "unknown",
): string {
  const normalized = normalizeConnectorProvider(provider, fallback);
  if (normalized !== "google_workspace") return normalized;
  if (lane === "calendar") return "google_calendar";
  if (lane === "email") return "gmail";
  return "google_drive";
}

export const normalizeCalendarConnectorProvider = (
  provider: string | null | undefined,
  fallback = "google_calendar",
): string => normalizeConnectorProviderForLane(provider, "calendar", fallback);

export const normalizeEmailConnectorProvider = (
  provider: string | null | undefined,
  fallback = "unknown",
): string => normalizeConnectorProviderForLane(provider, "email", fallback);

export const normalizeFileConnectorProvider = (
  provider: string | null | undefined,
  fallback = "unknown",
): string => normalizeConnectorProviderForLane(provider, "files", fallback);

export const normalizeTranscriptConnectorProvider = (
  provider: string | null | undefined,
  fallback = "unknown",
): string => normalizeConnectorProviderForLane(provider, "transcripts", fallback);

function encodePart(value: string | null | undefined): string {
  return encodeURIComponent(value ?? "");
}

export function buildConnectorSourceKey(identity: ConnectorSourceIdentity): string {
  if (!identity.objectId) throw new Error("Connector source objectId is required");
  return [
    "v1",
    normalizeConnectorProvider(identity.provider),
    identity.accountId ?? "",
    identity.namespaceId ?? identity.containerId ?? "",
    identity.objectId,
  ]
    .map(encodePart)
    .join("|");
}

/**
 * Build the durable identity used for a calendar event.
 *
 * Microsoft Graph's default event ID can change when an event moves between
 * calendars, while iCalUId is unique across calendars and is occurrence-specific.
 * The M365 key therefore prefers iCalUId and never incorporates calendar metadata.
 * When the connector exposes only a raw event ID, that ID remains case-sensitive
 * and is scoped by provider plus the mailbox/account namespace when available.
 *
 * Google and other providers retain their account/calendar namespace for legacy
 * compatibility. A provider-independent UID is used only when an occurrence key
 * is also present, because some providers reuse one UID across a recurring series.
 */
export function buildCalendarConnectorSourceKey(
  identity: CalendarConnectorSourceIdentity,
): string {
  if (!identity.eventId) throw new Error("Calendar eventId is required");
  const provider = normalizeCalendarConnectorProvider(identity.provider);
  const eventUid = identity.eventUid?.trim() || null;
  const occurrenceKey = identity.occurrenceKey?.trim() || null;

  if (provider === "microsoft_365") {
    return buildConnectorSourceKey({
      provider,
      accountId: eventUid ? undefined : identity.accountId,
      objectId: eventUid ? `icaluid:${eventUid}` : `event:${identity.eventId}`,
    });
  }

  const stableUid = eventUid && occurrenceKey
    ? `icaluid:${eventUid}|occurrence:${occurrenceKey}`
    : `event:${identity.eventId}`;
  return buildConnectorSourceKey({
    provider,
    accountId: identity.accountId,
    containerId: identity.calendarId,
    objectId: stableUid,
  });
}

export function isLegacyGoogleProvider(provider: string | null | undefined): boolean {
  const normalized = normalizeCalendarConnectorProvider(provider);
  return normalized === "google_calendar" || normalized === "google_workspace" || normalized === "unknown";
}
