import { describe, expect, it } from "vitest";
import {
  calendarImportEventSchema,
  resolveConnectorEmailRoute,
  routeConnectorEmailBatch,
} from "./import";

describe("connector email direction", () => {
  it("uses the mailbox attached to each message in a multi-account batch", () => {
    expect(
      resolveConnectorEmailRoute({
        from: "seller@contoso.com",
        to: "buyer@example.com",
        mailbox_email: "seller@contoso.com",
      }),
    ).toMatchObject({
      direction: "outbound",
      directionSource: "message_mailbox",
      externalEmail: "buyer@example.com",
      mailboxEmail: "seller@contoso.com",
    });

    expect(
      resolveConnectorEmailRoute({
        from: "prospect@example.net",
        to: "shared-sales@contoso.com",
        mailbox_email: "shared-sales@contoso.com",
      }),
    ).toMatchObject({
      direction: "inbound",
      directionSource: "message_mailbox",
      externalEmail: "prospect@example.net",
      mailboxEmail: "shared-sales@contoso.com",
    });
  });

  it("honors authoritative connector direction for mailbox aliases", () => {
    expect(
      resolveConnectorEmailRoute({
        from: "sales-alias@contoso.com",
        to: "buyer@example.com",
        mailbox_email: "shared-sales@contoso.com",
        direction: "outbound",
      }),
    ).toMatchObject({
      direction: "outbound",
      directionSource: "connector",
      externalEmail: "buyer@example.com",
    });

    expect(
      resolveConnectorEmailRoute({
        from: "sales-alias@contoso.com",
        to: "buyer@example.com",
        direction: "outbound",
      }),
    ).toMatchObject({
      direction: "outbound",
      directionSource: "connector",
      externalEmail: "buyer@example.com",
    });
  });

  it("keeps the legacy single-mailbox fallback and rejects ambiguous input", () => {
    expect(
      resolveConnectorEmailRoute(
        { from: "legacy@contoso.com", to: "buyer@example.com" },
        "legacy@contoso.com",
      ),
    ).toMatchObject({
      direction: "outbound",
      directionSource: "batch_user_email",
    });

    expect(() =>
      resolveConnectorEmailRoute({
        from: "unknown@example.com",
        to: "buyer@example.com",
      }),
    ).toThrow(/mailbox_email or connector-reported direction/);
  });

  it("rejects a batch-level mailbox fallback across provider accounts", () => {
    expect(() =>
      routeConnectorEmailBatch(
        [
          {
            from: "seller@contoso.com",
            to: "first@example.com",
            source_provider: "gmail",
            source_account_id: "google-account",
          },
          {
            from: "seller@contoso.com",
            to: "second@example.com",
            source_provider: "outlook_email",
            source_account_id: "m365-account",
          },
        ],
        "seller@contoso.com",
      ),
    ).toThrow(/multiple provider accounts/);

    expect(() =>
      routeConnectorEmailBatch(
        [
          {
            from: "seller@contoso.com",
            to: "first@example.com",
            source_provider: "gmail",
            source_account_id: "google-account",
            mailbox_email: "seller@contoso.com",
          },
          {
            from: "seller@contoso.com",
            to: "second@example.com",
            source_provider: "outlook_email",
            source_account_id: "m365-account",
            direction: "outbound",
          },
        ],
        "seller@contoso.com",
      ),
    ).not.toThrow();
  });
});

describe("calendar import timestamp normalization", () => {
  const baseEvent = {
    id: "opaque-event",
    title: "Discovery",
    start: "2026-08-20T09:00:00-07:00",
    end: "2026-08-20T09:30:00-07:00",
  };

  it("accepts RFC 3339 timestamps with offsets", () => {
    expect(calendarImportEventSchema.safeParse(baseEvent).success).toBe(true);
    expect(
      calendarImportEventSchema.safeParse({
        ...baseEvent,
        start: "2026-08-20T16:00:00Z",
        end: "2026-08-20T16:30:00Z",
      }).success,
    ).toBe(true);
  });

  it("rejects provider-local dateTime values without an offset", () => {
    expect(
      calendarImportEventSchema.safeParse({
        ...baseEvent,
        start: "2026-08-20T09:00:00",
      }).success,
    ).toBe(false);
  });

  it("rejects events whose end is not later than their start", () => {
    const result = calendarImportEventSchema.safeParse({
      ...baseEvent,
      end: "2026-08-20T08:30:00-07:00",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ["end"], message: "end must be later than start" }),
        ]),
      );
    }
  });
});

describe("connector email identity", () => {
  it("uses a lane-native, namespaced Internet Message ID and preserves legacy lookup", async () => {
    const { buildConnectorEmailSourceKeys } = await import("./import");
    const keys = buildConnectorEmailSourceKeys({
      from: "seller@contoso.com",
      source_provider: "google_workspace",
      source_account_id: "account-A",
      internet_message_id: "<stable@example.com>",
      message_id: "raw-message-id",
    });

    expect(keys.sourceProvider).toBe("gmail");
    expect(keys.sourceMessageKey).toContain("internet_message_id%3A%3Cstable%40example.com%3E");
    expect(keys.legacySourceMessageKeys).toHaveLength(1);
    expect(keys.legacySourceMessageKeys[0]).toContain("raw-message-id");
  });

  it("requires a provider for every externally supplied email identity", async () => {
    const { buildConnectorEmailSourceKeys } = await import("./import");
    expect(() => buildConnectorEmailSourceKeys({
      from: "seller@contoso.com",
      internet_message_id: "<stable@example.com>",
    })).toThrow(/source_provider/);
  });
});
