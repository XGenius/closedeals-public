import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ listDeals: vi.fn(), getExistingUserProfile: vi.fn() }));
vi.mock("../storage", () => ({ storage: m }));
vi.mock("../db", () => ({ supabaseAdmin: () => ({}) }));

import { computePipelineSummary } from "./briefGenerator";

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);
const deal = (id: string, data: Record<string, unknown>, ago = 1) => ({
  id,
  data,
  lastActivityAt: daysAgo(ago),
  updatedAt: daysAgo(ago),
  createdAt: daysAgo(ago),
});

describe("computePipelineSummary with user-named stages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getExistingUserProfile.mockResolvedValue(undefined);
  });

  it("does not count Closed or Closed Lost as open and feeds them into win rate", async () => {
    m.listDeals.mockResolvedValue([
      deal("1", { name: "Won", stage: "Closed", value: 100 }),
      deal("2", { name: "Lost", stage: "Closed Lost", value: 100 }),
      deal("3", { name: "Lost2", stage: "closed_lost", value: 100 }),
      deal("4", { name: "Open", stage: "Diligence", value: 1000 }),
    ]);
    const { summary } = await computePipelineSummary("u1", 14);
    expect(summary.open_deal_count).toBe(1);
    expect(summary.total_value).toBe(1000);
    expect(summary.win_rate).toBe(33);
    expect(summary.unweighted_open_deal_count).toBe(1);
  });

  it("never reports parked deals as stale, orders stale deals by value, and carries next_step", async () => {
    m.listDeals.mockResolvedValue([
      deal("p", { name: "Parked", stage: "Parked", value: 999999 }, 60),
      deal("s1", { name: "Small", stage: "Diligence", value: 10, next_step: "Email" }, 90),
      deal("s2", { name: "Big", stage: "Diligence", value: 500 }, 30),
    ]);
    const { summary } = await computePipelineSummary("u1", 14);
    expect(summary.stale_deals.map((d) => d.id)).toEqual(["s2", "s1"]);
    expect(summary.stale_deals[1].next_step).toBe("Email");
    expect(summary.open_deal_count).toBe(3);
  });
});
