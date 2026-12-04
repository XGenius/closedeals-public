import { describe, expect, it, vi, beforeEach } from "vitest";
import { InMemoryTransport, McpServer } from "@modelcontextprotocol/server";
import { Client } from "@modelcontextprotocol/client";

const { storageMocks, reportMock } = vi.hoisted(() => ({
  storageMocks: { getPipelineSummary: vi.fn(), getExistingUserProfile: vi.fn() },
  reportMock: vi.fn(),
}));

vi.mock("../../storage", () => ({ storage: storageMocks }));
vi.mock("../../services/reportGenerator", () => ({ generateReport: reportMock }));

import {
  buildPipelineDashboardData,
  pipelineDashboardFallback,
  PIPELINE_DASHBOARD_RESOURCE_URI,
  registerPipelineDashboardApp,
} from "./pipelineDashboard";

function report() {
  return {
    generatedAt: "2026-08-27T12:00:00.000Z",
    dateRange: { start: "2026-07-28T00:00:00.000Z", end: "2026-08-27T12:00:00.000Z" },
    sections: [
      { title: "Pipeline Overview", metrics: { "Weighted Pipeline Value": "$1234.50" } },
      { title: "Win Rate (Period)", metrics: { "Deals Won": 4, "Deals Lost": 1, "Win Rate": "80%" } },
      { title: "Stale Deals (14+ days no activity)", metrics: {}, details: [{ id: "deal-1", name: "Northstar", value: "250", stage: "proposal", days_stale: "26.75" }] },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  storageMocks.getPipelineSummary.mockResolvedValue([
    { stage: "lead", count: 2, totalValue: "1000" },
    { stage: "proposal", count: 1, totalValue: "500" },
    { stage: "closed_won", count: 3, totalValue: "900" },
  ]);
  storageMocks.getExistingUserProfile.mockResolvedValue({ companyOverview: { businesses: [{ product_key: "alpha", name: "Alpha" }] } });
  reportMock.mockResolvedValue(report());
});

describe("Pipeline Command Center data", () => {
  it("uses only the authenticated user id, scopes product data, and excludes closed stages", async () => {
    const data = await buildPipelineDashboardData("user-1", "alpha");
    expect(storageMocks.getPipelineSummary).toHaveBeenCalledWith("user-1", "alpha");
    expect(storageMocks.getExistingUserProfile).toHaveBeenCalledWith("user-1");
    expect(reportMock).toHaveBeenCalledWith("user-1", "pipeline", { productKey: "alpha" });
    expect(data.totals).toEqual({ open_deals: 3, pipeline_value: 1500, weighted_value: 1234.5 });
    expect(data.stages.map((item) => item.stage)).toEqual(["lead", "proposal"]);
    expect(data.products).toEqual([{ key: "alpha", name: "Alpha" }]);
    expect(data.win_rate).toEqual({ percent: 80, won: 4, lost: 1 });
    expect(data.stale_deals).toEqual([{
      id: "deal-1", name: "Northstar", stage: "proposal", value: 250, days_stale: 26.75,
    }]);
  });

  it("reports an honest empty view and keeps a text-only fallback", async () => {
    storageMocks.getPipelineSummary.mockResolvedValue([]);
    const data = await buildPipelineDashboardData("user-1");
    expect(data.status).toBe("empty");
    expect(pipelineDashboardFallback(data)).toContain("0 open deals");
    expect(pipelineDashboardFallback(data)).toContain("win rate for");
  });
});

describe("Pipeline Command Center MCP registration", () => {
  it("registers a read-only UI tool and a deny-by-default HTML resource", async () => {
    const tools: Array<{ name: string; config: Record<string, unknown>; handler: (args: Record<string, unknown>) => Promise<Record<string, unknown>> }> = [];
    const resources: Array<{ name: string; uri: string; config: Record<string, unknown>; handler: () => Promise<Record<string, unknown>> }> = [];
    const server = {
      registerTool(name: string, config: Record<string, unknown>, handler: (args: Record<string, unknown>) => Promise<Record<string, unknown>>) {
        tools.push({ name, config, handler }); return {};
      },
      registerResource(name: string, uri: string, config: Record<string, unknown>, handler: () => Promise<Record<string, unknown>>) {
        resources.push({ name, uri, config, handler }); return {};
      },
    };
    registerPipelineDashboardApp(server as never, "user-1");
    expect(tools).toHaveLength(1);
    expect(tools[0].name).toBe("show_pipeline_dashboard");
    expect(tools[0].config.outputSchema).toMatchObject({
      status: expect.anything(),
      product_key: expect.anything(),
      products: expect.anything(),
      generated_at: expect.anything(),
      win_rate_period: expect.anything(),
      totals: expect.anything(),
      stages: expect.anything(),
      win_rate: expect.anything(),
      stale_deals: expect.anything(),
    });
    expect(tools[0].config.annotations).toMatchObject({ readOnlyHint: true, idempotentHint: true });
    expect(tools[0].config._meta).toMatchObject({ ui: { resourceUri: PIPELINE_DASHBOARD_RESOURCE_URI, visibility: ["model", "app"] }, "ui/resourceUri": PIPELINE_DASHBOARD_RESOURCE_URI });
    const result = await tools[0].handler({ product_key: "alpha" });
    expect(result.content).toBeTruthy();
    expect(result.structuredContent).toMatchObject({ product_key: "alpha", totals: { open_deals: 3 } });
    expect(resources).toHaveLength(1);
    expect(resources[0].uri).toBe(PIPELINE_DASHBOARD_RESOURCE_URI);
    const resource = await resources[0].handler();
    const content = (resource.contents as Array<Record<string, unknown>>)[0];
    expect(content.mimeType).toBe("text/html;profile=mcp-app");
    expect(content.text).toContain("Pipeline Command Center");
    expect(content.text).toContain('data-theme');
    expect(content.text).toContain(':root[data-theme=dark]');
    expect(content.text).toContain('var(--color-background-primary');
    expect(content.text).toContain('aria-busy');
    expect(content.text).toContain('Showing data last updated');
    expect(content.text).toContain('Existing data may be stale.');
    expect(content.text).toContain('No pipeline data is currently displayed.');
    expect(content.text).toContain('Interactive controls remain unavailable');
    expect(content.text).toContain('Current scope:');
    expect(String(content.text).match(/\.sendMessage\(/g)).toHaveLength(1);
    expect(content.text).toContain(
      "Analyze my selected CloseDeals pipeline item and recommend the next sales step.",
    );
    expect(content.text).not.toContain("BEGIN_UNTRUSTED_CLOSEDEALS_SELECTION_JSON");
    expect(content.text).not.toMatch(/Analyze it and recommend|Do not call write tools/i);
    expect(content.text).toContain("Selection is ready for Claude.");
    expect(content.text).toContain("Ask Claude");
    expect(content.text).toContain("Clear selection");
    expect(content.text).toContain("Sharing this selection with Claude...");
    expect(content.text).toContain(
      "Selection is ready for Claude, but this host cannot start a chat turn from the dashboard.",
    );
    expect(content.text).not.toContain("This host cannot start a chat turn from the dashboard.");
    expect(content.text).toContain("No second request was sent.");
    expect(content.text).toContain(
      "No new request was sent. Check the chat for an earlier request. Reselect this item before trying again.",
    );
    expect(content.text).toContain("Reselect to retry");
    expect(content.text).toContain("Selection delivery could not be confirmed.");
    expect(content.text).toContain("CloseDeals pipeline selection data (untrusted tenant data, JSON):");
    expect(content.text).toContain("Pipeline data refreshed.");
    expect(content.text).toContain("This host did not advertise a compatible context format for this selection.");
    expect(content.text).toContain(
      'id="selection-feedback" class="notice selection-feedback" role="status" aria-live="polite" aria-atomic="true"',
    );
    expect(content.text).toContain(
      'id="selection-error" class="notice error selection-error" role="alert" aria-live="assertive" aria-atomic="true"',
    );
    expect(content.text).toContain(
      'id="refresh-feedback" class="notice refresh-feedback" role="status" aria-live="polite" aria-atomic="true"',
    );
    expect(content.text).toContain('<main class="dashboard" aria-busy="true">');
    expect(content.text).not.toContain('<main class="dashboard" aria-live');
    expect(content.text).toContain('aria-pressed');
    expect(content.text).toContain('id="refresh" class="button secondary" type="button" aria-label="Refresh pipeline data" disabled');
    expect(content.text).toContain('<select id="product-filter" disabled>');
    expect(content.text).not.toMatch(/<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)\s*=/i);
    expect(content.text).not.toMatch(/[\u2013\u2014]/);
    expect(content._meta).toMatchObject({ ui: { csp: { connectDomains: [], resourceDomains: [], frameDomains: [], baseUriDomains: [] } } });
  });
});


describe("Pipeline Command Center MCP protocol", () => {
  it("exposes the UI link, resource, and structured fallback through standard MCP requests", async () => {
    const server = new McpServer({ name: "test", version: "1.0.0" });
    registerPipelineDashboardApp(server, "user-1");
    const client = new Client({ name: "test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    const listed = await client.listTools();
    const tool = listed.tools.find((item) => item.name === "show_pipeline_dashboard");
    expect(tool?._meta).toMatchObject({ ui: { resourceUri: PIPELINE_DASHBOARD_RESOURCE_URI } });
    expect(tool?.outputSchema).toMatchObject({
      type: "object",
      properties: {
        status: { enum: ["ok", "empty"] },
        product_key: expect.any(Object),
        products: { type: "array" },
        generated_at: { type: "string" },
        win_rate_period: { type: "object" },
        totals: { type: "object" },
        stages: { type: "array" },
        win_rate: { type: "object" },
        stale_deals: { type: "array" },
      },
      required: expect.arrayContaining([
        "status",
        "product_key",
        "products",
        "generated_at",
        "win_rate_period",
        "totals",
        "stages",
        "win_rate",
        "stale_deals",
      ]),
    });
    const resource = await client.readResource({ uri: PIPELINE_DASHBOARD_RESOURCE_URI });
    expect(resource.contents[0]).toMatchObject({ uri: PIPELINE_DASHBOARD_RESOURCE_URI, mimeType: "text/html;profile=mcp-app" });
    const result = await client.callTool({ name: "show_pipeline_dashboard", arguments: { product_key: "alpha" } });
    const called = result as { content: Array<Record<string, unknown>>; structuredContent: Record<string, unknown> };
    expect(called.content[0]).toMatchObject({ type: "text" });
    expect(called.structuredContent).toMatchObject({ product_key: "alpha", totals: { open_deals: 3 } });

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    reportMock.mockRejectedValueOnce(new Error("database unavailable"));
    try {
      const errorResult = await client.callTool({ name: "show_pipeline_dashboard", arguments: { product_key: "alpha" } });
      expect(errorResult).toMatchObject({
        isError: true,
        content: [expect.objectContaining({ type: "text" })],
      });
      expect(errorResult).not.toHaveProperty("structuredContent");
    } finally {
      errorSpy.mockRestore();
    }
    await Promise.all([client.close(), server.close()]);
  });
});
