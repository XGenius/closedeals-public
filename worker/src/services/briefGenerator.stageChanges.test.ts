import { beforeEach, describe, expect, it, vi } from "vitest";

const { fromMock, getRecentActivitiesMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  getRecentActivitiesMock: vi.fn(),
}));

vi.mock("../db", () => ({ supabaseAdmin: () => ({ from: fromMock }) }));
vi.mock("../storage", () => ({
  storage: { getRecentActivities: getRecentActivitiesMock },
}));

import { loadRecentActivity, loadStageChangeActivities } from "./briefGenerator";

/** Chainable query-builder stub: every method returns itself and awaiting yields `result`. */
function builder(result: { data: unknown; error: null }) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "gte", "order", "limit", "in", "not"]) {
    b[m] = () => b;
  }
  b.then = (resolve: (v: unknown) => unknown) => resolve(result);
  return b;
}

const LIVE = "deal-live";
const DELETED = "deal-deleted";

function mockTables(activities: unknown[], deals: unknown[]) {
  fromMock.mockImplementation((table: string) =>
    builder({ data: table === "activities" ? activities : deals, error: null }),
  );
}

beforeEach(() => {
  fromMock.mockReset();
  getRecentActivitiesMock.mockReset();
});

describe("loadStageChangeActivities", () => {
  it("renders old and new stage written at the top level by both stage writers", async () => {
    mockTables(
      [
        {
          id: "a1",
          deal_id: LIVE,
          data: { type: "stage_change", old_stage: "lead", new_stage: "proposal" },
          occurred_at: "2026-10-11T00:00:00Z",
        },
      ],
      [{ id: LIVE, data: { name: "Atlas" }, deleted_at: null }],
    );
    const [change] = await loadStageChangeActivities("u1");
    expect(change).toMatchObject({ deal_name: "Atlas", old_stage: "lead", new_stage: "proposal" });
  });

  it("looks deal names up for the caller only, never by id alone", async () => {
    const dealFilters: Array<[string, unknown]> = [];
    fromMock.mockImplementation((table: string) => {
      const b = builder({
        data:
          table === "activities"
            ? [
                {
                  id: "a1",
                  deal_id: "someone-elses-deal",
                  data: { type: "stage_change", old_stage: "lead", new_stage: "won" },
                  occurred_at: "2026-10-11T00:00:00Z",
                },
              ]
            : [],
        error: null,
      });
      if (table === "deals") {
        b.eq = (column: string, value: unknown) => {
          dealFilters.push([column, value]);
          return b;
        };
      }
      return b;
    });

    const [change] = await loadStageChangeActivities("u1");

    expect(dealFilters).toContainEqual(["user_id", "u1"]);
    expect(change.deal_name).toBeNull();
  });

  it("still reads legacy rows that nest the stages under metadata", async () => {
    mockTables(
      [
        {
          id: "a1",
          deal_id: LIVE,
          data: { type: "stage_change", metadata: { old_stage: "a", new_stage: "b" } },
          occurred_at: "2026-10-11T00:00:00Z",
        },
      ],
      [{ id: LIVE, data: { name: "Atlas" }, deleted_at: null }],
    );
    const [change] = await loadStageChangeActivities("u1");
    expect([change.old_stage, change.new_stage]).toEqual(["a", "b"]);
  });

  it("excludes stage changes for soft-deleted deals", async () => {
    mockTables(
      [
        { id: "a1", deal_id: DELETED, data: { type: "stage_change", new_stage: "x" }, occurred_at: "2026-10-11T00:00:00Z" },
        { id: "a2", deal_id: LIVE, data: { type: "stage_change", old_stage: "lead", new_stage: "x" }, occurred_at: "2026-10-11T00:00:00Z" },
      ],
      [
        { id: DELETED, data: { name: "Gone" }, deleted_at: "2026-10-11T01:00:00Z" },
        { id: LIVE, data: { name: "Atlas" }, deleted_at: null },
      ],
    );
    const changes = await loadStageChangeActivities("u1");
    expect(changes.map((c) => c.id)).toEqual(["a2"]);
  });
});

describe("loadRecentActivity", () => {
  it("hides activity on deleted deals but keeps the record_deleted audit row", async () => {
    const mk = (id: string, dealId: string | null, type: string) => ({
      id,
      dealId,
      contactId: null,
      occurredAt: new Date(),
      data: { type, subject: id },
    });
    getRecentActivitiesMock.mockResolvedValue([
      mk("stage", DELETED, "stage_change"),
      mk("audit", DELETED, "record_deleted"),
      mk("live", LIVE, "note"),
      mk("loose", null, "note"),
    ]);
    mockTables([], [{ id: DELETED }]);
    const rows = await loadRecentActivity("u1", 15);
    expect(rows.map((r) => r.id)).toEqual(["audit", "live", "loose"]);
  });
});
