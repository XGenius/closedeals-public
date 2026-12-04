/**
 * MCP Tools: Reports
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { generateReport } from "../../services/reportGenerator";
import { artifactPresentationNote } from "../presentation/artifactStyle";

export function registerReportTools(server: McpServer, userId: string) {
  server.registerTool(
    "generate_report",
    {
      title: "Generate Report",
      annotations: { title: "Generate Report", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Generate a structured sales report. " +
        "Supports pipeline (deals by stage, win rate, stale deals), " +
        "activity (engagement metrics, sentiment, trends), " +
        "contacts (lifecycle stages, cold contacts, growth), " +
        "revenue (MRR, churn, expansion, requires Stripe), " +
        "and custom (natural language query). " +
        "Returns raw structured data with sections and metrics. Claude provides the analysis and commentary.",
      inputSchema: z.object({
        type: z
          .enum(["pipeline", "activity", "contacts", "revenue", "custom"])
          .describe("Type of report to generate"),
        date_range_start: z.string().optional().describe("Start of date range (ISO 8601). Defaults to 30 days ago."),
        date_range_end: z.string().optional().describe("End of date range (ISO 8601). Defaults to now."),
        custom_query: z.string().optional().describe("Natural language query for custom reports (required when type is 'custom')"),
        product_key: z.string().optional().describe("Filter report data by product/business slug. Omit for cross-product report."),
      }),
    },
    async (args) => {
      try {
        if (args.type === "custom" && !args.custom_query) {
          return {
            content: [{ type: "text" as const, text: "Error: custom_query parameter is required when type is 'custom'" }],
            isError: true,
          };
        }

        const report = await generateReport(userId, args.type, {
          dateRangeStart: args.date_range_start,
          dateRangeEnd: args.date_range_end,
          customQuery: args.custom_query,
          productKey: args.product_key,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  report_id: report.id,
                  type: report.type,
                  title: report.title,
                  generated_at: report.generatedAt,
                  date_range: report.dateRange,
                  sections: report.sections,
                  export_urls: {
                    csv: `/api/reports/${report.id}/csv`,
                    pdf: `/api/reports/${report.id}/pdf`,
                  },
                },
                null,
                2
              ),
            },
            { type: "text" as const, text: artifactPresentationNote("report") },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error generating report: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );
}
