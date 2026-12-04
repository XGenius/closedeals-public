import { afterEach, describe, expect, it, vi } from "vitest";
import * as db from "../db";
import {
  recordMcpToolCall,
  getMcpMonthTotal,
  MCP_MONTHLY_CAP,
} from "./mcpUsage";

/**
 * Replace `supabaseAdmin()` with a stub whose `.rpc(fn, args)` resolves to a
 * caller-supplied `{ data, error }`. Returns the rpc spy for argument assertions.
 */
function stubRpc(
  impl: (fn: string, args: Record<string, unknown>) => {
    data: unknown;
    error: unknown;
  },
) {
  const rpc = vi.fn((fn: string, args: Record<string, unknown>) =>
    Promise.resolve(impl(fn, args)),
  );
  vi.spyOn(db, "supabaseAdmin").mockReturnValue({
    rpc,
  } as unknown as ReturnType<typeof db.supabaseAdmin>);
  return rpc;
}

afterEach(() => vi.restoreAllMocks());

describe("MCP_MONTHLY_CAP", () => {
  it("is the agreed 100k soft fair-use ceiling", () => {
    expect(MCP_MONTHLY_CAP).toBe(100_000);
  });
});

describe("recordMcpToolCall", () => {
  it("records and returns the new month total when allowed", async () => {
    const rpc = stubRpc(() => ({
      data: [{ month_total: 5, allowed: true }],
      error: null,
    }));
    const res = await recordMcpToolCall("user_1", "search");
    expect(res).toEqual({ monthTotal: 5, allowed: true });
    expect(rpc).toHaveBeenCalledWith("record_mcp_tool_call", {
      p_user_id: "user_1",
      p_tool_name: "search",
      p_cap: MCP_MONTHLY_CAP,
    });
  });

  it("reports not-allowed when the cap is reached", async () => {
    stubRpc(() => ({
      data: [{ month_total: 100_000, allowed: false }],
      error: null,
    }));
    const res = await recordMcpToolCall("user_1", "search");
    expect(res.allowed).toBe(false);
    expect(res.monthTotal).toBe(100_000);
  });

  it("truncates an overlong tool name to the column bound (128)", async () => {
    const rpc = stubRpc(() => ({
      data: [{ month_total: 1, allowed: true }],
      error: null,
    }));
    await recordMcpToolCall("user_1", "x".repeat(200));
    const arg = rpc.mock.calls[0][1] as { p_tool_name: string };
    expect(arg.p_tool_name).toHaveLength(128);
  });

  it("defaults an empty tool name to 'unknown'", async () => {
    const rpc = stubRpc(() => ({
      data: [{ month_total: 1, allowed: true }],
      error: null,
    }));
    await recordMcpToolCall("user_1", "");
    const arg = rpc.mock.calls[0][1] as { p_tool_name: string };
    expect(arg.p_tool_name).toBe("unknown");
  });

  it("defaults to allowed on an unexpected response shape (fail open)", async () => {
    stubRpc(() => ({ data: null, error: null }));
    const res = await recordMcpToolCall("user_1", "search");
    expect(res).toEqual({ monthTotal: 0, allowed: true });
  });

  it("throws on a database error so the caller can fail open", async () => {
    stubRpc(() => ({ data: null, error: { message: "boom" } }));
    await expect(recordMcpToolCall("user_1", "search")).rejects.toBeTruthy();
  });
});

describe("getMcpMonthTotal", () => {
  it("returns the scalar total", async () => {
    const rpc = stubRpc(() => ({ data: 42, error: null }));
    expect(await getMcpMonthTotal("user_1")).toBe(42);
    expect(rpc).toHaveBeenCalledWith("mcp_month_total", { p_user_id: "user_1" });
  });

  it("coerces a null total to 0", async () => {
    stubRpc(() => ({ data: null, error: null }));
    expect(await getMcpMonthTotal("user_1")).toBe(0);
  });

  it("throws on a database error", async () => {
    stubRpc(() => ({ data: null, error: { message: "boom" } }));
    await expect(getMcpMonthTotal("user_1")).rejects.toBeTruthy();
  });
});
