/**
 * Report Generator Service (Worker port)
 *
 * Generates structured sales reports with metrics and data.
 * Supports: pipeline, activity, contacts, revenue, and custom reports.
 *
 * Each report type queries relevant data via Postgres RPCs (migration 024)
 * and composes a set of { title, metrics, details } sections. The calling
 * agent (Cowork) handles all analysis and commentary -- this module only
 * produces the raw structured data.
 *
 * Ported from server/services/reportGenerator.ts. The Worker runtime has no
 * process.env and no long-lived module scope we can rely on for caching, so
 * this port omits the in-memory report cache that the Node service used; a
 * fresh report is generated per call.
 */
import { supabaseAdmin } from "../db";
import { storage } from "../storage";
import { getRevenueSummary } from "./revenueSummary";
import { weightedDealValue } from "./pipelineWeighting";
import { isClosedStage, stageProbabilityMap } from "./dealStage";

// ============================================================================
// Types (public, re-exported through stubs.ts shape contract)
// ============================================================================

export type ReportType =
  | "pipeline"
  | "activity"
  | "contacts"
  | "revenue"
  | "custom";

export interface ReportParameters {
  dateRangeStart?: string;
  dateRangeEnd?: string;
  customQuery?: string;
  productKey?: string;
}

export interface ReportSection {
  title: string;
  metrics: Record<string, string | number>;
  details?: Array<Record<string, unknown>>;
}

/**
 * Shape expected by worker/src/mcp/tools/reports.ts + whatever consumes the
 * tool output. Matches the `GeneratedReport` interface previously exported
 * from worker/src/mcp/stubs.ts.
 */
export interface GeneratedReport {
  id: string;
  type: string;
  title: string;
  generatedAt: string;
  dateRange: { start: string; end: string };
  sections: Array<Record<string, unknown>>;
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Generate a report of the given type for the specified user.
 *
 * The signature matches the stub in worker/src/mcp/stubs.ts exactly so that
 * importers can be redirected to this module without any call-site changes.
 */
export async function generateReport(
  userId: string,
  type: string,
  opts: {
    dateRangeStart?: string;
    dateRangeEnd?: string;
    customQuery?: string;
    productKey?: string;
  },
): Promise<GeneratedReport> {
  const dateRange = resolveDateRange(opts);

  let sections: ReportSection[];
  let title: string;

  switch (type) {
    case "pipeline":
      title = "Pipeline Report";
      sections = await generatePipelineReport(userId, dateRange, opts.productKey);
      break;
    case "activity":
      title = "Activity Report";
      sections = await generateActivityReport(userId, dateRange);
      break;
    case "contacts":
      title = "Contacts Report";
      sections = await generateContactsReport(userId, dateRange);
      break;
    case "revenue":
      title = "Revenue Report";
      sections = await generateRevenueReport(userId, dateRange);
      break;
    case "custom":
      title = "Custom Report";
      sections = await generateCustomReport(
        userId,
        dateRange,
        opts.customQuery ?? "",
      );
      break;
    default:
      throw new Error(`Unknown report type: ${type}`);
  }

  return {
    id: generateReportId(type),
    type,
    title,
    generatedAt: new Date().toISOString(),
    dateRange,
    sections: sections as unknown as Array<Record<string, unknown>>,
  };
}

// ============================================================================
// Pipeline Report
// ============================================================================

const WEIGHTED_PAGE_SIZE = 500;

// Same calculation as the morning brief: explicit probability, else the user's
// own stage probability, else the stage default.
async function computeWeightedPipelineValue(
  userId: string,
  productKey?: string,
): Promise<number> {
  let stageProbabilities: Map<string, number> | undefined;
  try {
    const profile = await storage.getExistingUserProfile(userId);
    stageProbabilities = stageProbabilityMap(profile?.salesProcess);
  } catch (err) {
    console.error("[reportGenerator] could not load stage probabilities:", err);
  }
  let total = 0;
  for (let offset = 0; ; offset += WEIGHTED_PAGE_SIZE) {
    const page = await storage.listDeals(userId, {
      limit: WEIGHTED_PAGE_SIZE,
      offset,
      ...(productKey ? { productKey } : {}),
    });
    for (const d of page) {
      const data = (d.data ?? {}) as Record<string, unknown>;
      if (isClosedStage(data.stage)) continue;
      total += weightedDealValue(data, stageProbabilities);
    }
    if (page.length < WEIGHTED_PAGE_SIZE) break;
  }
  return Math.round(total * 100) / 100;
}

async function generatePipelineReport(
  userId: string,
  dateRange: { start: string; end: string },
  productKey?: string,
): Promise<ReportSection[]> {
  const sb = supabaseAdmin();
  const productArg = productKey ?? undefined;

  const [
    pipelineSummary,
    weightedResult,
    winRateResult,
    staleResult,
  ] = await Promise.all([
    storage.getPipelineSummary(userId, productKey),
    computeWeightedPipelineValue(userId, productKey),
    sb.rpc("report_pipeline_win_rate", {
      p_user_id: userId,
      p_start: dateRange.start,
      p_end: dateRange.end,
      p_product_key: productArg,
    } as never),
    sb.rpc("report_pipeline_stale_deals", {
      p_user_id: userId,
      p_product_key: productArg,
      p_limit: 20,
    } as never),
  ]);

  if (winRateResult.error) throw winRateResult.error;
  if (staleResult.error) throw staleResult.error;

  const totalDeals = pipelineSummary.reduce((sum, s) => sum + s.count, 0);
  const totalValue = pipelineSummary.reduce(
    (sum, s) => sum + parseFloat(s.totalValue || "0"),
    0,
  );
  const weightedValue = weightedResult;
  const avgDealSize = totalDeals > 0 ? totalValue / totalDeals : 0;

  const winRows = (winRateResult.data ?? []) as Array<Record<string, unknown>>;
  const winRow = winRows[0];
  const won = parseInt(String(winRow?.won ?? "0"), 10);
  const totalClosed = parseInt(String(winRow?.total_closed ?? "0"), 10);
  const winRate =
    totalClosed > 0 ? Math.round((won / totalClosed) * 100) : 0;

  const staleDeals = (staleResult.data ?? []) as Array<Record<string, unknown>>;

  return [
    {
      title: "Pipeline Overview",
      metrics: {
        "Total Active Deals": totalDeals,
        "Total Pipeline Value": `$${totalValue.toFixed(2)}`,
        "Weighted Pipeline Value": `$${weightedValue.toFixed(2)}`,
        "Average Deal Size": `$${avgDealSize.toFixed(2)}`,
      },
    },
    {
      title: "Deals by Stage",
      metrics: Object.fromEntries(
        pipelineSummary.map((s) => [
          s.stage,
          `${s.count} deals ($${parseFloat(s.totalValue).toFixed(2)})`,
        ]),
      ),
    },
    {
      title: "Win Rate (Period)",
      metrics: {
        "Deals Won": won,
        "Deals Lost": totalClosed - won,
        "Win Rate": `${winRate}%`,
      },
    },
    {
      title: "Stale Deals (14+ days no activity)",
      metrics: {
        "Stale Deal Count": staleDeals.length,
      },
      details: staleDeals,
    },
  ];
}

// ============================================================================
// Activity Report
// ============================================================================

async function generateActivityReport(
  userId: string,
  dateRange: { start: string; end: string },
): Promise<ReportSection[]> {
  const sb = supabaseAdmin();

  const [
    byTypeResult,
    byDirectionResult,
    engagedResult,
    sentimentResult,
    trendResult,
  ] = await Promise.all([
    sb.rpc("report_activity_by_type", {
      p_user_id: userId,
      p_start: dateRange.start,
      p_end: dateRange.end,
    } as never),
    sb.rpc("report_activity_by_direction", {
      p_user_id: userId,
      p_start: dateRange.start,
      p_end: dateRange.end,
    } as never),
    sb.rpc("report_activity_engaged_contacts", {
      p_user_id: userId,
      p_start: dateRange.start,
      p_end: dateRange.end,
      p_limit: 10,
    } as never),
    sb.rpc("report_activity_by_sentiment", {
      p_user_id: userId,
      p_start: dateRange.start,
      p_end: dateRange.end,
    } as never),
    sb.rpc("report_activity_weekly_trend", {
      p_user_id: userId,
    } as never),
  ]);

  if (byTypeResult.error) throw byTypeResult.error;
  if (byDirectionResult.error) throw byDirectionResult.error;
  if (engagedResult.error) throw engagedResult.error;
  if (sentimentResult.error) throw sentimentResult.error;
  if (trendResult.error) throw trendResult.error;

  const byType = ((byTypeResult.data ?? []) as Array<Record<string, unknown>>).map(
    (r) => ({
      type: String(r.type ?? ""),
      count: parseInt(String(r.count ?? "0"), 10),
    }),
  );
  const totalActivities = byType.reduce((sum, r) => sum + r.count, 0);

  const byDirection = (
    (byDirectionResult.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    direction: String(r.direction ?? ""),
    count: parseInt(String(r.count ?? "0"), 10),
  }));

  const engagedContacts = (engagedResult.data ?? []) as Array<
    Record<string, unknown>
  >;

  const bySentiment = (
    (sentimentResult.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    sentiment: String(r.sentiment ?? ""),
    count: parseInt(String(r.count ?? "0"), 10),
  }));

  const weeklyTrend = (
    (trendResult.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    week: String(r.week ?? ""),
    count: parseInt(String(r.count ?? "0"), 10),
  }));

  return [
    {
      title: "Activity Summary",
      metrics: {
        "Total Activities": totalActivities,
        ...Object.fromEntries(
          byType.map((r) => [`${r.type} count`, r.count]),
        ),
      },
    },
    {
      title: "Activity Direction",
      metrics: Object.fromEntries(byDirection.map((r) => [r.direction, r.count])),
    },
    {
      title: "Sentiment Breakdown",
      metrics: Object.fromEntries(
        bySentiment.map((r) => [r.sentiment, r.count]),
      ),
    },
    {
      title: "Most Engaged Contacts",
      metrics: {
        "Top Contacts Count": engagedContacts.length,
      },
      details: engagedContacts,
    },
    {
      title: "Weekly Activity Trend",
      metrics: {
        "Weeks Tracked": weeklyTrend.length,
      },
      details: weeklyTrend as unknown as Array<Record<string, unknown>>,
    },
  ];
}

// ============================================================================
// Contacts Report
// ============================================================================

async function generateContactsReport(
  userId: string,
  dateRange: { start: string; end: string },
): Promise<ReportSection[]> {
  const sb = supabaseAdmin();

  const [byStageResult, newCountResult, coldResult, bySourceResult] =
    await Promise.all([
      sb.rpc("report_contacts_by_lifecycle_stage", {
        p_user_id: userId,
      } as never),
      sb.rpc("report_contacts_new_count", {
        p_user_id: userId,
        p_start: dateRange.start,
        p_end: dateRange.end,
      } as never),
      sb.rpc("report_contacts_cold", {
        p_user_id: userId,
        p_limit: 20,
      } as never),
      sb.rpc("report_contacts_by_source", {
        p_user_id: userId,
      } as never),
    ]);

  if (byStageResult.error) throw byStageResult.error;
  if (newCountResult.error) throw newCountResult.error;
  if (coldResult.error) throw coldResult.error;
  if (bySourceResult.error) throw bySourceResult.error;

  const byStage = (
    (byStageResult.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    lifecycle_stage:
      r.lifecycle_stage == null ? null : String(r.lifecycle_stage),
    count: parseInt(String(r.count ?? "0"), 10),
  }));
  const totalContacts = byStage.reduce((sum, r) => sum + r.count, 0);

  const newContacts = parseInt(String(newCountResult.data ?? "0"), 10);

  const coldContacts = (coldResult.data ?? []) as Array<Record<string, unknown>>;

  const bySource = (
    (bySourceResult.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    source: String(r.source ?? "unknown"),
    count: parseInt(String(r.count ?? "0"), 10),
  }));

  return [
    {
      title: "Contact Overview",
      metrics: {
        "Total Contacts": totalContacts,
        "New Contacts (Period)": newContacts,
        "Cold Contacts (30+ days)": coldContacts.length,
      },
    },
    {
      title: "Contacts by Lifecycle Stage",
      metrics: Object.fromEntries(
        byStage.map((r) => [r.lifecycle_stage ?? "unset", r.count]),
      ),
    },
    {
      title: "Contacts by Source",
      metrics: Object.fromEntries(bySource.map((r) => [r.source, r.count])),
    },
    {
      title: "Cold Contacts (30+ days no activity)",
      metrics: {
        "Cold Contact Count": coldContacts.length,
      },
      details: coldContacts,
    },
  ];
}

// ============================================================================
// Revenue Report
// ============================================================================

async function generateRevenueReport(
  userId: string,
  _dateRange: { start: string; end: string },
): Promise<ReportSection[]> {
  const sb = supabaseAdmin();

  let revenueSummary: {
    totalMrr: number;
    payingCustomers: number;
    recentChurnEvents: number;
    recentExpansionEvents: number;
  };

  try {
    revenueSummary = await getRevenueSummary(userId);
  } catch {
    revenueSummary = {
      totalMrr: 0,
      payingCustomers: 0,
      recentChurnEvents: 0,
      recentExpansionEvents: 0,
    };
  }

  const [topMrrResult, closedWonResult] = await Promise.all([
    sb.rpc("report_revenue_top_mrr_companies", {
      p_user_id: userId,
      p_limit: 10,
    } as never),
    sb.rpc("report_revenue_closed_won", {
      p_user_id: userId,
    } as never),
  ]);

  if (topMrrResult.error) throw topMrrResult.error;
  if (closedWonResult.error) throw closedWonResult.error;

  const topMrrCompanies = (topMrrResult.data ?? []) as Array<
    Record<string, unknown>
  >;
  const closedWonRows = (closedWonResult.data ?? []) as Array<
    Record<string, unknown>
  >;
  const closedWonRow = closedWonRows[0];

  const churnDenominator =
    revenueSummary.payingCustomers + revenueSummary.recentChurnEvents;
  const churnRate =
    churnDenominator > 0
      ? Math.round(
          (revenueSummary.recentChurnEvents / churnDenominator) * 100,
        )
      : 0;

  const stripeConnected =
    revenueSummary.totalMrr > 0 || revenueSummary.payingCustomers > 0;

  const sections: ReportSection[] = [
    {
      title: "Revenue Overview",
      metrics: {
        "Stripe Connected": stripeConnected ? "Yes" : "No",
        "Monthly Recurring Revenue (MRR)": `$${revenueSummary.totalMrr.toFixed(2)}`,
        "Annual Run Rate": `$${(revenueSummary.totalMrr * 12).toFixed(2)}`,
        "Paying Customers": revenueSummary.payingCustomers,
      },
    },
    {
      title: "Customer Health",
      metrics: {
        "Churn Events (30 days)": revenueSummary.recentChurnEvents,
        "Expansion Events (30 days)": revenueSummary.recentExpansionEvents,
        "Churn Rate (30 days)": `${churnRate}%`,
      },
    },
    {
      title: "Closed-Won Deals",
      metrics: {
        "Total Closed-Won Deals": parseInt(
          String(closedWonRow?.deal_count ?? "0"),
          10,
        ),
        "Total Closed-Won Value": `$${parseFloat(
          String(closedWonRow?.total_value ?? "0"),
        ).toFixed(2)}`,
      },
    },
  ];

  if (topMrrCompanies.length > 0) {
    sections.push({
      title: "Top Revenue Customers",
      metrics: {
        "Customers Listed": topMrrCompanies.length,
      },
      details: topMrrCompanies,
    });
  }

  if (!stripeConnected) {
    sections.push({
      title: "Note",
      metrics: {
        Info: "Stripe integration is not connected. Revenue metrics are based on deal data only. Connect Stripe for real-time MRR tracking.",
      },
    });
  }

  return sections;
}

// ============================================================================
// Custom Report
// ============================================================================

async function generateCustomReport(
  userId: string,
  dateRange: { start: string; end: string },
  customQuery: string,
): Promise<ReportSection[]> {
  if (!customQuery) {
    return [
      {
        title: "Error",
        metrics: {
          message: "A custom_query parameter is required for custom reports.",
        },
      },
    ];
  }

  const sb = supabaseAdmin();

  const [pipelineSummary, activitiesResult, contactsStageResult] =
    await Promise.all([
      storage.getPipelineSummary(userId),
      sb.rpc("report_activity_by_type", {
        p_user_id: userId,
        p_start: dateRange.start,
        p_end: dateRange.end,
      } as never),
      sb.rpc("report_contacts_by_lifecycle_stage", {
        p_user_id: userId,
      } as never),
    ]);

  if (activitiesResult.error) throw activitiesResult.error;
  if (contactsStageResult.error) throw contactsStageResult.error;

  const recentActivities = (
    (activitiesResult.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    type: String(r.type ?? ""),
    count: parseInt(String(r.count ?? "0"), 10),
  }));
  const contactsByStage = (
    (contactsStageResult.data ?? []) as Array<Record<string, unknown>>
  ).map((r) => ({
    lifecycle_stage:
      r.lifecycle_stage == null ? null : String(r.lifecycle_stage),
    count: parseInt(String(r.count ?? "0"), 10),
  }));

  let revenueSummary: {
    totalMrr: number;
    payingCustomers: number;
    recentChurnEvents: number;
    recentExpansionEvents: number;
  } | null;
  try {
    revenueSummary = await getRevenueSummary(userId);
  } catch {
    revenueSummary = null;
  }

  const sections: ReportSection[] = [
    {
      title: "Custom Query",
      metrics: { query: customQuery },
    },
    {
      title: "Pipeline Data",
      metrics: {
        "Total Stages": pipelineSummary.length,
        ...Object.fromEntries(
          pipelineSummary.map((s) => [
            s.stage,
            `${s.count} deals ($${parseFloat(s.totalValue).toFixed(2)})`,
          ]),
        ),
      },
    },
    {
      title: "Activity Data (Period)",
      metrics: Object.fromEntries(
        recentActivities.map((r) => [r.type, r.count]),
      ),
    },
    {
      title: "Contacts by Lifecycle Stage",
      metrics: Object.fromEntries(
        contactsByStage.map((r) => [r.lifecycle_stage ?? "unset", r.count]),
      ),
    },
  ];

  if (revenueSummary) {
    sections.push({
      title: "Revenue Data",
      metrics: {
        "Monthly Recurring Revenue": `$${revenueSummary.totalMrr.toFixed(2)}`,
        "Paying Customers": revenueSummary.payingCustomers,
        "Churn Events (30 days)": revenueSummary.recentChurnEvents,
        "Expansion Events (30 days)": revenueSummary.recentExpansionEvents,
      },
    });
  }

  return sections;
}

// ============================================================================
// Helpers
// ============================================================================

function resolveDateRange(params: {
  dateRangeStart?: string;
  dateRangeEnd?: string;
}): { start: string; end: string } {
  const endDate = params.dateRangeEnd
    ? new Date(params.dateRangeEnd)
    : new Date();
  const startDate = params.dateRangeStart
    ? new Date(params.dateRangeStart)
    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  if (isNaN(endDate.getTime()) || isNaN(startDate.getTime())) {
    throw new Error(
      "Invalid date format. Use ISO 8601 (e.g., 2026-03-01T00:00:00Z).",
    );
  }

  return { start: startDate.toISOString(), end: endDate.toISOString() };
}

function generateReportId(type: string): string {
  // Cloudflare Workers expose crypto.randomUUID(); we stitch it together with
  // the type + timestamp so log lines stay human-scannable.
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(16).slice(2, 14);
  return `report_${type}_${Date.now()}_${rand}`;
}
