import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveTeamContext } from "./auth";
import * as db from "../db";

/**
 * Stub the `.from("team_members").select(...).eq(...).eq(...).maybeSingle()`
 * chain used by resolveTeamContext to find the caller's active membership.
 */
function stubMembership(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq"]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.maybeSingle = vi.fn(() => Promise.resolve(result));
  const client = { from: vi.fn(() => builder) };
  vi.spyOn(db, "supabaseAdmin").mockReturnValue(client as never);
  return client;
}

describe("resolveTeamContext", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the active membership's teamId and role for the caller", async () => {
    stubMembership({
      data: { team_id: "team_xyz", role: "admin" },
      error: null,
    });
    await expect(resolveTeamContext("user_1")).resolves.toEqual({
      teamId: "team_xyz",
      role: "admin",
    });
  });

  it("returns a member role when the membership is a member", async () => {
    stubMembership({
      data: { team_id: "team_xyz", role: "member" },
      error: null,
    });
    await expect(resolveTeamContext("user_2")).resolves.toEqual({
      teamId: "team_xyz",
      role: "member",
    });
  });

  it("throws when the caller has no active membership", async () => {
    stubMembership({ data: null, error: null });
    await expect(resolveTeamContext("user_3")).rejects.toThrow(
      "no active team membership",
    );
  });

  it("propagates a database error", async () => {
    stubMembership({ data: null, error: { message: "db down" } });
    await expect(resolveTeamContext("user_4")).rejects.toEqual({
      message: "db down",
    });
  });
});
