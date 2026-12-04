/**
 * MCP Tools: Activities
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";

function flattenActivity(activity: Record<string, unknown>) {
  const data = activity.data as Record<string, unknown> | undefined;
  return {
    id: activity.id,
    contactId: activity.contactId,
    dealId: activity.dealId,
    meetingId: activity.meetingId,
    occurredAt: activity.occurredAt,
    ...data,
    createdAt: activity.createdAt,
  };
}

export function registerActivityTools(server: McpServer, userId: string) {
  server.registerTool(
    "log_activity",
    {
      title: "Log Activity",
      annotations: { title: "Log Activity", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description: "Log an activity (call, note, email, meeting, etc.)",
      inputSchema: z.object({
        data: z.record(z.string(), z.unknown()).describe(
          "Activity data as key-value pairs. Common fields: type (email/call/meeting/note/stage_change/lifecycle_change/system), " +
          "direction (inbound/outbound/internal), subject, content (email body, call notes, etc.), " +
          "summary (AI-generated), sentiment (positive/neutral/negative), thread_id, duration_minutes. " +
          "Any additional fields are accepted."
        ),
        contact_id: z.string().optional().describe("Link to a contact"),
        deal_id: z.string().optional().describe("Link to a deal"),
        meeting_id: z.string().optional().describe("Link to a meeting"),
        occurred_at: z.string().optional().describe("When the activity occurred (ISO 8601)"),
      }),
    },
    async (args) => {
      try {
        const activity = await storage.createActivity({
          userId,
          contactId: args.contact_id ?? null,
          dealId: args.deal_id ?? null,
          meetingId: args.meeting_id ?? null,
          data: args.data,
          occurredAt: args.occurred_at ? new Date(args.occurred_at) : new Date(),
        });

        if (args.contact_id) {
          await storage.updateContact(args.contact_id, userId, {
            lastActivityAt: activity.occurredAt,
          });
        }
        if (args.deal_id) {
          await storage.updateDeal(args.deal_id, userId, {
            lastActivityAt: activity.occurredAt,
          });
        }

        return { content: [{ type: "text" as const, text: JSON.stringify(flattenActivity(activity), null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_activity_timeline",
    {
      title: "Get Activity Timeline",
      annotations: { title: "Get Activity Timeline", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Get activity timeline for a contact or deal",
      inputSchema: z.object({
        contact_id: z.string().optional(),
        deal_id: z.string().optional(),
        limit: z.number().int().min(1).max(100).optional().default(20),
      }),
    },
    async (args) => {
      try {
        const timeline = await storage.getActivityTimeline(userId, {
          contactId: args.contact_id,
          dealId: args.deal_id,
          limit: args.limit,
        });
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify(timeline.map((a) => flattenActivity(a)), null, 2),
          }],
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
