import { describe, it, expect, vi } from "vitest";

vi.mock("../../db", () => ({ getEnv: () => ({}) }));

import { withDisplayName } from "../resendClient";

describe("withDisplayName", () => {
  it("replaces the display name and keeps the address", () => {
    expect(
      withDisplayName("CloseDeals <just@example.com>", "Ada Lovelace via CloseDeals"),
    ).toBe('"Ada Lovelace via CloseDeals" <just@example.com>');
  });

  it("handles a bare address", () => {
    expect(withDisplayName("just@example.com", "Ada via CloseDeals")).toBe(
      '"Ada via CloseDeals" <just@example.com>',
    );
  });

  it("strips characters that could alter the header", () => {
    expect(
      withDisplayName("CloseDeals <just@example.com>", 'Eve" <x@evil.test>\r\nBcc: y'),
    ).toBe('"Eve x@evil.testBcc: y" <just@example.com>');
  });
});
