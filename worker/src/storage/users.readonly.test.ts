import { beforeEach, describe, expect, it, vi } from "vitest";

const { fromMock, reset, response, supabaseAdminMock } = vi.hoisted(() => {
  let next: { data: unknown; error: unknown } = { data: null, error: null };
  const from = vi.fn((table: string) => {
    const builder: Record<string, unknown> = {};
    for (const method of ["select", "eq"]) {
      builder[method] = vi.fn(() => builder);
    }
    builder.maybeSingle = vi.fn(() => Promise.resolve(next));
    if (table !== "user_profiles") throw new Error(`unexpected table: ${table}`);
    return builder;
  });
  return {
    fromMock: from,
    response: (value: { data: unknown; error: unknown }) => { next = value; },
    reset: () => { next = { data: null, error: null }; from.mockClear(); },
    supabaseAdminMock: vi.fn(() => ({ from })),
  };
});

vi.mock("../db", () => ({ supabaseAdmin: supabaseAdminMock }));

import { getExistingUserProfile } from "./users";

describe("getExistingUserProfile", () => {
  beforeEach(() => reset());

  it("returns an existing profile using only a read query", async () => {
    response({
      data: { user_id: "user-1", company_overview: { businesses: [] } },
      error: null,
    });

    await expect(getExistingUserProfile("user-1")).resolves.toMatchObject({
      userId: "user-1",
      companyOverview: { businesses: [] },
    });
    expect(fromMock).toHaveBeenCalledWith("user_profiles");
    const builder = fromMock.mock.results[0].value as Record<string, ReturnType<typeof vi.fn>>;
    expect(builder.select).toHaveBeenCalledWith("*");
    expect(builder.eq).toHaveBeenCalledWith("user_id", "user-1");
    expect(builder.maybeSingle).toHaveBeenCalledOnce();
  });

  it("returns undefined for a missing profile without creating one", async () => {
    await expect(getExistingUserProfile("missing")).resolves.toBeUndefined();
    const builder = fromMock.mock.results[0].value as Record<string, ReturnType<typeof vi.fn>>;
    expect(builder).not.toHaveProperty("upsert");
    expect(builder).not.toHaveProperty("insert");
  });

  it("propagates read errors", async () => {
    const error = new Error("database unavailable");
    response({ data: null, error });
    await expect(getExistingUserProfile("user-1")).rejects.toBe(error);
  });
});
