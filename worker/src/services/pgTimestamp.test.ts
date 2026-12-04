import { describe, it, expect } from "vitest";
import { parsePgTimestampMs, toEpochMs } from "./pgTimestamp";

describe("parsePgTimestampMs", () => {
  it("reads a space-separated timestamptz as the offset says, not as local time", () => {
    // The PostgREST `timestamptz` shape. This is the form Date.parse handles
    // only as a non-standard extension, so it is the case worth pinning.
    expect(parsePgTimestampMs("2027-01-15 08:00:00+00")).toBe(
      Date.parse("2027-01-15T08:00:00Z"),
    );
  });

  it("handles the minute-less offset production actually returns", () => {
    // Verbatim from `select updated_at from user_profiles`: space separator,
    // fractional seconds, and a two-digit "+00" offset. The earlier regex
    // required "+HH:MM", so it appended a second marker ("...+00Z") and parsed
    // to NaN, which read as "never synced" on the health endpoint and made
    // trial_ends_at look changed on every reconcile tick.
    expect(parsePgTimestampMs("2026-07-24 18:33:36.00912+00")).toBe(
      Date.parse("2026-07-24T18:33:36.009Z"),
    );
    expect(parsePgTimestampMs("2026-07-24 18:33:36+05")).toBe(
      Date.parse("2026-07-24T13:33:36Z"),
    );
  });

  it("does not mistake a date's trailing '-DD' for a UTC offset", () => {
    expect(parsePgTimestampMs("2026-06-14")).toBe(
      Date.parse("2026-06-14T00:00:00Z"),
    );
  });

  it("treats an offset-less timestamp as UTC rather than local time", () => {
    // `timestamp without time zone` (webhook_logs.created_at, users.created_at).
    // Without the appended Z this reading would shift with the runtime's TZ.
    expect(parsePgTimestampMs("2026-06-14T20:00:00")).toBe(
      Date.parse("2026-06-14T20:00:00Z"),
    );
    expect(parsePgTimestampMs("2026-06-14 20:00:00")).toBe(
      Date.parse("2026-06-14T20:00:00Z"),
    );
  });

  it("leaves an explicit offset alone", () => {
    expect(parsePgTimestampMs("2026-06-14T20:00:00Z")).toBe(
      Date.parse("2026-06-14T20:00:00Z"),
    );
    expect(parsePgTimestampMs("2026-06-14T15:00:00-05:00")).toBe(
      Date.parse("2026-06-14T20:00:00Z"),
    );
    expect(parsePgTimestampMs("2026-06-14T15:00:00-0500")).toBe(
      Date.parse("2026-06-14T20:00:00Z"),
    );
  });

  it("agrees across the two shapes for the same instant", () => {
    // The reconciler compares a stored Postgres value against a Stripe ISO
    // string; disagreement here would rewrite trial_ends_at on every tick.
    expect(parsePgTimestampMs("2027-01-15 08:00:00+00")).toBe(
      parsePgTimestampMs("2027-01-15T08:00:00.000Z"),
    );
  });

  it("returns null for empty or unparseable input instead of NaN", () => {
    expect(parsePgTimestampMs("")).toBeNull();
    expect(parsePgTimestampMs("not a timestamp")).toBeNull();
  });
});

describe("toEpochMs", () => {
  it("parses a Postgres string the same way parsePgTimestampMs does", () => {
    // Primary production case: PostgREST delivers a space-separated timestamptz.
    const pg = "2026-09-25 12:00:00+00";
    expect(toEpochMs(pg)).toBe(parsePgTimestampMs(pg));
  });

  it("accepts a real Date object and returns its epoch ms", () => {
    // Defence-in-depth: if a mapper ever hydrates Dates, this path must not break.
    const d = new Date("2026-09-25T12:00:00.000Z");
    expect(toEpochMs(d)).toBe(d.getTime());
  });

  it("returns null for null and undefined rather than NaN", () => {
    expect(toEpochMs(null)).toBeNull();
    expect(toEpochMs(undefined)).toBeNull();
  });

  it("returns null for an empty string rather than NaN", () => {
    expect(toEpochMs("")).toBeNull();
  });

  it("returns null for an unparseable string rather than NaN", () => {
    expect(toEpochMs("not-a-date")).toBeNull();
  });

  it("returns null for an invalid Date object rather than NaN", () => {
    expect(toEpochMs(new Date("not-a-date"))).toBeNull();
  });

  it("Date and Postgres string for the same instant produce the same ms", () => {
    // Ensures the two code paths agree, which matters when comparing stored
    // Postgres values against hydrated Date objects during reconciliation.
    const ms = toEpochMs("2026-09-25 12:00:00+00");
    const msDate = toEpochMs(new Date("2026-09-25T12:00:00.000Z"));
    expect(ms).toBe(msDate);
  });
});
