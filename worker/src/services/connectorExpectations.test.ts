import { describe, expect, it } from "vitest";
import { getConnectorExpectations } from "./connectorExpectations";

describe("connector expectations", () => {
  it("derives provider/account expectations from saved onboarding coverage", () => {
    expect(getConnectorExpectations({
      calendar_provider_statuses: {
        "google_calendar:acct-g": { provider: "google_workspace", account_id: "acct-g" },
        "microsoft_365:acct-m": { provider: "outlook_calendar", account_id: "acct-m" },
      },
      email_sources: [
        { provider: "google_workspace", account_id: "acct-g" },
        { provider: "outlook_email", account_id: "acct-m" },
      ],
      transcript_sources: [
        { provider: "microsoft_365", account_id: "acct-m", namespace_id: "drive-1", container_id: "folder-1" },
      ],
      sales_context_source_ledger: [
        { provider: "google_workspace", account_id: "acct-g", resources_queried: ["drive-2"] },
      ],
    })).toEqual({
      calendar: [
        { provider: "google_calendar", account_id: "acct-g" },
        { provider: "microsoft_365", account_id: "acct-m" },
      ],
      email: [
        { provider: "gmail", account_id: "acct-g" },
        { provider: "microsoft_365", account_id: "acct-m" },
      ],
      transcripts: [
        { provider: "microsoft_365", account_id: "acct-m", resources_queried: ["drive-1", "folder-1"] },
      ],
      documents: [
        { provider: "google_drive", account_id: "acct-g", resources_queried: ["drive-2"] },
      ],
      inventory: {
        calendar: { complete: true, status: "complete" },
        email: { complete: true, status: "complete" },
        transcripts: { complete: true, status: "complete" },
        documents: { complete: true, status: "complete" },
      },
    });
  });

  it("reads the explicit connector_expectations container written by set_connector_inventory", () => {
    const result = getConnectorExpectations({
      connector_expectations: {
        calendar: [
          { provider: "microsoft_365", account_id: "acct-m", resources_queried: ["cal-1"] },
        ],
        documents: [{ provider: "google_drive", account_id: "acct-g" }],
      },
    });

    expect(result.calendar).toEqual([
      { provider: "microsoft_365", account_id: "acct-m", resources_queried: ["cal-1"] },
    ]);
    expect(result.documents).toEqual([{ provider: "google_drive", account_id: "acct-g" }]);
    expect(result.inventory.calendar).toEqual({ complete: true, status: "complete" });
    expect(result.inventory.documents).toEqual({ complete: true, status: "complete" });
    expect(result.inventory.email).toEqual({ complete: false, status: "unverified" });
  });

  it("ignores the all-provider user-declined sentinel", () => {
    const result = getConnectorExpectations({
      email_provider_statuses: { all: { status: "unavailable", detail: "user_declined" } },
    });
    expect(result.email).toEqual([]);
    expect(result.inventory.email).toEqual({ complete: true, status: "declined" });
  });

  it("infers legacy Google lanes but leaves their inventory unverified", () => {
    const result = getConnectorExpectations({
      calendar_setup_complete: true,
      email_mining_complete: true,
      transcript_setup_complete: true,
      sales_context_docs_complete: true,
    });
    expect(result.calendar).toEqual([{ provider: "google_calendar" }]);
    expect(result.email).toEqual([{ provider: "gmail" }]);
    expect(result.transcripts).toEqual([{ provider: "google_drive" }]);
    expect(result.documents).toEqual([{ provider: "google_drive" }]);
    expect(result.inventory.calendar).toEqual({ complete: false, status: "legacy_unverified" });
  });
});
