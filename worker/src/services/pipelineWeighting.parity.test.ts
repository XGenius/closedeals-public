/**
 * Issue 227: the morning brief, generate_report(pipeline), the pipeline
 * dashboard and team_report must all show the same weighted pipeline value for
 * the same deals. The brief and the report each loop over deals themselves, so
 * this test feeds one deal set through every surface and compares the results.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listDealsMock, getPipelineSummaryMock, getExistingUserProfileMock } = vi.hoisted(() => ({
  listDealsMock: vi.fn(),
  getPipelineSummaryMock: vi.fn(),
  getExistingUserProfileMock: vi.fn(),
}));

vi.mock("../storage", () => ({
  storage: {
    listDeals: listDealsMock,
    getPipelineSummary: getPipelineSummaryMock,
    getExistingUserProfile: getExistingUserProfileMock,
  },
}));
vi.mock("../db", () => ({
  supabaseAdmin: () => ({ rpc: vi.fn(async () => ({ data: [], error: null })) }),
}));
vi.mock("./stripeSync", () => ({ getRevenueSummary: vi.fn() }));

import { computePipelineSummary } from "./briefGenerator";
import { generateReport } from "./reportGenerator";
import { buildPipelineDashboardData } from "../mcp/apps/pipelineDashboard";

const deal = (id: string, data: Record<string, unknown>) => ({ id, data, userId: "u1" });

// Mixed stages, a string value, an explicit probability (including 0), and closed deals.
const DEALS = [
  deal("d1", { stage: "interested", value: 48000 }),
  deal("d2", { stage: "negotiation", value: "72000" }),
  deal("d3", { stage: "proposal", value: 36000, probability: 25 }),
  deal("d4", { stage: "lead", value: 18000, probability: 0 }),
  deal("d5", { stage: "closed_won", value: 60000 }),
  deal("d6", { stage: "closed_lost", value: 30000 }),
];
// 48000*.2 + 72000*.6 + 36000*.25 + 18000*0
const EXPECTED_WEIGHTED = 61800;

function reportWeighted(report: { sections: Array<Record<string, unknown>> }): string {
  const overview = report.sections.find((s) => s.title === "Pipeline Overview")!;
  return (overview.metrics as Record<string, string>)["Weighted Pipeline Value"];
}

describe("weighted pipeline value parity", () => {
  beforeEach(() => {
    listDealsMock.mockReset();
    listDealsMock.mockImplementation(async (_uid: string, opts: { offset?: number }) =>
      opts.offset ? [] : DEALS,
    );
    getPipelineSummaryMock.mockResolvedValue([
      { stage: "interested", count: 1, totalValue: "48000" },
      { stage: "negotiation", count: 1, totalValue: "72000" },
      { stage: "proposal", count: 1, totalValue: "36000" },
      { stage: "lead", count: 1, totalValue: "18000" },
    ]);
    getExistingUserProfileMock.mockResolvedValue(undefined);
  });

  it("brief, pipeline report, dashboard and team_report path agree", async () => {
    const { summary } = await computePipelineSummary("u1", 14);
    const report = await generateReport("u1", "pipeline", {});
    const dashboard = await buildPipelineDashboardData("u1");
    // team_report calls generateReport once per member; a second member id must give the same number.
    const memberReport = await generateReport("u2", "pipeline", {});

    expect(summary.weighted_value).toBe(EXPECTED_WEIGHTED);
    expect(reportWeighted(report)).toBe(`$${EXPECTED_WEIGHTED.toFixed(2)}`);
    expect(dashboard.totals.weighted_value).toBe(EXPECTED_WEIGHTED);
    expect(reportWeighted(memberReport)).toBe(reportWeighted(report));
  });

  it("agree when the product filter is passed", async () => {
    const { summary } = await computePipelineSummary("u1", 14, "brightline-forecast");
    const dashboard = await buildPipelineDashboardData("u1", "brightline-forecast");
    expect(listDealsMock).toHaveBeenCalledWith("u1", expect.objectContaining({ productKey: "brightline-forecast" }));
    expect(dashboard.totals.weighted_value).toBe(summary.weighted_value);
  });

  it("agree on custom stage names with the user's own probabilities and closed stages", async () => {
    const CUSTOM = [
      deal("c1", { stage: "Diligence", value: 100000 }),
      deal("c2", { stage: "Sourced", value: 50000, probability: 10 }),
      deal("c3", { stage: "Closed", value: 70000 }),
      deal("c4", { stage: "Closed Lost", value: 20000 }),
      deal("c5", { stage: "Parked", value: 30000 }),
    ];
    listDealsMock.mockImplementation(async (_uid: string, opts: { offset?: number }) =>
      opts.offset ? [] : CUSTOM,
    );
    getPipelineSummaryMock.mockResolvedValue([
      { stage: "Diligence", count: 1, totalValue: "100000" },
      { stage: "Sourced", count: 1, totalValue: "50000" },
      { stage: "Closed", count: 1, totalValue: "70000" },
      { stage: "Closed Lost", count: 1, totalValue: "20000" },
      { stage: "Parked", count: 1, totalValue: "30000" },
    ]);
    getExistingUserProfileMock.mockResolvedValue({
      salesProcess: { stages: [{ name: "Diligence", probability: 40 }, { name: "Parked", probability: 5 }] },
    });
    // 100000*.4 + 50000*.1 (explicit) + 30000*.05
    const expected = 46500;

    const { summary } = await computePipelineSummary("u1", 14);
    const report = await generateReport("u1", "pipeline", {});
    const dashboard = await buildPipelineDashboardData("u1");

    expect(summary.weighted_value).toBe(expected);
    expect(summary.open_deal_count).toBe(3);
    expect(summary.win_rate).toBe(50);
    expect(reportWeighted(report)).toBe("$" + expected.toFixed(2));
    expect(dashboard.totals.weighted_value).toBe(expected);
    expect(dashboard.stages.map((x) => x.stage)).toEqual(["Diligence", "Sourced", "Parked"]);
  });
});
