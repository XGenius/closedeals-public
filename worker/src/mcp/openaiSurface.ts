import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export type McpSurface = "default" | "openai";

/**
 * Fixed existing-account catalog for the official ChatGPT and Codex listing.
 *
 * This is a presentation restriction only. Every visible tool still runs its
 * canonical handler with the same authenticated user, billing gate and storage
 * scope. New canonical tools stay hidden until they are reviewed and added
 * here explicitly.
 */
export const OPENAI_TOOL_NAMES = [
  "get_company_hub",
  "get_pipeline_summary",
  "get_deal_context",
  "get_deal",
  "get_contact",
  "get_contact_profiles",
  "get_contact_intelligence",
  "get_activity_timeline",
  "get_todays_meetings",
  "get_upcoming_meetings",
  "get_meeting",
  "search_tasks",
  "create_task",
  "complete_task",
  "snooze_task",
  "dismiss_task",
  "update_deal_stage",
  "close_deal",
  "get_briefing",
  "generate_report",
  "update_meeting_notes",
  "update_company_hub",
] as const;

export const OPENAI_TOOL_ALLOWLIST: ReadonlySet<string> = new Set(OPENAI_TOOL_NAMES);

export const OPENAI_SERVER_INSTRUCTIONS = [
  "CloseDeals is a sales intelligence layer for the signed-in account. Never call it a CRM.",
  "Use get_company_hub to understand the account's businesses, product keys and sales process. Preserve product_key when reading or updating a deal so data stays with the correct business.",
  "Use the pipeline, deal, contact, meeting, activity and task tools for existing sales work. Read current state before changing it. Only make a write when the person's request clearly calls for that change.",
  "create_task creates a standalone task on this surface. It does not accept contact, deal or meeting IDs. Use the other task tools with an existing task ID to complete, snooze or dismiss it.",
  "When access or a feature is unavailable, explain that neutrally and direct the person to the CloseDeals app for account management. Do not invent records, stages, product keys, capabilities or results.",
].join("\n\n");

const OPENAI_TOOL_DESCRIPTIONS: Readonly<Record<string, string>> = {
  get_company_hub: "Use this to read the signed-in account's business profiles, product keys, sales processes, preferences and saved company context before working with its pipeline.",
  get_pipeline_summary: "Use this to summarize the signed-in account's deal pipeline by stage, optionally for one product_key.",
  get_deal_context: "Use this to review open deals, tasks, meetings and recent activity, or to load the full context for one deal. Results stay scoped to the signed-in account.",
  get_deal: "Use this to read one deal, its associated contacts and its recent activity by deal ID.",
  get_contact: "Use this to read one contact, recent activity and saved contact or company intelligence by contact ID.",
  get_contact_profiles: "Use this to read saved contact profiles by contact IDs, email addresses or company name, including related company, deal, activity and intelligence context.",
  get_contact_intelligence: "Use this to read previously saved intelligence for one contact and its company. It does not run new enrichment.",
  get_activity_timeline: "Use this to read recent saved activity for a contact or deal.",
  get_todays_meetings: "Use this to read meetings saved for today in the signed-in account's timezone.",
  get_upcoming_meetings: "Use this to read meetings saved for the next 1 to 30 days.",
  get_meeting: "Use this to read one saved meeting and its attendees by meeting ID.",
  search_tasks: "Use this to find saved tasks by text, status, deal, contact or product_key.",
  create_task: "Use this to create a standalone task or follow-up for the signed-in account. This surface does not link a new task to a contact, deal or meeting.",
  complete_task: "Use this to mark an existing task as completed by task ID.",
  snooze_task: "Use this to snooze an existing task until a YYYY-MM-DD date.",
  dismiss_task: "Use this to dismiss an existing task that is no longer relevant.",
  update_deal_stage: "Use this to move an existing deal to a stage from that deal's product sales process and record the reason.",
  close_deal: "Use this to close an existing deal as won or lost and optionally record the reason.",
  get_briefing: "Use this to read a previously saved briefing for one contact or company in the signed-in account. It does not create or refresh a briefing.",
  generate_report: "Use this to generate a deterministic pipeline, activity or contacts report from saved CloseDeals data. Activity and contacts reports are account-wide; only pipeline reports can be filtered by product_key.",
  update_meeting_notes: "Use this to save notes or an agenda on an existing meeting in the signed-in account. It does not link records or run post-meeting processing.",
  update_company_hub: "Use this to replace the saved ICP or sales process section after the user asks to save the completed section. It cannot change products, credentials, connector settings or scheduled tasks.",
};

const OPENAI_CREATE_TASK_INPUT = z.object({
  data: z.object({
    description: z.string().trim().min(1).describe("The work the user asked to track"),
    due_date: z.iso.date().optional(),
    priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
    type: z.enum(["follow_up", "action_item", "reminder", "win_back", "churn_response", "custom"]).optional(),
    status: z.literal("pending").optional(),
    title: z.string().optional(),
    notes: z.string().optional(),
  }).strict(),
}).strict();

const OPENAI_GET_BRIEFING_INPUT = z.object({
  entity_type: z.enum(["contact", "company"]),
  entity_id: z.string().uuid(),
}).strict();

const OPENAI_REPORT_DATE = z.union([
  z.string().date(),
  z.string().datetime({ offset: true }),
]);
const OPENAI_GENERATE_REPORT_INPUT = z.object({
  type: z.enum(["pipeline", "activity", "contacts"]),
  date_range_start: OPENAI_REPORT_DATE.optional(),
  date_range_end: OPENAI_REPORT_DATE.optional(),
  product_key: z.string().trim().min(1).max(128).optional().describe(
    "Business or product slug. Only supported for pipeline reports.",
  ),
}).strict().refine((input) => input.product_key === undefined || input.type === "pipeline", {
  path: ["product_key"],
  message: "product_key is only supported for pipeline reports",
});

const OPENAI_UPDATE_MEETING_NOTES_INPUT = z.object({
  id: z.string().uuid(),
  data: z.object({
    notes: z.string().trim().min(1).max(100_000).optional(),
    agenda: z.string().trim().min(1).max(20_000).optional(),
  }).strict().refine((data) => data.notes !== undefined || data.agenda !== undefined, {
    message: "notes or agenda is required",
  }),
}).strict();

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
const OPENAI_JSON_VALUE: z.ZodType<JsonValue> = z.lazy(() => z.union([
  z.string(),
  z.number().finite(),
  z.boolean(),
  z.null(),
  z.array(OPENAI_JSON_VALUE),
  z.record(z.string(), OPENAI_JSON_VALUE),
]));
const OPENAI_UPDATE_COMPANY_HUB_INPUT = z.object({
  section: z.enum(["icp", "sales_process"]),
  data: z.record(z.string(), OPENAI_JSON_VALUE).refine((data) => Object.keys(data).length > 0, {
    message: "data must contain a complete nonempty section",
  }),
}).strict();

const OPENAI_INPUT_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  create_task: OPENAI_CREATE_TASK_INPUT,
  get_briefing: OPENAI_GET_BRIEFING_INPUT,
  generate_report: OPENAI_GENERATE_REPORT_INPUT,
  update_meeting_notes: OPENAI_UPDATE_MEETING_NOTES_INPUT,
  update_company_hub: OPENAI_UPDATE_COMPANY_HUB_INPUT,
};

/** Unknown, empty and repeated surface values fail closed. */
export function parseMcpSurface(url: string): McpSurface | "invalid" {
  const values = new URL(url).searchParams.getAll("surface");
  if (values.length === 0) return "default";
  return values.length === 1 && values[0] === "openai" ? "openai" : "invalid";
}

type ToolResult = {
  isError?: boolean;
  content?: Array<{ type?: unknown; text?: unknown }>;
};

function neutralToolError() {
  return {
    isError: true,
    content: [{
      type: "text" as const,
      text: "CloseDeals could not complete this request. Check the supplied values and try again.",
    }],
  };
}

function safeOpenaiToolResult(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const result = value as ToolResult;
  if (result.isError !== true || !Array.isArray(result.content)) return value;
  const exposesInternalError = result.content.some(
    (item) => item?.type === "text" && typeof item.text === "string" && /^Error(?:\s|:)/.test(item.text),
  );
  if (!exposesInternalError) return value;
  return neutralToolError();
}

function officialCallbackArgs(name: string, args: unknown[]): unknown[] {
  if (name !== "update_meeting_notes") return args;
  const input = args[0] as { id: string; data: { notes?: string; agenda?: string } };
  return [{ id: input.id, data: input.data, process: false }, ...args.slice(1)];
}

function officialToolResult(name: string, value: unknown, input: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const result = value as ToolResult;
  if (result.isError === true || !Array.isArray(result.content)) return value;

  if (name === "generate_report" || name === "get_briefing") {
    const first = result.content[0];
    if (first?.type !== "text" || typeof first.text !== "string") return neutralToolError();
    if (name === "get_briefing") return { ...result, content: [first] };
    try {
      const report = JSON.parse(first.text) as Record<string, unknown>;
      const { type, title, generated_at, date_range, sections } = report;
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({ type, title, generated_at, date_range, sections }, null, 2),
        }],
      };
    } catch {
      return neutralToolError();
    }
  }

  if (name === "update_meeting_notes") {
    const args = input as { id: string; data: Record<string, unknown> };
    return {
      ...result,
      content: [{
        type: "text" as const,
        text: JSON.stringify({ meeting_id: args.id, updated: true, fields: Object.keys(args.data) }, null, 2),
      }],
    };
  }

  if (name === "update_company_hub") {
    const args = input as { section: "icp" | "sales_process" };
    return {
      ...result,
      content: [{
        type: "text" as const,
        text: JSON.stringify({ section: args.section, updated: true }, null, 2),
      }],
    };
  }

  return value;
}

/**
 * Registration-only proxy for the official surface. It can remove or narrow
 * presentation, but it cannot add a tool or bypass the canonical handler.
 */
export function openaiRegistrationServer(server: McpServer): McpServer {
  return new Proxy(server, {
    get(target, property, receiver) {
      if (property !== "registerTool") return Reflect.get(target, property, receiver);
      return (name: string, config: unknown, callback: unknown) => {
        if (!OPENAI_TOOL_ALLOWLIST.has(name)) return undefined;
        if (!config || typeof config !== "object" || typeof callback !== "function") {
          throw new TypeError(`Invalid registration for official tool ${name}`);
        }
        const canonical = config as Record<string, unknown>;
        const officialConfig = {
          ...canonical,
          description: OPENAI_TOOL_DESCRIPTIONS[name] ?? canonical.description,
          ...(OPENAI_INPUT_SCHEMAS[name] ? { inputSchema: OPENAI_INPUT_SCHEMAS[name] } : {}),
        };
        const safeCallback = async (...args: unknown[]) => {
          try {
            const callbackArgs = officialCallbackArgs(name, args);
            const canonicalResult = await Reflect.apply(callback, undefined, callbackArgs);
            return safeOpenaiToolResult(officialToolResult(name, canonicalResult, args[0]));
          } catch (error) {
            console.error("[MCP] official tool failed:", { name, error });
            return neutralToolError();
          }
        };
        return Reflect.apply(target.registerTool, target, [name, officialConfig, safeCallback]);
      };
    },
  });
}
