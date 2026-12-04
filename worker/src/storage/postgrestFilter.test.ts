import { describe, expect, it } from "vitest";
import { ilikeContainsValue } from "./postgrestFilter";

describe("ilikeContainsValue", () => {
  it("wraps a plain word in wildcards and double quotes", () => {
    expect(ilikeContainsValue("acme")).toBe('"%acme%"');
  });

  it("keeps commas and parentheses inside the quoted value", () => {
    expect(ilikeContainsValue("a,user_id.eq.x)")).toBe('"%a,user\\\\_id.eq.x)%"');
    expect(ilikeContainsValue("a,b(c)")).toBe('"%a,b(c)%"');
  });

  it("backslash-escapes double quotes", () => {
    expect(ilikeContainsValue('say "hi"')).toBe('"%say \\"hi\\"%"');
  });

  it("escapes LIKE wildcards, then PostgREST-quotes the backslashes", () => {
    // LIKE-escape: 50%_off\ -> 50\%\_off\\ ; quoting doubles each backslash.
    expect(ilikeContainsValue("50%_off\\")).toBe('"%50\\\\%\\\\_off\\\\\\\\%"');
  });
});
