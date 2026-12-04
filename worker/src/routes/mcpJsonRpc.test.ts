import { describe, expect, it } from "vitest";
import { isToolCallMsg, toolNameOf } from "./mcpJsonRpc";

describe("isToolCallMsg", () => {
  it("accepts a tools/call message", () => {
    expect(isToolCallMsg({ method: "tools/call", id: 1 })).toBe(true);
  });

  it("rejects other methods and non-objects", () => {
    expect(isToolCallMsg({ method: "tools/list" })).toBe(false);
    expect(isToolCallMsg({ method: "initialize" })).toBe(false);
    expect(isToolCallMsg(null)).toBe(false);
    expect(isToolCallMsg("tools/call")).toBe(false);
    expect(isToolCallMsg(undefined)).toBe(false);
  });
});

describe("toolNameOf", () => {
  it("reads params.name", () => {
    expect(toolNameOf({ method: "tools/call", params: { name: "search" } })).toBe(
      "search",
    );
  });

  it("falls back to 'unknown' when name is missing, empty, or non-string", () => {
    expect(toolNameOf({ method: "tools/call" })).toBe("unknown");
    expect(toolNameOf({ method: "tools/call", params: {} })).toBe("unknown");
    expect(toolNameOf({ method: "tools/call", params: { name: "" } })).toBe(
      "unknown",
    );
    expect(toolNameOf({ method: "tools/call", params: { name: 42 } })).toBe(
      "unknown",
    );
    expect(toolNameOf({ method: "tools/call", params: null })).toBe("unknown");
  });
});
