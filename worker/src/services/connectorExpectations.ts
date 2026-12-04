import {
  normalizeConnectorProviderForLane,
  type ConnectorCapabilityLane,
} from "./connectorIdentity";
import type { ConnectorExpectedSource } from "./connectorQueryVerification";

export type ConnectorExpectationLaneName = "calendar" | "email" | "transcripts" | "documents";
export type ConnectorInventoryStatus = "complete" | "legacy_unverified" | "unverified" | "declined";

export interface ConnectorInventoryState {
  complete: boolean;
  status: ConnectorInventoryStatus;
}

export interface ConnectorExpectations {
  calendar: ConnectorExpectedSource[];
  email: ConnectorExpectedSource[];
  transcripts: ConnectorExpectedSource[];
  documents: ConnectorExpectedSource[];
  inventory: Record<ConnectorExpectationLaneName, ConnectorInventoryState>;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function capabilityLane(lane: ConnectorExpectationLaneName): ConnectorCapabilityLane {
  if (lane === "documents") return "files";
  return lane;
}

function laneProvider(value: unknown, lane: ConnectorExpectationLaneName): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const provider = normalizeConnectorProviderForLane(value, capabilityLane(lane));
  return provider === "unknown" || provider === "all" ? null : provider;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value
    .filter((item): item is string => typeof item === "string" && !!item.trim())
    .map((item) => item.trim())));
}

function candidateResources(
  candidate: Record<string, unknown>,
  lane: ConnectorExpectationLaneName,
): string[] {
  const explicit = [
    ...stringArray(candidate.resources_queried),
    ...stringArray(candidate.resource_ids),
    ...stringArray(candidate.resources),
  ];
  const singleKeys = lane === "calendar"
    ? ["calendar_id", "resource_id"]
    : lane === "email"
      ? ["mailbox_id", "folder_id", "resource_id"]
      : ["namespace_id", "container_id", "resource_id"];
  for (const key of singleKeys) {
    const value = candidate[key];
    if (typeof value === "string" && value.trim()) explicit.push(value.trim());
  }
  return Array.from(new Set(explicit));
}

function candidatesForLane(
  preferences: Record<string, unknown>,
  lane: ConnectorExpectationLaneName,
): { candidates: Array<Record<string, unknown>>; declared: boolean; declined: boolean } {
  const candidates: Array<Record<string, unknown>> = [];
  let declared = false;
  let declined = false;
  const explicitContainer = record(preferences.connector_expectations);
  if (Object.prototype.hasOwnProperty.call(explicitContainer, lane)) {
    declared = true;
    const explicit = explicitContainer[lane];
    if (Array.isArray(explicit)) candidates.push(...explicit.map(record));
  }

  const sourceKeys = lane === "documents"
    ? ["document_sources", "sales_context_sources", "sales_context_source_ledger"]
    : lane === "transcripts"
      ? ["transcript_sources", "transcript_source_ledger"]
      : [`${lane}_sources`];
  for (const sourceKey of sourceKeys) {
    if (!Object.prototype.hasOwnProperty.call(preferences, sourceKey)) continue;
    declared = true;
    const saved = preferences[sourceKey];
    if (Array.isArray(saved)) candidates.push(...saved.map(record));
  }

  const statusKeys = lane === "documents"
    ? ["sales_context_provider_statuses"]
    : [`${lane === "transcripts" ? "transcript" : lane}_provider_statuses`];
  for (const statusKey of statusKeys) {
    const rawStatuses = preferences[statusKey];
    if (rawStatuses === undefined) continue;
    declared = true;
    const statuses = record(rawStatuses);
    for (const [key, value] of Object.entries(statuses)) {
      const status = record(value);
      if (key === "all" && status.status === "unavailable" && status.detail === "user_declined") {
        declined = true;
        continue;
      }
      candidates.push({
        ...status,
        provider: status.provider ?? key.split(":", 1)[0],
      });
    }
  }

  if (lane === "documents" && Array.isArray(preferences.sales_context_providers)) {
    declared = true;
    candidates.push(...preferences.sales_context_providers.map((provider) => ({ provider })));
  }
  if (lane === "transcripts" && Array.isArray(preferences.transcript_sources_checked)) {
    declared = true;
    candidates.push(...preferences.transcript_sources_checked.map((provider) => ({ provider })));
  }

  return { candidates, declared, declined };
}

function sourcesForLane(
  preferences: Record<string, unknown>,
  lane: ConnectorExpectationLaneName,
): { sources: ConnectorExpectedSource[]; inventory: ConnectorInventoryState } {
  const { candidates, declared, declined } = candidatesForLane(preferences, lane);
  const unique = new Map<string, ConnectorExpectedSource>();
  for (const candidate of candidates) {
    const provider = laneProvider(candidate.provider, lane);
    if (!provider) continue;
    const accountId = typeof candidate.account_id === "string" && candidate.account_id.trim()
      ? candidate.account_id.trim()
      : undefined;
    const resources = candidateResources(candidate, lane);
    const key = `${provider}\u0000${accountId ?? ""}`;
    const existing = unique.get(key);
    const mergedResources = Array.from(new Set([
      ...(existing?.resources_queried ?? []),
      ...resources,
    ]));
    unique.set(key, {
      provider,
      ...(accountId ? { account_id: accountId } : {}),
      ...(mergedResources.length > 0 ? { resources_queried: mergedResources } : {}),
    });
  }

  if (declared) {
    return {
      sources: [...unique.values()],
      inventory: {
        complete: true,
        status: declined && unique.size === 0 ? "declined" : "complete",
      },
    };
  }

  // Older profiles predate expected-source ledgers and used Google-specific
  // setup flows. Preserve that likely source as a visible expectation, but do
  // not let the inference authorize an empty result until setup/task refreshes
  // the authoritative inventory.
  const legacyCompleteKey = lane === "documents"
    ? "sales_context_docs_complete"
    : lane === "transcripts"
      ? "transcript_setup_complete"
      : lane === "calendar"
        ? "calendar_setup_complete"
        : "email_mining_complete";
  if (preferences[legacyCompleteKey] === true) {
    const legacyProvider = lane === "calendar"
      ? "google_calendar"
      : lane === "email"
        ? "gmail"
        : "google_drive";
    return {
      sources: [{ provider: legacyProvider }],
      inventory: { complete: false, status: "legacy_unverified" },
    };
  }

  return {
    sources: [],
    inventory: { complete: false, status: "unverified" },
  };
}

export function getConnectorExpectations(scheduledTaskPreferences: unknown): ConnectorExpectations {
  const preferences = record(scheduledTaskPreferences);
  const calendar = sourcesForLane(preferences, "calendar");
  const email = sourcesForLane(preferences, "email");
  const transcripts = sourcesForLane(preferences, "transcripts");
  const documents = sourcesForLane(preferences, "documents");
  return {
    calendar: calendar.sources,
    email: email.sources,
    transcripts: transcripts.sources,
    documents: documents.sources,
    inventory: {
      calendar: calendar.inventory,
      email: email.inventory,
      transcripts: transcripts.inventory,
      documents: documents.inventory,
    },
  };
}
