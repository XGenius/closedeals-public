/**
 * MCP Tools: Follow-up automation
 *
 * CloseDeals persists the user's follow-up settings and decides which people
 * are due, within the caps the user set. The user's Claude writes the message
 * and delivers it through the Gmail connector (as a draft or sent, per mode),
 * then reports the outcome with record_follow_up_action.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { FOLLOW_UP_SCHEDULED_TASK_PROMPT } from "../skills/followUps";
import {
  normalizeFollowUpSettings,
  selectFollowUps,
  startOfLocalDay,
  suggestRunTimes,
  type FollowUpSettings,
} from "../../services/followUpAutomation";
import { isClosedStage } from "../../services/dealStage";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24h)");
const MAX_LOOKUPS = 60;

function ok(payload: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] };
}

function fail(message: string) {
  return { content: [{ type: "text" as const, text: `Error: ${message}` }], isError: true };
}

function modeGuidance(settings: FollowUpSettings): string {
  if (settings.mode === "send") {
    return (
      "Mode is send. For each candidate, write the message, send it through the loaded Gmail send action " +
      "(threaded with the candidate's thread_id when present), then call record_follow_up_action with action sent. " +
      "If the send is refused or needs approval that is not given, create a draft instead and record drafted."
    );
  }
  return (
    "Mode is draft. For each candidate, write the message and save it as a Gmail draft (threaded with the " +
    "candidate's thread_id when present), then call record_follow_up_action with action drafted. Never send."
  );
}

function scheduleFor(settings: FollowUpSettings) {
  return {
    runs_per_day: settings.runs_per_day,
    suggested_run_times: suggestRunTimes(settings),
    note:
      "Claude routines run at most once per hour, and each plan has a daily run allowance shared with the " +
      "user's other routines. Fewer, evenly spaced runs are fine.",
  };
}

export function registerFollowUpTools(server: McpServer, userId: string) {
  server.registerTool(
    "set_follow_up_automation",
    {
      title: "Set Follow-Up Automation",
      annotations: { title: "Set Follow-Up Automation", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Save how automated prospect follow-ups and replies behave: off, draft (Gmail drafts for review), or send " +
        "(sent directly). Sets the per-run and per-day caps, quiet spacing between touches, and the run schedule. " +
        "Send mode requires confirm_send true, which the user must have said yes to. Call with no fields to read the current settings.",
      inputSchema: z.object({
        mode: z.enum(["off", "draft", "send"]).optional().describe("off, draft (default when enabling) or send"),
        confirm_send: z
          .boolean()
          .optional()
          .describe("Set true only after the user explicitly agreed that emails go out without their review"),
        max_per_run: z.number().int().min(1).max(25).optional().describe("Most messages handled in one run"),
        max_per_day: z.number().int().min(1).max(100).optional().describe("Most messages handled in a day (user timezone)"),
        runs_per_day: z.number().int().min(1).max(24).optional().describe("How many scheduled runs per day"),
        active_start: hhmm.optional().describe("First run of the day, HH:MM in the user's timezone"),
        active_end: hhmm.optional().describe("Last run of the day, HH:MM in the user's timezone"),
        follow_up_after_days: z.number().int().min(1).max(60).optional().describe("Days of silence before a follow-up is due"),
        min_days_between_touches: z.number().int().min(0).max(30).optional().describe("Minimum days between automated messages to the same person"),
        max_follow_ups_per_contact: z.number().int().min(1).max(10).optional().describe("Unanswered follow-ups to a person before the automation stops"),
        handle_replies: z.boolean().optional().describe("Also answer prospects who wrote last"),
      }),
    },
    async (args) => {
      try {
        const profile = await storage.getUserProfile(userId);
        const current = normalizeFollowUpSettings(profile?.scheduledTaskPreferences);
        const { confirm_send, ...fields } = args;
        const changes = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));

        if (Object.keys(changes).length === 0 && confirm_send === undefined) {
          return ok({ settings: current, schedule: scheduleFor(current), scheduled_task_prompt: FOLLOW_UP_SCHEDULED_TASK_PROMPT });
        }

        if (args.mode === "send" && confirm_send !== true) {
          return fail(
            "Send mode needs the user's explicit yes that follow-ups go out without review. Ask them, then call again with confirm_send true.",
          );
        }

        const patch: Record<string, unknown> = { ...changes, updated_at: new Date().toISOString() };
        if (args.mode === "send") patch.send_confirmed_at = new Date().toISOString();
        if (args.mode === "draft" || args.mode === "off") patch.send_confirmed_at = null;

        const updated = await storage.mergeScheduledTaskPreferences(userId, { follow_up_automation: patch });
        const settings = normalizeFollowUpSettings(updated.scheduledTaskPreferences);
        return ok({ settings, schedule: scheduleFor(settings), scheduled_task_prompt: FOLLOW_UP_SCHEDULED_TASK_PROMPT });
      } catch (err) {
        return fail(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "get_follow_up_queue",
    {
      title: "Get Follow-Up Queue",
      annotations: { title: "Get Follow-Up Queue", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "List the prospects who are due a follow-up or a reply right now, already limited by the user's caps for this run " +
        "and day, spacing between touches, and unanswered-follow-up limit. Returns the user's mode and how to deliver each message. " +
        "Work only the candidates returned.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const profile = await storage.getUserProfile(userId);
        const settings = normalizeFollowUpSettings(profile?.scheduledTaskPreferences);
        if (settings.mode === "off") {
          return ok({
            mode: "off",
            candidates: [],
            message: "Follow-up automation is off. Use set_follow_up_automation to turn it on in draft or send mode.",
          });
        }

        const timeZone = profile?.timezone ?? "UTC";
        const now = new Date();
        const activities = await storage.listFollowUpSourceActivities(userId);
        const queue = selectFollowUps({
          activities: activities.map((a) => ({
            contactId: a.contactId as string | null,
            dealId: a.dealId as string | null,
            occurredAt: a.occurredAt as Date | string,
            data: (a.data ?? {}) as Record<string, unknown>,
          })),
          settings,
          now,
          timeZone,
        });

        const exclusions = await storage.getEmailExclusions(userId);
        const excludedEmails = new Set(exclusions.map((e) => e.email?.toLowerCase()).filter(Boolean));
        const excludedDomains = new Set(exclusions.map((e) => e.domain?.toLowerCase()).filter(Boolean));

        const candidates: Array<Record<string, unknown>> = [];
        let lookups = 0;
        for (const c of queue.candidates) {
          if (candidates.length >= queue.runLimit || lookups >= MAX_LOOKUPS) break;
          lookups++;
          const contact = await storage.getContact(c.contactId, userId);
          if (!contact) continue;
          const contactData = contact.data as Record<string, unknown>;
          const email = typeof contactData.email === "string" ? contactData.email.toLowerCase() : null;
          if (!email) continue;
          if (excludedEmails.has(email) || excludedDomains.has(email.split("@")[1] ?? "")) continue;

          let deal: { id: string; name: unknown; stage: unknown } | null = null;
          if (c.dealId) {
            const d = await storage.getDeal(c.dealId, userId);
            const dData = (d?.data ?? {}) as Record<string, unknown>;
            if (d && isClosedStage(dData.stage)) continue;
            if (d) deal = { id: d.id, name: dData.name, stage: dData.stage };
          }

          candidates.push({
            contact_id: c.contactId,
            name: contactData.name ?? null,
            email,
            kind: c.kind,
            days_since: c.daysSince,
            last_subject: c.lastSubject,
            thread_id: c.threadId,
            follow_ups_since_last_reply: c.followUpsSinceLastReply,
            deal,
          });
        }

        return ok({
          mode: settings.mode,
          instructions: modeGuidance(settings),
          limits: {
            max_per_run: settings.max_per_run,
            max_per_day: settings.max_per_day,
            actions_today: queue.actionsToday,
            remaining_today: queue.remainingToday,
            this_run: queue.runLimit,
          },
          candidates,
          skipped: queue.skipped.slice(0, 20),
        });
      } catch (err) {
        return fail(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "record_follow_up_action",
    {
      title: "Record Follow-Up Action",
      annotations: { title: "Record Follow-Up Action", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Record what happened for one candidate from get_follow_up_queue: a Gmail draft was saved (drafted), the message " +
        "was sent (sent), or it was passed over (skipped, with a reason). This is what enforces the daily cap and spacing, " +
        "so call it once per candidate right after acting. Sent is only accepted in send mode.",
      inputSchema: z.object({
        contact_id: z.string().describe("Contact the message was for"),
        deal_id: z.string().optional(),
        action: z.enum(["drafted", "sent", "skipped"]),
        kind: z.enum(["follow_up", "reply"]).describe("Whether this nudged a quiet thread or answered an inbound message"),
        subject: z.string().optional(),
        body_preview: z.string().max(2000).optional().describe("The message text, or the first part of it"),
        thread_id: z.string().optional(),
        draft_id: z.string().optional().describe("Gmail draft id when drafted"),
        message_id: z.string().optional().describe("Gmail message id when sent"),
        source_provider: z.string().optional(),
        reason: z.string().max(500).optional().describe("Why it was skipped"),
      }),
    },
    async (args) => {
      try {
        const profile = await storage.getUserProfile(userId);
        const settings = normalizeFollowUpSettings(profile?.scheduledTaskPreferences);
        if (settings.mode === "off") return fail("Follow-up automation is off, nothing to record.");
        if (args.action === "sent" && settings.mode !== "send") {
          return fail("Send mode is not enabled. Save a draft and record drafted instead.");
        }

        const contact = await storage.getContact(args.contact_id, userId);
        if (!contact) return fail(`Contact ${args.contact_id} not found`);
        if (args.deal_id && !(await storage.getDeal(args.deal_id, userId))) {
          return fail(`Deal ${args.deal_id} not found`);
        }

        const occurredAt = new Date();
        const activity = await storage.createActivity({
          userId,
          contactId: args.contact_id,
          dealId: args.deal_id ?? null,
          data: {
            type: "follow_up_automation",
            action: args.action,
            kind: args.kind,
            mode: settings.mode,
            direction: "outbound",
            ...(args.subject ? { subject: args.subject } : {}),
            ...(args.body_preview ? { content: args.body_preview } : {}),
            ...(args.thread_id ? { thread_id: args.thread_id } : {}),
            ...(args.draft_id ? { draft_id: args.draft_id } : {}),
            ...(args.message_id ? { message_id: args.message_id } : {}),
            ...(args.source_provider ? { source_provider: args.source_provider } : {}),
            ...(args.reason ? { reason: args.reason } : {}),
          },
          occurredAt,
        });

        if (args.action === "sent") {
          await storage.advanceContactLastActivity(args.contact_id, userId, occurredAt);
          if (args.deal_id) await storage.advanceDealLastActivity(args.deal_id, userId, occurredAt);
        }

        const dayStart = startOfLocalDay(occurredAt, profile?.timezone ?? "UTC");
        const today = (await storage.listFollowUpSourceActivities(userId, 2)).filter((a) => {
          const d = (a.data ?? {}) as Record<string, unknown>;
          return (
            d.type === "follow_up_automation" &&
            (d.action === "drafted" || d.action === "sent") &&
            new Date(a.occurredAt as Date | string).getTime() >= dayStart.getTime()
          );
        }).length;

        return ok({
          recorded: true,
          activity_id: activity.id,
          actions_today: today,
          remaining_today: Math.max(0, settings.max_per_day - today),
        });
      } catch (err) {
        return fail(err instanceof Error ? err.message : String(err));
      }
    },
  );
}
