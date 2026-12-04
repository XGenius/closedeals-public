import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  calendarDisplayFingerprint,
  dateInTimezone,
  authoritativeCalendarSnapshotSources,
  getCalendarVerification,
  getEmailVerification,
  getMeetingSummaryPart,
  isActiveExternalCalendarEvent,
} from "./briefGenerator";
import { getConnectorQueryVerification } from "./connectorQueryVerification";

const completeCalendarSource = (itemsFound: number) => ({
  provider: "microsoft_365",
  query_status: "complete" as const,
  query_range_start: "2026-08-20T00:00:00-07:00",
  query_range_end: "2026-08-21T00:00:00-07:00",
  resources_queried: ["primary"],
  resource_enumeration_complete: true,
  pagination_complete: true,
  full_reads_complete: true,
  items_found: itemsFound,
  items_supplied: itemsFound,
});

describe("Morning Brief calendar verification", () => {
  it("maps UTC connector timestamps into the user's local calendar day", () => {
    expect(dateInTimezone("2026-08-21T03:00:00Z", "America/Los_Angeles")).toBe("2026-08-20");
  });

  it("normalizes equivalent connector timestamp offsets for display deduplication", () => {
    expect(
      calendarDisplayFingerprint({
        title: " Customer Review ",
        start: "2026-08-20T09:00:00-07:00",
        end: "2026-08-20T10:00:00-07:00",
      }),
    ).toBe(
      calendarDisplayFingerprint({
        title: "customer review",
        start: "2026-08-20T16:00:00.000Z",
        end: "2026-08-20T17:00:00.000Z",
      }),
    );
  });

  it("reports zero meetings only after a complete full-window query", () => {
    const verification = getCalendarVerification(0, "complete", [
      completeCalendarSource(0),
    ], { observedSourceItemCount: 0 });

    expect(verification).toEqual({
      query_status: "complete",
      is_complete: true,
      empty_day_verified: true,
      meetings_found: 0,
      expected_sources: 1,
      complete_sources: 1,
      reported_source_items: 0,
      validation_errors: [],
      sources: [completeCalendarSource(0)],
    });
    expect(getMeetingSummaryPart(verification)).toBe("0 meetings today");
  });

  it("treats an omitted query status as unverified", () => {
    const verification = getCalendarVerification(0);

    expect(verification).toEqual({
      query_status: "unverified",
      is_complete: false,
      empty_day_verified: false,
      meetings_found: 0,
      expected_sources: 0,
      complete_sources: 0,
      reported_source_items: 0,
      validation_errors: [],
      sources: [],
    });
    expect(getMeetingSummaryPart(verification)).toBe("Calendar not verified");
  });

  it.each(["partial", "unavailable", "failed"] as const)(
    "does not convert %s calendar access into a verified empty day",
    (status) => {
      const verification = getCalendarVerification(0, status);

      expect(verification.empty_day_verified).toBe(false);
      expect(getMeetingSummaryPart(verification)).toBe("Calendar not verified");
    },
  );

  it("labels meetings from incomplete sources as known rather than exhaustive", () => {
    const verification = getCalendarVerification(2, "partial");

    expect(verification.empty_day_verified).toBe(false);
    expect(getMeetingSummaryPart(verification)).toBe("2 known meetings today");
  });

  it("keeps a complete non-empty calendar authoritative", () => {
    const verification = getCalendarVerification(1, "complete", [
      completeCalendarSource(1),
    ], { observedSourceItemCount: 1 });

    expect(verification.empty_day_verified).toBe(false);
    expect(getMeetingSummaryPart(verification)).toBe("1 meeting today");
  });

  it("requires all expected calendar providers to complete", () => {
    const verification = getCalendarVerification(0, "complete", [
      { ...completeCalendarSource(0), provider: "google_calendar" },
      { provider: "m365", query_status: "failed" },
    ], { observedSourceItemCount: 0 });

    expect(verification).toMatchObject({
      query_status: "partial",
      is_complete: false,
      empty_day_verified: false,
      expected_sources: 2,
      complete_sources: 1,
    });
  });

  it("applies the same fail-closed rule to email results", () => {
    const verification = getEmailVerification(0, undefined, [
      {
        provider: "gmail",
        query_status: "complete",
        query_range_start: "2026-08-19T12:00:00Z",
        query_range_end: "2026-08-20T12:00:00Z",
        resources_queried: ["mailbox"],
        resource_enumeration_complete: true,
        pagination_complete: true,
        full_reads_complete: true,
        items_found: 0,
        items_supplied: 0,
      },
      { provider: "m365", query_status: "unavailable" },
    ], { observedSourceItemCount: 0 });

    expect(verification).toMatchObject({
      query_status: "partial",
      is_complete: false,
      empty_result_verified: false,
      emails_found: 0,
    });
  });

  it("does not let a legacy complete flag alone prove an empty day", () => {
    const verification = getCalendarVerification(0, "complete");

    expect(verification).toMatchObject({
      query_status: "unverified",
      is_complete: false,
      empty_day_verified: false,
    });
    expect(getMeetingSummaryPart(verification)).toBe("Calendar not verified");
  });

  it("excludes inactive and all-day connector events from timed meeting claims", () => {
    expect(isActiveExternalCalendarEvent({ calendar_status: "confirmed" })).toBe(true);
    expect(isActiveExternalCalendarEvent({ calendar_status: "cancelled" })).toBe(false);
    expect(isActiveExternalCalendarEvent({ is_cancelled: true })).toBe(false);
    expect(isActiveExternalCalendarEvent({ user_response_status: "DECLINED" })).toBe(false);
    expect(isActiveExternalCalendarEvent({ is_all_day: true })).toBe(false);
  });

  it("does not authorize cache replacement after a global item-count mismatch", () => {
    const source = { ...completeCalendarSource(1), account_id: "mailbox-A" };
    const verification = getConnectorQueryVerification(0, [source], "complete", {
      observedSourceItemCount: 0,
      observedItemsBySource: [],
      expectedSourceInventoryComplete: true,
      providerLane: "calendar",
    });

    expect(verification.sources[0].query_status).toBe("complete");
    expect(verification.validation_errors).toContain(
      "source_item_count_mismatch:reported=1:observed=0",
    );
    expect(authoritativeCalendarSnapshotSources(verification, [], true)).toEqual([]);
  });

  it("requires exact account attribution before a live source can replace cached rows", () => {
    const source = { ...completeCalendarSource(1), account_id: "mailbox-A" };
    const accountlessObservation = [{ provider: "microsoft_365", items: 1 }];
    const verification = getConnectorQueryVerification(1, [source], "complete", {
      observedSourceItemCount: 1,
      observedItemsBySource: accountlessObservation,
      expectedSourceInventoryComplete: true,
      providerLane: "calendar",
    });

    // The aggregate verifier can attribute a provider-only payload when only
    // one ledger exists, but cache replacement must require exact account
    // attribution so one mailbox cannot erase another mailbox's cached rows.
    expect(verification.query_status).toBe("complete");
    expect(authoritativeCalendarSnapshotSources(
      verification,
      accountlessObservation,
      true,
    )).toEqual([]);
    expect(authoritativeCalendarSnapshotSources(
      verification,
      [{ provider: "microsoft_365", account_id: "mailbox-A", items: 1 }],
      true,
    )).toEqual([source]);
  });

  it("keeps an exact complete source authoritative when a different source fails", () => {
    const m365 = { ...completeCalendarSource(0), account_id: "mailbox-A" };
    const verification = getConnectorQueryVerification(0, [
      m365,
      { provider: "google_calendar", account_id: "google-A", query_status: "failed" },
    ], "partial", {
      observedSourceItemCount: 0,
      observedItemsBySource: [],
      expectedSourceInventoryComplete: true,
      providerLane: "calendar",
    });

    expect(verification.query_status).toBe("partial");
    expect(authoritativeCalendarSnapshotSources(verification, [], true)).toEqual([m365]);
    expect(authoritativeCalendarSnapshotSources(verification, [], false)).toEqual([]);
  });

  it("fails closed when the aggregate status contradicts an all-complete ledger", () => {
    const source = { ...completeCalendarSource(0), account_id: "mailbox-A" };
    const verification = getConnectorQueryVerification(0, [source], "partial", {
      observedSourceItemCount: 0,
      observedItemsBySource: [],
      expectedSourceInventoryComplete: true,
      providerLane: "calendar",
    });

    expect(verification.sources[0].query_status).toBe("complete");
    expect(verification.query_status).toBe("partial");
    expect(authoritativeCalendarSnapshotSources(verification, [], true)).toEqual([]);
  });
});

describe("Morning Brief connector instructions", () => {
  const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
  const skill = readFileSync(resolve(repositoryRoot, "plugin/skills/morning-brief.md"), "utf8");
  const scheduledConfig = JSON.parse(
    readFileSync(resolve(repositoryRoot, "plugin/scheduled/daily-morning-brief.json"), "utf8"),
  ) as {
    config: {
      calendar_query: string;
      calendar_query_status_required: boolean;
      calendar_empty_requires_complete_query: boolean;
    };
  };

  it("routes Outlook users through the Microsoft 365 calendar path", () => {
    expect(skill).toContain("**Microsoft 365 path:**");
    expect(skill).toContain("`outlook_calendar_search`");
    expect(skill).toContain("`read_resource`");
    expect(skill).toContain("Do not assume Gmail");
  });

  it("requires an explicit complete query before claiming an empty calendar", () => {
    expect(skill).toContain(
      "Never say there are no meetings today unless the aggregate is complete and the normalized timed-event list for today, including internal-only timed meetings, is empty",
    );
    expect(skill).toContain("items_supplied");
    expect(skill).toContain("day after tomorrow at 00:00");
    expect(skill).toContain("connector_expectations");
    expect(scheduledConfig.config).toMatchObject({
      calendar_query: "all_configured_providers",
      calendar_query_status_required: true,
      calendar_empty_requires_complete_query: true,
    });
  });
});
