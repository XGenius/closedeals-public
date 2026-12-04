import { describe, it, expect } from "vitest";
import { googleStartUrl, readReturnTo, withReturnTo } from "./returnTo";

describe("returnTo", () => {
  it("reads a relative accept-invite target", () => {
    const search = `?return_to=${encodeURIComponent("/accept-invite?token=abc")}`;
    expect(readReturnTo(search)).toBe("/accept-invite?token=abc");
  });

  it("rejects protocol-relative and foreign origins", () => {
    expect(readReturnTo("?return_to=//evil.com")).toBeNull();
    expect(readReturnTo("?return_to=https://evil.com/x")).toBeNull();
  });

  it("round-trips through withReturnTo", () => {
    const target = "/accept-invite?token=a+b&x=1";
    const link = withReturnTo("/signup", target);
    expect(readReturnTo(link.slice("/signup".length))).toBe(target);
  });

  it("leaves the path alone without a target", () => {
    expect(withReturnTo("/signup", null)).toBe("/signup");
  });

  it("builds a bare Google start URL", () => {
    expect(googleStartUrl("https://app.example.com", null)).toBe(
      "https://app.example.com/auth/start?provider=google",
    );
  });

  it("carries return_to to the start route", () => {
    const target = "/accept-invite?token=a+b&x=1";
    const url = new URL(googleStartUrl("https://app.example.com", target));
    expect(url.pathname).toBe("/auth/start");
    expect(readReturnTo(url.search)).toBe(target);
  });
});
