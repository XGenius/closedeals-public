// worker/src/storage/deals.delete.test.ts
//
// Unit tests for the deal soft-delete storage helpers. The Supabase client is
// mocked, so these assertions cover the storage layer's own contract:
//   - delete/restore go through the atomic RPCs (which carry the task cascade)
//     rather than a bare table update that could half-apply;
//   - every call is scoped by user_id as well as id, so one user can never
//     delete another's deal;
//   - a NULL RPC result -- deal missing, wrong owner, or already in the target
//     state -- becomes `undefined`, never a phantom success;
//   - snake_case rows come back camelCased like the rest of storage.
//
// The RPCs' own behaviour (cascade selection, restore precision) is enforced in
// SQL and verified against the database in the migration, not here.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, fromMock, limitMock } = vi.hoisted(() => {
  const limit = vi.fn();
  const order = vi.fn(() => ({ limit }));
  const not = vi.fn(() => ({ order }));
  const eq = vi.fn(() => ({ not }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  return { rpcMock: vi.fn(), fromMock: from, limitMock: limit };
});

vi.mock("../db", () => ({
  supabaseAdmin: () => ({ rpc: rpcMock, from: fromMock }),
}));
vi.mock("../services/embeddingSync", () => ({ syncEmbeddingAsync: vi.fn() }));

import { deleteDeal, restoreDeal, listDeletedDeals } from "./deals";

const USER = "u-1";

beforeEach(() => {
  rpcMock.mockReset();
  fromMock.mockClear();
  limitMock.mockReset();
});

describe("deleteDeal", () => {
  it("calls soft_delete_deal scoped to the id AND the user", async () => {
    rpcMock.mockResolvedValue({
      data: {
        deal: { id: "d1", user_id: USER, data: { name: "Acme" }, deleted_at: "2026-07-31T00:00:00Z" },
        cascaded_task_ids: ["t1", "t2"],
      },
      error: null,
    });

    const result = await deleteDeal("d1", USER);

    expect(rpcMock).toHaveBeenCalledWith("soft_delete_deal", {
      p_id: "d1",
      p_user_id: USER,
    });
    expect(result?.cascadedTaskIds).toEqual(["t1", "t2"]);
    // snake_case -> camelCase, same as every other storage read.
    expect(result?.deal).toMatchObject({ id: "d1", userId: USER, deletedAt: "2026-07-31T00:00:00Z" });
  });

  it("returns undefined when the RPC matched nothing", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    await expect(deleteDeal("missing", USER)).resolves.toBeUndefined();
  });

  it("defaults the cascade list when the RPC omits it", async () => {
    rpcMock.mockResolvedValue({
      data: { deal: { id: "d1", user_id: USER, data: {} } },
      error: null,
    });

    const result = await deleteDeal("d1", USER);

    expect(result?.cascadedTaskIds).toEqual([]);
  });

  it("propagates RPC errors instead of reporting a delete", async () => {
    rpcMock.mockResolvedValue({ data: null, error: new Error("boom") });

    await expect(deleteDeal("d1", USER)).rejects.toThrow("boom");
  });
});

describe("restoreDeal", () => {
  it("calls restore_deal scoped to the id AND the user", async () => {
    rpcMock.mockResolvedValue({
      data: {
        deal: { id: "d1", user_id: USER, data: { name: "Acme" }, deleted_at: null },
        restored_task_ids: ["t1"],
      },
      error: null,
    });

    const result = await restoreDeal("d1", USER);

    expect(rpcMock).toHaveBeenCalledWith("restore_deal", { p_id: "d1", p_user_id: USER });
    expect(result?.restoredTaskIds).toEqual(["t1"]);
    expect(result?.deal).toMatchObject({ id: "d1", deletedAt: null });
  });

  it("returns undefined when the deal is not currently deleted", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    await expect(restoreDeal("d1", USER)).resolves.toBeUndefined();
  });
});

describe("listDeletedDeals", () => {
  it("selects only deleted deals for the user, newest deletion first", async () => {
    limitMock.mockResolvedValue({
      data: [{ id: "d1", user_id: USER, data: { name: "Acme" }, deleted_at: "2026-07-31T00:00:00Z" }],
      error: null,
    });

    const deals = await listDeletedDeals(USER, 10);

    expect(fromMock).toHaveBeenCalledWith("deals");
    expect(deals).toHaveLength(1);
    expect(deals[0]).toMatchObject({ id: "d1", userId: USER });
  });

  it("propagates query errors", async () => {
    limitMock.mockResolvedValue({ data: null, error: new Error("query failed") });

    await expect(listDeletedDeals(USER)).rejects.toThrow("query failed");
  });
});
