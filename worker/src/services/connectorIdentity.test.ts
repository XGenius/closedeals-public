import { describe, expect, it } from "vitest";
import {
  buildConnectorSourceKey,
  isLegacyGoogleProvider,
  normalizeFileConnectorProvider,
  normalizeConnectorProvider,
  normalizeTranscriptConnectorProvider,
} from "./connectorIdentity";

describe("connector source identity", () => {
  it("canonicalizes Microsoft aliases without changing opaque IDs", () => {
    const key = buildConnectorSourceKey({
      provider: "Outlook",
      accountId: "Tenant/A",
      containerId: "Calendar|Primary",
      objectId: "AAMkAGI2CaseSensitive==",
    });

    expect(key).toBe(
      "v1|microsoft_365|Tenant%2FA|Calendar%7CPrimary|AAMkAGI2CaseSensitive%3D%3D",
    );
    expect(key).not.toContain("casesensitive");
  });

  it("keeps identical raw object IDs in separate provider namespaces", () => {
    const google = buildConnectorSourceKey({
      provider: "google_calendar",
      objectId: "same-id",
    });
    const microsoft = buildConnectorSourceKey({
      provider: "m365",
      objectId: "same-id",
    });

    expect(google).not.toBe(microsoft);
  });

  it("keeps a stable namespace key unchanged across folder moves", () => {
    const beforeMove = buildConnectorSourceKey({
      provider: "m365",
      accountId: "tenant-1",
      namespaceId: "library-1",
      containerId: "folder-a",
      objectId: "item-1",
    });
    const afterMove = buildConnectorSourceKey({
      provider: "m365",
      accountId: "tenant-1",
      namespaceId: "library-1",
      containerId: "folder-b",
      objectId: "item-1",
    });

    expect(beforeMove).toBe("v1|microsoft_365|tenant-1|library-1|item-1");
    expect(afterMove).toBe(beforeMove);
  });

  it("treats only Google and unknown legacy calendar aliases as legacy-safe", () => {
    expect(isLegacyGoogleProvider(undefined)).toBe(true);
    expect(isLegacyGoogleProvider("google_calendar")).toBe(true);
    expect(isLegacyGoogleProvider("m365")).toBe(false);
    expect(normalizeConnectorProvider("SharePoint")).toBe("microsoft_365");
  });

  it("canonicalizes unambiguous capability-lane aliases", () => {
    expect(normalizeConnectorProvider("outlook_email")).toBe("microsoft_365");
    expect(normalizeConnectorProvider("Outlook Calendar")).toBe("microsoft_365");
    expect(normalizeConnectorProvider("microsoft_365_files")).toBe("microsoft_365");
    expect(normalizeConnectorProvider("teams_chat")).toBe("microsoft_365");
    expect(normalizeConnectorProvider("google_workspace_email")).toBe("gmail");
    expect(normalizeConnectorProvider("google_workspace_calendar")).toBe("google_calendar");
    expect(normalizeConnectorProvider("google_workspace_files")).toBe("google_drive");
    expect(normalizeFileConnectorProvider("google_workspace")).toBe("google_drive");
    expect(normalizeTranscriptConnectorProvider("google_workspace")).toBe("google_drive");
  });
});
