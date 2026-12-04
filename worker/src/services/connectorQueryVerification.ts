import {
  normalizeConnectorProvider,
  normalizeConnectorProviderForLane,
  type ConnectorCapabilityLane,
} from "./connectorIdentity";

export type ConnectorQueryStatus = "complete" | "partial" | "unavailable" | "failed";
export type ResolvedConnectorQueryStatus = ConnectorQueryStatus | "unverified";

export interface ConnectorQuerySource {
  provider: string;
  account_id?: string;
  query_status: ConnectorQueryStatus;
  query_range_start?: string;
  query_range_end?: string;
  resources_queried?: string[];
  /** True only after every configured resource was enumerated or full account scope was proven. */
  resource_enumeration_complete?: boolean;
  /** True only after every supported result page/range shard was exhausted. */
  pagination_complete?: boolean;
  /** True only after every retained item that required hydration was fully read. */
  full_reads_complete?: boolean;
  /** Raw items returned by the fully paginated connector query. */
  items_found?: number;
  /** Normalized, filtered items attributed to this source and supplied to the tool. */
  /**
   * Items this source contributed that the caller's payload will RETAIN, not the
   * raw number handed in. generate_morning_brief drops cancelled, deleted,
   * declined, and all-day events server-side (isActiveExternalCalendarEvent), and
   * the attribution check below compares against that post-filter count. Counting
   * dropped items here is what produces source_item_attribution_mismatch.
   */
  items_supplied?: number;
  error_code?: string;
}

export interface ConnectorQueryExpectedRange {
  /**
   * When timezone is present, start and end are local wall-clock values such
   * as 2026-08-20T00:00:00. Otherwise they are RFC 3339 instants.
   */
  start: string;
  end: string;
  timezone?: string;
}

export interface ConnectorExpectedSource {
  provider: string;
  account_id?: string;
  resources_queried?: string[];
}

export interface ConnectorObservedSourceCount {
  provider: string;
  account_id?: string;
  items: number;
}

export interface ConnectorQueryVerificationOptions {
  expectedRange?: ConnectorQueryExpectedRange;
  /** Number of normalized connector items actually supplied to the tool. */
  observedSourceItemCount?: number;
  /** Normalized payload attribution by provider/account after filtering and dedupe. */
  observedItemsBySource?: ConnectorObservedSourceCount[];
  /** Authoritative providers/accounts saved during setup or task configuration. */
  expectedSources?: ConnectorExpectedSource[];
  /** False when the backend cannot prove it knows every configured source. */
  expectedSourceInventoryComplete?: boolean;
  /** Capability lane used to canonicalize suite-level provider aliases. */
  providerLane?: ConnectorCapabilityLane;
  /** Caller-side validation failures that must prevent a complete verdict. */
  preValidationErrors?: string[];
}

export interface ConnectorQueryVerification {
  query_status: ResolvedConnectorQueryStatus;
  is_complete: boolean;
  empty_result_verified: boolean;
  items_found: number;
  expected_sources: number;
  complete_sources: number;
  reported_source_items: number;
  validation_errors: string[];
  sources: ConnectorQuerySource[];
}

const RFC3339_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

function combineStatuses(statuses: ConnectorQueryStatus[]): ConnectorQueryStatus {
  if (statuses.every((status) => status === "complete")) return "complete";
  if (statuses.some((status) => status === "complete" || status === "partial")) return "partial";
  if (statuses.every((status) => status === "unavailable")) return "unavailable";
  if (statuses.every((status) => status === "failed")) return "failed";
  return "failed";
}

function conservativeStatus(
  sourceStatus: ConnectorQueryStatus,
  legacyStatus?: ConnectorQueryStatus,
): ConnectorQueryStatus {
  if (!legacyStatus || legacyStatus === sourceStatus) return sourceStatus;
  if (sourceStatus === "complete") return legacyStatus;
  if (legacyStatus === "complete") return sourceStatus;
  if (sourceStatus === "partial" || legacyStatus === "partial") return "partial";
  if (sourceStatus === "failed" || legacyStatus === "failed") return "failed";
  return "unavailable";
}

function localDateTime(value: Date, timezone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US-u-hc-h23", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(value);
    const values = new Map(parts.map((part) => [part.type, part.value]));
    const year = values.get("year");
    const month = values.get("month");
    const day = values.get("day");
    const hour = values.get("hour");
    const minute = values.get("minute");
    const second = values.get("second");
    if (!year || !month || !day || !hour || !minute || !second) return null;
    return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
  } catch {
    return null;
  }
}

function rangeCoversExpected(
  source: ConnectorQuerySource,
  expectedRange: ConnectorQueryExpectedRange,
): boolean {
  if (!source.query_range_start || !source.query_range_end) return false;
  if (!RFC3339_WITH_ZONE.test(source.query_range_start) || !RFC3339_WITH_ZONE.test(source.query_range_end)) {
    return false;
  }

  const actualStart = new Date(source.query_range_start);
  const actualEnd = new Date(source.query_range_end);
  if (!Number.isFinite(actualStart.getTime()) || !Number.isFinite(actualEnd.getTime()) || actualEnd <= actualStart) {
    return false;
  }

  if (expectedRange.timezone) {
    if (!LOCAL_DATE_TIME.test(expectedRange.start) || !LOCAL_DATE_TIME.test(expectedRange.end)) return false;
    const actualLocalStart = localDateTime(actualStart, expectedRange.timezone);
    const actualLocalEnd = localDateTime(actualEnd, expectedRange.timezone);
    return actualLocalStart !== null && actualLocalEnd !== null &&
      actualLocalStart <= expectedRange.start && actualLocalEnd >= expectedRange.end;
  }

  if (!RFC3339_WITH_ZONE.test(expectedRange.start) || !RFC3339_WITH_ZONE.test(expectedRange.end)) return false;
  const expectedStart = new Date(expectedRange.start);
  const expectedEnd = new Date(expectedRange.end);
  return Number.isFinite(expectedStart.getTime()) && Number.isFinite(expectedEnd.getTime()) &&
    actualStart <= expectedStart && actualEnd >= expectedEnd;
}

function hasValidQueryRange(source: ConnectorQuerySource): boolean {
  if (!source.query_range_start || !source.query_range_end) return false;
  if (!RFC3339_WITH_ZONE.test(source.query_range_start) || !RFC3339_WITH_ZONE.test(source.query_range_end)) {
    return false;
  }
  const start = new Date(source.query_range_start);
  const end = new Date(source.query_range_end);
  return Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && end > start;
}

function sourceLabel(source: Pick<ConnectorQuerySource, "provider" | "account_id">): string {
  return `${source.provider}${source.account_id ? `/${source.account_id}` : ""}`;
}

function validateCompleteSource(
  source: ConnectorQuerySource,
  expectedRange?: ConnectorQueryExpectedRange,
  expectedSource?: ConnectorExpectedSource,
): { source: ConnectorQuerySource; errors: string[] } {
  if (source.query_status !== "complete") return { source, errors: [] };

  const errors: string[] = [];
  if (source.provider === "unknown" || source.provider === "all" ||
      source.provider === "google_workspace") {
    errors.push("missing_or_aggregate_provider");
  }
  if (source.error_code) errors.push("complete_source_has_error");
  if (!Array.isArray(source.resources_queried) || source.resources_queried.length === 0) {
    errors.push("missing_resources_queried");
  }
  if (source.resource_enumeration_complete !== true) errors.push("resource_enumeration_incomplete");
  if (source.pagination_complete !== true) errors.push("pagination_incomplete");
  if (source.full_reads_complete !== true) errors.push("full_reads_incomplete");
  if (!Number.isInteger(source.items_found) || (source.items_found ?? -1) < 0) {
    errors.push("missing_items_found");
  }
  if (!Number.isInteger(source.items_supplied) || (source.items_supplied ?? -1) < 0) {
    errors.push("missing_items_supplied");
  }
  if (Number.isInteger(source.items_found) && Number.isInteger(source.items_supplied) &&
      (source.items_supplied ?? 0) > (source.items_found ?? 0)) {
    errors.push("items_supplied_exceeds_items_found");
  }
  if (!hasValidQueryRange(source)) errors.push("missing_or_invalid_query_range");
  if (expectedRange && !rangeCoversExpected(source, expectedRange)) {
    errors.push("query_range_mismatch");
  }
  const expectedResources = expectedSource?.resources_queried ?? [];
  if (expectedResources.length > 0) {
    const queried = new Set(source.resources_queried ?? []);
    if (expectedResources.some((resource) => !queried.has(resource))) {
      errors.push("expected_resource_coverage_mismatch");
    }
  }

  if (errors.length === 0) return { source, errors };
  return {
    source: {
      ...source,
      query_status: "partial",
      error_code: source.error_code ?? errors[0],
    },
    errors,
  };
}

export function getConnectorQueryVerification(
  itemCount: number,
  sources?: ConnectorQuerySource[],
  legacyStatus?: ConnectorQueryStatus,
  options: ConnectorQueryVerificationOptions = {},
): ConnectorQueryVerification {
  const validationErrors: string[] = [...(options.preValidationErrors ?? [])];
  const normalizeProvider = (provider: string) => options.providerLane
    ? normalizeConnectorProviderForLane(provider, options.providerLane)
    : normalizeConnectorProvider(provider);
  const expectedSources = new Map<string, ConnectorExpectedSource>();
  for (const expected of options.expectedSources ?? []) {
    const provider = normalizeProvider(expected.provider);
    if (provider === "unknown" || provider === "all") continue;
    const key = `${provider}\u0000${expected.account_id ?? ""}`;
    const previous = expectedSources.get(key);
    const resources = Array.from(new Set([
      ...(previous?.resources_queried ?? []),
      ...(expected.resources_queried ?? []),
    ].map((resource) => resource.trim()).filter(Boolean)));
    expectedSources.set(key, {
      provider,
      ...(expected.account_id ? { account_id: expected.account_id } : {}),
      ...(resources.length > 0 ? { resources_queried: resources } : {}),
    });
  }

  const expectedForSource = (source: Pick<ConnectorQuerySource, "provider" | "account_id">) =>
    expectedSources.get(`${source.provider}\u0000${source.account_id ?? ""}`) ??
    expectedSources.get(`${source.provider}\u0000`);

  const normalizedSources = (sources ?? []).map((rawSource) => {
    const normalized = {
      ...rawSource,
      provider: normalizeProvider(rawSource.provider),
      ...(rawSource.resources_queried
        ? { resources_queried: Array.from(new Set(rawSource.resources_queried.map((resource) => resource.trim()).filter(Boolean))) }
        : {}),
    };
    const validation = validateCompleteSource(
      normalized,
      options.expectedRange,
      expectedForSource(normalized),
    );
    validationErrors.push(...validation.errors.map((error) => `${sourceLabel(normalized)}:${error}`));
    return validation.source;
  });

  for (const expected of expectedSources.values()) {
    const present = normalizedSources.some((source) =>
      source.provider === expected.provider &&
      (!expected.account_id || source.account_id === expected.account_id));
    if (present) continue;
    normalizedSources.push({
      ...expected,
      query_status: "unavailable",
      error_code: "missing_expected_source",
    });
    validationErrors.push(`${sourceLabel(expected)}:missing_expected_source`);
  }

  const seenSources = new Set<string>();
  for (const source of normalizedSources) {
    const key = `${source.provider}\u0000${source.account_id ?? ""}`;
    if (seenSources.has(key)) validationErrors.push(`${sourceLabel(source)}:duplicate_source`);
    seenSources.add(key);
  }

  const reportedSourceItems = normalizedSources.reduce(
    (total, source) => total + (source.items_supplied ?? 0),
    0,
  );
  const observedSourceItemCount = options.observedSourceItemCount ?? itemCount;

  if (options.expectedSourceInventoryComplete === false) {
    validationErrors.push("expected_source_inventory_unverified");
  }

  if (options.observedItemsBySource) {
    const attributed = new Map<number, number>();
    for (const rawObserved of options.observedItemsBySource) {
      const observed = {
        ...rawObserved,
        provider: normalizeProvider(rawObserved.provider),
      };
      if (!Number.isInteger(observed.items) || observed.items < 0) {
        validationErrors.push(`${sourceLabel(observed)}:invalid_observed_item_count`);
        continue;
      }
      const exactIndexes = normalizedSources
        .map((source, index) => ({ source, index }))
        .filter(({ source }) => source.provider === observed.provider &&
          source.account_id === observed.account_id)
        .map(({ index }) => index);
      const providerIndexes = normalizedSources
        .map((source, index) => ({ source, index }))
        .filter(({ source }) => source.provider === observed.provider)
        .map(({ index }) => index);
      const candidates = exactIndexes.length > 0 ? exactIndexes : providerIndexes;
      if (candidates.length !== 1) {
        validationErrors.push(`${sourceLabel(observed)}:unattributed_or_ambiguous_payload_items`);
        continue;
      }
      const index = candidates[0];
      attributed.set(index, (attributed.get(index) ?? 0) + observed.items);
    }

    normalizedSources.forEach((source, index) => {
      if (!Number.isInteger(source.items_supplied)) return;
      const observed = attributed.get(index) ?? 0;
      if (source.items_supplied !== observed) {
        validationErrors.push(
          `${sourceLabel(source)}:source_item_attribution_mismatch:reported=${source.items_supplied}:observed=${observed}`,
        );
      }
    });
  }

  const allSourcesOtherwiseComplete = normalizedSources.length > 0 &&
    normalizedSources.every((source) => source.query_status === "complete");
  if (allSourcesOtherwiseComplete && reportedSourceItems !== observedSourceItemCount) {
    validationErrors.push(
      `source_item_count_mismatch:reported=${reportedSourceItems}:observed=${observedSourceItemCount}`,
    );
  }

  const sourceStatus = normalizedSources.length > 0
    ? combineStatuses(normalizedSources.map((source) => source.query_status))
    : undefined;
  let queryStatus: ResolvedConnectorQueryStatus;
  if (sourceStatus) {
    queryStatus = conservativeStatus(sourceStatus, legacyStatus);
  } else if (legacyStatus === "complete") {
    // A legacy aggregate alone cannot prove which providers/accounts or range
    // were queried, so it must never authorize an empty-result claim.
    queryStatus = "unverified";
    validationErrors.push("missing_source_ledger");
  } else {
    queryStatus = legacyStatus ?? "unverified";
  }

  if (queryStatus === "complete" && validationErrors.length > 0) queryStatus = "partial";
  const isComplete = queryStatus === "complete" && normalizedSources.length > 0;

  return {
    query_status: queryStatus,
    is_complete: isComplete,
    empty_result_verified: isComplete && itemCount === 0,
    items_found: itemCount,
    expected_sources: normalizedSources.length,
    complete_sources: normalizedSources.filter((source) => source.query_status === "complete").length,
    reported_source_items: reportedSourceItems,
    validation_errors: validationErrors,
    sources: normalizedSources,
  };
}
