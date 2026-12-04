import { afterEach, describe, expect, it, vi } from "vitest";
import { selfScope, teamScope } from "./teamScope";
import * as db from "../db";

describe("selfScope", () => {
  it("returns a single-element array containing the caller", () => {
    expect(selfScope("user_123")).toEqual(["user_123"]);
  });

  it("does not mutate or widen the scope for an empty-ish id", () => {
    expect(selfScope("")).toEqual([""]);
  });
});

/**
 * Build a chainable Supabase query-builder stub whose terminal `.not(...)`
 * resolves to `{ data, error }`. Mirrors the real call chain in teamScope:
 *   .from(...).select(...).eq(...).eq(...).not(...)
 */
function stubSupabase(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq"]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.not = vi.fn(() => Promise.resolve(result));
  const client = { from: vi.fn(() => builder) };
  return vi.spyOn(db, "supabaseAdmin").mockReturnValue(client as never);
}

describe("teamScope", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("throws for a member caller without querying the database", async () => {
    const spy = stubSupabase({ data: [], error: null });
    await expect(teamScope("team_1", "member")).rejects.toThrow(
      "teamScope is admin-only",
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns the active member user-ids for an admin caller", async () => {
    stubSupabase({
      data: [{ user_id: "user_a" }, { user_id: "user_b" }],
      error: null,
    });
    await expect(teamScope("team_1", "admin")).resolves.toEqual([
      "user_a",
      "user_b",
    ]);
  });

  it("drops null user_ids (pending invites) from the result", async () => {
    stubSupabase({
      data: [{ user_id: "user_a" }, { user_id: null }],
      error: null,
    });
    await expect(teamScope("team_1", "admin")).resolves.toEqual(["user_a"]);
  });

  it("throws when the database returns an error", async () => {
    stubSupabase({ data: null, error: { message: "boom" } });
    await expect(teamScope("team_1", "admin")).rejects.toEqual({
      message: "boom",
    });
  });
});
