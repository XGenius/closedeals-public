import { describe, expect, it } from "vitest";
import { redactInboundToken } from "./requestLog";

describe("redactInboundToken", () => {
  it("removes the token from an inbound webhook log line", () => {
    expect(redactInboundToken("<-- POST /v1/inbound/cdi_live_abc123XYZ")).toBe(
      "<-- POST /v1/inbound/[redacted]",
    );
    expect(redactInboundToken("--> POST /v1/inbound/cdi_live_abc123XYZ 202 14ms")).toBe(
      "--> POST /v1/inbound/[redacted] 202 14ms",
    );
  });

  it("keeps the query string and anything after the token segment", () => {
    expect(redactInboundToken("<-- POST /v1/inbound/secret?source=hubspot")).toBe(
      "<-- POST /v1/inbound/[redacted]?source=hubspot",
    );
  });

  it("leaves every other path alone", () => {
    for (const line of ["<-- GET /health", "<-- POST /mcp", "<-- GET /api/v1/inbound"]) {
      expect(redactInboundToken(line)).toBe(line);
    }
  });
});
