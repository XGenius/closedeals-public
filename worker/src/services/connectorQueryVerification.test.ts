import { describe, expect, it } from "vitest";
import { getConnectorQueryVerification, type ConnectorQuerySource } from "./connectorQueryVerification";

const completeSource = (
  provider: string,
  itemsFound = 0,
  overrides: Partial<ConnectorQuerySource> = {},
): ConnectorQuerySource => ({
  provider,
  query_status: "complete",
  query_range_start: "2026-08-20T00:00:00-07:00",
  query_range_end: "2026-08-21T00:00:00-07:00",
  resources_queried: ["primary"],
  resource_enumeration_complete: true,
  pagination_complete: true,
  full_reads_complete: true,
  items_found: itemsFound,
  items_supplied: itemsFound,
  ...overrides,
});

const localDay = {
  expectedRange: {
    start: "2026-08-20T00:00:00",
    end: "2026-08-21T00:00:00",
    timezone: "America/Los_Angeles",
  },
};

describe("connector query verification", () => {
  it("is complete only when every expected provider completed with evidence", () => {
    const verification = getConnectorQueryVerification(0, [
      completeSource("google_calendar"),
      completeSource("m365"),
    ], "complete", { ...localDay, observedSourceItemCount: 0 });

    expect(verification).toMatchObject({
      query_status: "complete",
      is_complete: true,
      empty_result_verified: true,
      expected_sources: 2,
      complete_sources: 2,
      reported_source_items: 0,
      validation_errors: [],
    });
    expect(verification.sources[1].provider).toBe("microsoft_365");
  });

  it("downgrades mixed provider results to partial", () => {
    expect(getConnectorQueryVerification(2, [
      completeSource("gmail", 2),
      { provider: "m365", query_status: "failed", error_code: "connector_failed" },
    ], undefined, { observedSourceItemCount: 2 })).toMatchObject({
      query_status: "partial",
      is_complete: false,
      empty_result_verified: false,
      items_found: 2,
    });
  });

  it("does not let a legacy complete flag upgrade failed provider evidence", () => {
    expect(getConnectorQueryVerification(0, [
      { provider: "m365", query_status: "failed" },
    ], "complete").query_status).toBe("failed");
  });

  it("never authorizes an empty result from a legacy complete flag alone", () => {
    expect(getConnectorQueryVerification(0, undefined, "complete")).toMatchObject({
      query_status: "unverified",
      is_complete: false,
      empty_result_verified: false,
      validation_errors: ["missing_source_ledger"],
    });
  });

  it("downgrades a complete source that did not cover the requested local day", () => {
    const verification = getConnectorQueryVerification(0, [
      completeSource("m365", 0, {
        query_range_start: "2026-08-20T09:00:00-07:00",
      }),
    ], "complete", { ...localDay, observedSourceItemCount: 0 });

    expect(verification).toMatchObject({
      query_status: "partial",
      is_complete: false,
      empty_result_verified: false,
      complete_sources: 0,
    });
    expect(verification.validation_errors).toContain("microsoft_365:query_range_mismatch");
  });

  it("rejects complete evidence whose reported item count disagrees with the payload", () => {
    const verification = getConnectorQueryVerification(0, [
      completeSource("m365", 1),
    ], "complete", { ...localDay, observedSourceItemCount: 0 });

    expect(verification.query_status).toBe("partial");
    expect(verification.empty_result_verified).toBe(false);
    expect(verification.validation_errors).toContain(
      "source_item_count_mismatch:reported=1:observed=0",
    );
  });

  it("requires complete sources to identify queried resources and item counts", () => {
    const verification = getConnectorQueryVerification(0, [{
      provider: "m365",
      query_status: "complete",
      query_range_start: "2026-08-20T00:00:00-07:00",
      query_range_end: "2026-08-21T00:00:00-07:00",
    }], "complete", { ...localDay, observedSourceItemCount: 0 });

    expect(verification.query_status).toBe("partial");
    expect(verification.validation_errors).toEqual(expect.arrayContaining([
      "microsoft_365:missing_resources_queried",
      "microsoft_365:resource_enumeration_incomplete",
      "microsoft_365:pagination_incomplete",
      "microsoft_365:full_reads_incomplete",
      "microsoft_365:missing_items_found",
      "microsoft_365:missing_items_supplied",
    ]));
  });

  it("rejects aggregate all-provider rows", () => {
    const verification = getConnectorQueryVerification(0, [
      completeSource("all"),
    ], "complete", { ...localDay, observedSourceItemCount: 0, providerLane: "calendar" });

    expect(verification.query_status).toBe("partial");
    expect(verification.validation_errors).toContain("all:missing_or_aggregate_provider");
  });

  it("downgrades incomplete resource enumeration, pagination, or full reads", () => {
    const verification = getConnectorQueryVerification(0, [
      completeSource("m365", 0, {
        resource_enumeration_complete: false,
        pagination_complete: false,
        full_reads_complete: false,
      }),
    ], "complete", { ...localDay, observedSourceItemCount: 0 });

    expect(verification.query_status).toBe("partial");
    expect(verification.validation_errors).toEqual(expect.arrayContaining([
      "microsoft_365:resource_enumeration_incomplete",
      "microsoft_365:pagination_incomplete",
      "microsoft_365:full_reads_incomplete",
    ]));
  });

  it("rejects an impossible supplied count greater than the connector result", () => {
    const verification = getConnectorQueryVerification(2, [
      completeSource("gmail", 1, { items_supplied: 2 }),
    ], "complete", { observedSourceItemCount: 2, providerLane: "email" });

    expect(verification.query_status).toBe("partial");
    expect(verification.validation_errors).toContain("gmail:items_supplied_exceeds_items_found");
  });

  it("requires every saved resource and per-source payload attribution", () => {
    const verification = getConnectorQueryVerification(1, [
      completeSource("outlook_calendar", 2, {
        account_id: "acct-1",
        resources_queried: ["primary"],
        items_supplied: 1,
      }),
    ], "complete", {
      ...localDay,
      observedSourceItemCount: 1,
      observedItemsBySource: [{ provider: "m365", account_id: "acct-1", items: 0 }],
      expectedSources: [{
        provider: "microsoft_365",
        account_id: "acct-1",
        resources_queried: ["primary", "shared-calendar"],
      }],
      providerLane: "calendar",
    });

    expect(verification.query_status).toBe("partial");
    expect(verification.validation_errors).toEqual(expect.arrayContaining([
      "microsoft_365/acct-1:expected_resource_coverage_mismatch",
      "microsoft_365/acct-1:source_item_attribution_mismatch:reported=1:observed=0",
    ]));
  });

  it("fails closed when expected-source inventory is not authoritative", () => {
    const verification = getConnectorQueryVerification(0, [
      completeSource("google_calendar"),
    ], "complete", {
      ...localDay,
      observedSourceItemCount: 0,
      expectedSourceInventoryComplete: false,
      providerLane: "calendar",
    });

    expect(verification).toMatchObject({
      query_status: "partial",
      empty_result_verified: false,
    });
    expect(verification.validation_errors).toContain("expected_source_inventory_unverified");
  });

  it("adds an unavailable row when a saved expected source is omitted", () => {
    const verification = getConnectorQueryVerification(0, [
      completeSource("google_calendar"),
    ], "complete", {
      ...localDay,
      observedSourceItemCount: 0,
      expectedSources: [
        { provider: "google_calendar" },
        { provider: "outlook_calendar", account_id: "tenant-1" },
      ],
    });

    expect(verification).toMatchObject({
      query_status: "partial",
      is_complete: false,
      empty_result_verified: false,
      expected_sources: 2,
      complete_sources: 1,
    });
    expect(verification.sources).toContainEqual({
      provider: "microsoft_365",
      account_id: "tenant-1",
      query_status: "unavailable",
      error_code: "missing_expected_source",
    });
  });
});
