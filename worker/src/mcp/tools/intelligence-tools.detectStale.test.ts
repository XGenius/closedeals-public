import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const m = vi.hoisted(() => ({
  getUserProfile: vi.fn(),
  listDeals: vi.fn(),
  listContacts: vi.fn(),
}));
vi.mock("../../storage", () => ({ storage: m }));
vi.mock("../../services/briefGenerator", () => ({ generateMorningBrief: vi.fn() }));
vi.mock("../../services/hybridSearch", () => ({ searchWithContext: vi.fn() }));

import { registerIntelligenceActionTools } from "./intelligence-tools";

type ToolHandler = (args: Record<string, unknown>) => Promise<{ content: Array<{ text: string }> }>;

function handler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  registerIntelligenceActionTools(
    { registerTool: (n: string, _c: unknown, h: ToolHandler) => handlers.set(n, h) } as unknown as McpServer,
    "user-1",
  );
  return handlers.get("detect_stale_items")!;
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);
const deal = (id: string, data: Record<string, unknown>, ago: number) => ({
  id,
  data,
  lastActivityAt: daysAgo(ago),
  updatedAt: daysAgo(ago),
  createdAt: daysAgo(ago),
});

describe("detect_stale_items", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getUserProfile.mockResolvedValue({ staleDealThresholdDays: 14, coldThresholdDays: 14 });
  });

  it("excludes closed and parked deals, adds next steps, sorts by days stale", async () => {
    m.listDeals.mockResolvedValue([
      deal("a", { name: "A", stage: "Diligence", next_step: "Call", next_step_date: "2026-12-01", product_key: "p" }, 20),
      deal("b", { name: "B", stage: "Closed", value: 5 }, 90),
      deal("c", { name: "C", stage: "Closed Lost" }, 90),
      deal("d", { name: "D", stage: "Parked" }, 90),
      deal("e", { name: "E", stage: "Proposal", status: "paused" }, 90),
      deal("f", { name: "F", stage: "Proposal" }, 40),
    ]);
    m.listContacts.mockResolvedValue([]);
    const res = JSON.parse((await handler()({})).content[0].text);
    expect(res.stale_deals.map((d: { id: string }) => d.id)).toEqual(["f", "a"]);
    expect(res.stale_deals[1]).toMatchObject({ next_step: "Call", next_step_date: "2026-12-01", product_key: "p" });
    expect(res.stale_deals[0]).toMatchObject({ next_step: null, next_step_date: null, product_key: null });
  });

  it("returns the 50 most recently active cold contacts and the true total", async () => {
    m.listDeals.mockResolvedValue([]);
    m.listContacts.mockResolvedValue(
      Array.from({ length: 60 }, (_, i) => ({
        id: `c${i}`,
        data: { name: `N${i}` },
        lastActivityAt: daysAgo(15 + i),
      })),
    );
    const res = JSON.parse((await handler()({})).content[0].text);
    expect(res.summary.cold_contacts_count).toBe(60);
    expect(res.summary.cold_contacts_returned).toBe(50);
    expect(res.cold_contacts[0].id).toBe("c0");
    expect(res.cold_contacts[49].id).toBe("c49");
  });
});
