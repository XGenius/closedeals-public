/**
 * Pipeline Command Center MCP App.
 *
 * A read-only, authenticated-user-scoped sales intelligence view. The view
 * receives data only through MCP tool results and never has direct API access.
 */
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { isClosedStage } from "../../services/dealStage";
import { generateReport } from "../../services/reportGenerator";
import {
  type PipelineDashboardProduct,
  type PipelineDashboardStage,
  type PipelineDashboardStaleDeal,
  type PipelineDashboardStructuredContent,
} from "./pipelineDashboardContract";
import { pipelineDashboardHtml } from "./generated/pipelineDashboardHtml";

export const PIPELINE_DASHBOARD_RESOURCE_URI =
  "ui://closedeals/pipeline-command-center.html";

export type {
  PipelineDashboardProduct,
  PipelineDashboardStage,
  PipelineDashboardStaleDeal,
};
export type PipelineDashboardData = PipelineDashboardStructuredContent;

const finiteNumber = z.number().finite();
const nullableFiniteNumber = finiteNumber.nullable();
const pipelineDashboardOutputSchema = {
  status: z.enum(["ok", "empty"]),
  product_key: z.string().min(1).nullable(),
  products: z.array(z.object({
    key: z.string().min(1),
    name: z.string().min(1),
  })),
  generated_at: z.string().min(1),
  win_rate_period: z.object({
    start: z.string().min(1),
    end: z.string().min(1),
  }),
  totals: z.object({
    open_deals: finiteNumber,
    pipeline_value: finiteNumber,
    weighted_value: nullableFiniteNumber,
  }),
  stages: z.array(z.object({
    stage: z.string(),
    count: finiteNumber,
    total_value: finiteNumber,
  })),
  win_rate: z.object({
    percent: nullableFiniteNumber,
    won: nullableFiniteNumber,
    lost: nullableFiniteNumber,
  }),
  stale_deals: z.array(z.object({
    id: z.string().nullable(),
    name: z.string().min(1),
    stage: z.string().nullable(),
    value: nullableFiniteNumber,
    days_stale: nullableFiniteNumber,
  })),
};

function isOpenStage(stage: string): boolean {
  return !isClosedStage(stage);
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function metricNumber(metrics: Record<string, unknown>, key: string): number | null {
  return toNumber(metrics[key]);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function authoritativeProducts(companyOverview: unknown): PipelineDashboardProduct[] {
  const overview = record(companyOverview);
  const businesses = overview.businesses;
  if (!Array.isArray(businesses)) return [];

  const seen = new Set<string>();
  const products: PipelineDashboardProduct[] = [];
  for (const business of businesses) {
    const item = record(business);
    const key = typeof item.product_key === "string" ? item.product_key.trim() : "";
    if (!key || seen.has(key)) continue;
    seen.add(key);
    products.push({
      key,
      name: typeof item.name === "string" && item.name.trim() ? item.name : key,
    });
  }
  return products;
}

function staleDeal(value: unknown): PipelineDashboardStaleDeal {
  const item = record(value);
  return {
    id: typeof item.id === "string" ? item.id : null,
    name: typeof item.name === "string" && item.name.trim() ? item.name : "Untitled deal",
    stage: typeof item.stage === "string" ? item.stage : null,
    value: toNumber(item.value),
    days_stale: toNumber(item.days_stale),
  };
}

/** Builds the UI contract from already-scoped storage and report services. */
export async function buildPipelineDashboardData(
  userId: string,
  productKey?: string,
): Promise<PipelineDashboardData> {
  const [pipeline, report, profile] = await Promise.all([
    storage.getPipelineSummary(userId, productKey),
    generateReport(userId, "pipeline", { productKey }),
    storage.getExistingUserProfile(userId),
  ]);

  const sections = report.sections.map(record);
  const findSection = (title: string) =>
    sections.find((section) => section.title === title) ?? {};
  const overview = record(findSection("Pipeline Overview").metrics);
  const winRate = record(findSection("Win Rate (Period)").metrics);
  const stale = findSection("Stale Deals (14+ days no activity)");
  const stages = pipeline
    .filter((item) => isOpenStage(item.stage))
    .map((item) => ({
      stage: item.stage || "Uncategorized",
      count: item.count,
      total_value: toNumber(item.totalValue) ?? 0,
    }));
  const openDeals = stages.reduce((total, item) => total + item.count, 0);
  const pipelineValue = stages.reduce((total, item) => total + item.total_value, 0);
  const weightedValue = metricNumber(overview, "Weighted Pipeline Value");
  const staleDeals = Array.isArray(stale.details) ? stale.details.map(staleDeal) : [];

  return {
    status: openDeals === 0 ? "empty" : "ok",
    product_key: productKey ?? null,
    products: authoritativeProducts(profile?.companyOverview),
    generated_at: report.generatedAt,
    win_rate_period: report.dateRange,
    totals: {
      open_deals: openDeals,
      pipeline_value: pipelineValue,
      weighted_value: weightedValue,
    },
    stages,
    win_rate: {
      percent: metricNumber(winRate, "Win Rate"),
      won: metricNumber(winRate, "Deals Won"),
      lost: metricNumber(winRate, "Deals Lost"),
    },
    stale_deals: staleDeals,
  };
}

export function pipelineDashboardFallback(data: PipelineDashboardData): string {
  const scope = data.product_key ? ` for ${data.product_key}` : "";
  const summary = [
    `Pipeline Command Center${scope}: ${data.totals.open_deals} open deal${data.totals.open_deals === 1 ? "" : "s"},`,
    `$${data.totals.pipeline_value.toLocaleString("en-US", { maximumFractionDigits: 2 })} pipeline value`,
    data.totals.weighted_value === null
      ? "weighted value unavailable"
      : `$${data.totals.weighted_value.toLocaleString("en-US", { maximumFractionDigits: 2 })} weighted value`,
    data.win_rate.percent === null
      ? "win rate unavailable"
      : `${data.win_rate.percent}% win rate for ${data.win_rate_period.start} to ${data.win_rate_period.end}`,
    `${data.stale_deals.length} stale deal${data.stale_deals.length === 1 ? "" : "s"}.`,
  ];
  return `${summary.join("; ")} Full structured data is included for compatible clients.`;
}

export function registerPipelineDashboardApp(server: McpServer, userId: string): void {
  registerAppTool(
    server,
    "show_pipeline_dashboard",
    {
      title: "Show Pipeline Command Center",
      description:
        "Show a read-only interactive Pipeline Command Center with current open pipeline totals, stages, weighted value, period-labeled win rate, and stale deals. Optionally filter by an authoritative product/business key. Use this for visual pipeline review; it never changes data.",
      inputSchema: {
        product_key: z.string().min(1).optional().describe("Optional authoritative product/business key from the Company Hub."),
      },
      outputSchema: pipelineDashboardOutputSchema,
      annotations: {
        title: "Show Pipeline Command Center",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: { ui: { resourceUri: PIPELINE_DASHBOARD_RESOURCE_URI, visibility: ["model", "app"] } },
    },
    async (args) => {
      try {
        const data = await buildPipelineDashboardData(userId, args.product_key);
        return {
          content: [{ type: "text" as const, text: pipelineDashboardFallback(data) }],
          structuredContent: data,
        };
      } catch (error) {
        console.error("[pipeline-dashboard] failed to build dashboard:", error);
        return {
          content: [{
            type: "text" as const,
            text: "The Pipeline Command Center could not load current data. No pipeline changes were made. Please try refreshing, or ask Claude to review the pipeline in text.",
          }],
          isError: true,
        };
      }
    },
  );

  const resourceConfig = {
    description: "Interactive read-only CloseDeals Pipeline Command Center.",
    mimeType: RESOURCE_MIME_TYPE,
    _meta: {
      ui: {
        prefersBorder: true,
        csp: {
          connectDomains: [],
          resourceDomains: [],
          frameDomains: [],
          baseUriDomains: [],
        },
      },
    },
  };

  registerAppResource(
    server,
    "Pipeline Command Center",
    PIPELINE_DASHBOARD_RESOURCE_URI,
    resourceConfig,
    async () => ({
      contents: [{
        uri: PIPELINE_DASHBOARD_RESOURCE_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: pipelineDashboardHtml,
        _meta: resourceConfig._meta,
      }],
    }),
  );
}
