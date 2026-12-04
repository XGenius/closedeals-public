/**
 * MCP Tools: Tasks
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";

function flattenTask(task: Record<string, unknown>) {
  const data = task.data as Record<string, unknown> | undefined;
  return {
    id: task.id,
    contactId: task.contactId,
    dealId: task.dealId,
    meetingId: task.meetingId,
    ...data,
    createdAt: task.createdAt,
  };
}

export function registerTaskTools(server: McpServer, userId: string) {
  server.registerTool(
    "create_task",
    {
      title: "Create Task",
      annotations: { title: "Create Task", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description: "Create a new task or follow-up",
      inputSchema: z.object({
        data: z.record(z.string(), z.unknown()).describe(
          "Task data as key-value pairs. Common fields: description (required), due_date (YYYY-MM-DD), " +
          "priority (low/normal/high/urgent), type (follow_up/action_item/reminder/win_back/churn_response/custom), " +
          "status (pending/completed/snoozed/dismissed), title, notes. Any additional fields are accepted."
        ),
        contact_id: z.string().optional().describe("Link to a contact"),
        deal_id: z.string().optional().describe("Link to a deal"),
        meeting_id: z.string().optional().describe("Link to a meeting"),
      }),
    },
    async (args) => {
      try {
        const taskData = args.data as Record<string, unknown>;
        if (!taskData.status) taskData.status = "pending";
        if (!taskData.priority) taskData.priority = "normal";
        if (!taskData.type) taskData.type = "custom";

        const task = await storage.createTask({
          userId,
          contactId: args.contact_id ?? null,
          dealId: args.deal_id ?? null,
          meetingId: args.meeting_id ?? null,
          data: taskData,
        });
        return { content: [{ type: "text" as const, text: JSON.stringify(flattenTask(task), null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "complete_task",
    {
      title: "Complete Task",
      annotations: { title: "Complete Task", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Mark a task as completed. Use it when a call, an email or the user shows the work is done, without waiting to be asked.",
      inputSchema: z.object({ id: z.string() }),
    },
    async (args) => {
      try {
        const task = await storage.completeTask(args.id, userId);
        return { content: [{ type: "text" as const, text: JSON.stringify(flattenTask(task), null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "snooze_task",
    {
      title: "Snooze Task",
      annotations: { title: "Snooze Task", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description: "Snooze a task until a later date",
      inputSchema: z.object({
        id: z.string(),
        until: z.string().describe("Snooze until this date (YYYY-MM-DD)"),
      }),
    },
    async (args) => {
      try {
        const task = await storage.snoozeTask(args.id, userId, args.until);
        return { content: [{ type: "text" as const, text: JSON.stringify(flattenTask(task), null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "dismiss_task",
    {
      title: "Dismiss Task",
      annotations: { title: "Dismiss Task", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Dismiss a task that is no longer relevant, such as one overtaken by events or a duplicate.",
      inputSchema: z.object({ id: z.string() }),
    },
    async (args) => {
      try {
        const task = await storage.dismissTask(args.id, userId);
        return { content: [{ type: "text" as const, text: JSON.stringify(flattenTask(task), null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "search_tasks",
    {
      title: "Search Tasks",
      annotations: { title: "Search Tasks", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Search tasks by description, or list them by status, deal or contact.",
      inputSchema: z.object({
        query: z.string().describe("Search query text (or empty string to list by status)"),
        status: z.enum(["pending", "completed", "snoozed", "dismissed"]).optional(),
        deal_id: z.string().optional().describe("Only tasks linked to this deal."),
        contact_id: z.string().optional().describe("Only tasks linked to this contact."),
        product_key: z
          .string()
          .optional()
          .describe("Filter tasks by product/business slug. Only returns tasks linked to deals with matching product_key. Tasks without a deal are excluded."),
        limit: z.number().int().min(1).max(50).optional().default(20),
      }),
    },
    async (args) => {
      try {
        let results;
        if (args.query.trim() && !args.deal_id && !args.contact_id) {
          results = await storage.searchTasks(userId, args.query, args.limit);
          if (args.status) {
            results = results.filter(
              (t) => (t.data as Record<string, unknown> | undefined)?.status === args.status,
            );
          }
        } else if (args.query.trim()) {
          // A text query combined with a deal or contact: list within the scope, then match text.
          const scoped = await storage.listTasks(userId, {
            status: args.status,
            dealId: args.deal_id,
            contactId: args.contact_id,
            limit: 50,
          });
          const needle = args.query.trim().toLowerCase();
          results = scoped
            .filter((t) => {
              const d = (t.data ?? {}) as Record<string, unknown>;
              return [d.description, d.title].some(
                (v) => typeof v === "string" && v.toLowerCase().includes(needle),
              );
            })
            .slice(0, args.limit);
        } else {
          results = await storage.listTasks(userId, {
            status: args.status,
            dealId: args.deal_id,
            contactId: args.contact_id,
            limit: args.limit,
          });
        }
        if (args.product_key) {
          const dealIds = [...new Set(results.filter((t) => t.dealId).map((t) => t.dealId as string))];
          const dealProductKeys = new Map<string, string>();
          for (const dealId of dealIds) {
            const deal = await storage.getDeal(dealId, userId);
            if (deal) {
              const dData = deal.data as Record<string, unknown>;
              if (dData.product_key) dealProductKeys.set(dealId, dData.product_key as string);
            }
          }
          results = results.filter((t) => {
            if (!t.dealId) return false;
            return dealProductKeys.get(t.dealId) === args.product_key;
          });
        }

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify(results.map((t) => flattenTask(t)), null, 2),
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
