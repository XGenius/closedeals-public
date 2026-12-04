/**
 * MCP Tools: Intelligence Briefings
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { artifactPresentationNote } from "../presentation/artifactStyle";

export function registerBriefingTools(server: McpServer, userId: string) {
  server.registerTool(
    "store_briefing",
    {
      title: "Store Briefing",
      annotations: { title: "Store Briefing", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Stores a synthesized intelligence briefing for a contact or company. " +
        "Upserts on (user_id, entity_type, entity_id) - calling this for an entity " +
        "that already has a briefing will overwrite it.\n\n" +
        "The agent determines the appropriate expires_in_days using adaptive expiry logic:\n" +
        "- Hot (7 days): Active deal in Activating/Engaged/Converted stage, meeting in next 7 days, or 3+ activities in last 14 days\n" +
        "- Warm (30 days): Active deal in Interested/Signed Up stage, activity in last 30 days, or tagged prospect with recent engagement\n" +
        "- Cool (60 days): No active deal but still a prospect, last activity 30-60 days ago, no upcoming meetings\n" +
        "- Cold (90 days): No activity beyond cold threshold, no active deal, no upcoming meetings",
      inputSchema: z.object({
        entity_type: z.enum(["contact", "company"]).describe("Type of entity this briefing is for"),
        entity_id: z.string().uuid().describe("UUID of the contact or company"),
        briefing: z.record(z.string(), z.any()).describe("The synthesized briefing as a flexible JSONB object"),
        expires_in_days: z
          .number()
          .nullable()
          .optional()
          .default(30)
          .describe("Days until this briefing expires (default 30). Agent determines via adaptive expiry logic."),
      }),
    },
    async (args) => {
      try {
        const days = args.expires_in_days ?? 30;
        const expiresAt = new Date(Date.now() + days * 86400000);
        const result = await storage.upsertBriefing(
          userId,
          args.entity_type,
          args.entity_id,
          args.briefing,
          expiresAt
        );
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  stored: true,
                  briefing_id: result.id,
                  generated_at: result.generatedAt,
                  expires_at: result.expiresAt,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_briefing",
    {
      title: "Get Briefing",
      annotations: { title: "Get Briefing", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Retrieves a stored intelligence briefing for a contact or company, with freshness metadata " +
        "(generated date and is_expired). Returns not found when no briefing exists. " +
        "A briefing covers a company summary, fit against each of the user's products, likely pain points, " +
        "objections with rebuttals, and sales guidance. New or refreshed briefings are built from " +
        "get_contact, enrich_company, get_company_hub, get_deal_context and get_contact_intelligence, " +
        "and saved with store_briefing, which sets the expiry.",
      inputSchema: z.object({
        entity_type: z.enum(["contact", "company"]).describe("Type of entity to retrieve briefing for"),
        entity_id: z.string().uuid().describe("UUID of the contact or company"),
      }),
    },
    async (args) => {
      try {
        const result = await storage.getBriefing(userId, args.entity_type, args.entity_id);
        if (!result) {
          return {
            content: [
              { type: "text" as const, text: JSON.stringify({ found: false }, null, 2) },
            ],
          };
        }

        const ageDays = Math.floor(
          (Date.now() - new Date(result.generatedAt).getTime()) / 86400000
        );
        const isExpired = result.expiresAt
          ? new Date() > new Date(result.expiresAt)
          : false;

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  found: true,
                  briefing: result.briefing,
                  generated_at: result.generatedAt,
                  expires_at: result.expiresAt,
                  age_days: ageDays,
                  is_expired: isExpired,
                },
                null,
                2
              ),
            },
            { type: "text" as const, text: artifactPresentationNote("account_brief") },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );
}
