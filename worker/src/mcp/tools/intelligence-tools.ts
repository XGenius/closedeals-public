/**
 * MCP Tools: Intelligence Actions
 *
 * Intelligence tools that ACCEPT raw data as parameters (calendar events,
 * emails from Cowork connectors) and RETURN structured analysis.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import {
  generateMorningBrief,
  type ExternalBriefData,
} from "../../services/briefGenerator";
import { processPostMeetingNotes } from "../../services/postMeetingProcessor";
import { meetingSearchWindow, parseMeetingDate, pickMeetingForNotes } from "../../services/meetingMatcher";
import { searchWithContext } from "../../services/hybridSearch";
import { assertEmailDealsExist, createEmailDealResolver } from "./import";
import { artifactPresentationNote } from "../presentation/artifactStyle";
import { collapseDuplicateActivities } from "../../storage/activities";
import { isClosedStage, isParkedDeal } from "../../services/dealStage";

type Contact = Record<string, unknown> & {
  id: string;
  companyId?: string | null;
  data?: Record<string, unknown>;
};

function flattenEntity(entity: Record<string, unknown>, extraKeys: string[] = []) {
  const data = entity.data as Record<string, unknown> | undefined;
  const result: Record<string, unknown> = { id: entity.id };
  for (const key of extraKeys) {
    if (entity[key] !== undefined) result[key] = entity[key];
  }
  if (data) Object.assign(result, data);
  return result;
}

const connectorCalendarEventSchema = z.object({
  title: z.string(),
  start: z.string().datetime({ offset: true }).describe("RFC 3339 start time with Z or a numeric timezone offset"),
  end: z.string().datetime({ offset: true }).describe("RFC 3339 end time with Z or a numeric timezone offset"),
  attendees: z.array(z.string()).optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  provider: z.string().optional().describe("Connector provider"),
  calendar_provider: z.string().optional().describe("Legacy alias for provider"),
  account_id: z.string().optional(),
  calendar_id: z.string().optional(),
  event_id: z.string().optional().describe("Opaque provider event ID"),
  calendar_event_uid: z.string().optional().describe("Stable provider event UID, such as Microsoft 365 iCalUId, when exposed"),
  occurrence_key: z.string().optional().describe("Occurrence identity for recurring events when exposed"),
  source_url: z.string().url().optional().describe("Connector-supplied URL only"),
  is_all_day: z.boolean().optional(),
  calendar_status: z.string().optional(),
  user_response_status: z.string().optional(),
  is_cancelled: z.boolean().optional(),
  is_internal_only: z.boolean().optional().describe("True when every attendee belongs to the user's organization; internal meetings remain in the agenda but do not trigger sales-contact creation"),
}).refine(({ start, end }) => new Date(end) > new Date(start), {
  message: "end must be later than start",
  path: ["end"],
});

const connectorQuerySourceSchema = z.object({
  provider: z.string().trim().min(1),
  account_id: z.string().optional(),
  query_status: z.enum(["complete", "partial", "unavailable", "failed"]),
  query_range_start: z.string().datetime({ offset: true }).optional(),
  query_range_end: z.string().datetime({ offset: true }).optional(),
  resources_queried: z.array(z.string()).optional(),
  resource_enumeration_complete: z.boolean().optional(),
  pagination_complete: z.boolean().optional(),
  full_reads_complete: z.boolean().optional(),
  items_found: z.number().int().nonnegative().optional(),
  items_supplied: z.number().int().nonnegative().optional(),
  error_code: z.string().optional(),
});

export function registerIntelligenceActionTools(server: McpServer, userId: string) {
  server.registerTool(
    "generate_morning_brief",
    {
      title: "Generate Morning Brief",
      annotations: { title: "Generate Morning Brief", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Generate a structured morning brief. Optionally accepts raw calendar events " +
        "and recent emails from Claude connectors to merge with sales data. Returns " +
        "structured brief with today, tomorrow, this_week, and horizon sections. " +
        "Calendar events and emails come from the user's own calendar and mail connectors, covering the half-open range from today at local 00:00 through the day after tomorrow at local 00:00. calendar_sources and email_sources carry a per-provider status ledger, and email_query_as_of is the time the email query ran. Internal-only timed meetings stay in the agenda and count while their sales prep is suppressed. Outlook isRead/is_read values are normalized to inverse is_unread. " +
        "When live calendar access is attempted, always set calendar_query_status. " +
        "Only complete makes an empty calendar authoritative; omitted, partial, unavailable, " +
        "and failed calendar data must not be presented as zero meetings.",
      inputSchema: z.object({
        calendar_events: z
          .array(connectorCalendarEventSchema)
          .optional(),
        calendar_query_status: z
          .enum(["complete", "partial", "unavailable", "failed"])
          .optional()
          .describe(
            "Completeness of the live calendar query. Set complete only after the connected calendar provider was successfully queried for the full requested time window. Missing means unverified, never a verified empty calendar.",
          ),
        calendar_sources: z.array(connectorQuerySourceSchema).optional()
          .describe(
            "One entry for every expected calendar provider/account; complete rows require full range, opaque resources_queried, " +
            "resource_enumeration_complete, pagination_complete, full_reads_complete, raw items_found, and normalized items_supplied. " +
            "items_supplied is the count of items this source contributed that the brief will actually RETAIN, not the number you passed: " +
            "cancelled, deleted, declined, and all-day events are dropped server-side, so do not count them. Counting them produces " +
            "source_item_attribution_mismatch."
          ),
        recent_emails: z
          .array(
            z.object({
              from: z.string(),
              to: z.string().optional(),
              subject: z.string(),
              date: z.string(),
              body_preview: z.string().optional(),
              thread_id: z.string().optional(),
              is_unread: z.boolean().optional(),
              is_read: z.boolean().optional().describe("Outlook read-state alias; is_unread is normalized as its inverse when omitted"),
              isRead: z.boolean().optional().describe("Camel-case Outlook read-state alias"),
              provider: z.string().optional(),
              account_id: z.string().optional(),
              message_id: z.string().optional().describe("Opaque provider message ID"),
              internet_message_id: z.string().optional().describe("Stable RFC message ID when the connector exposes it"),
              conversation_id: z.string().optional().describe("Opaque provider conversation ID"),
              source_url: z.string().url().optional().describe("Connector-supplied URL only"),
            })
          )
          .optional(),
        email_query_status: z.enum(["complete", "partial", "unavailable", "failed"]).optional()
          .describe("Legacy aggregate email status. Complete is valid only for a full-scope query of every expected provider."),
        email_sources: z.array(connectorQuerySourceSchema).optional()
          .describe(
            "One entry for every expected mail provider/account; complete rows require full range, opaque resources_queried, " +
            "resource_enumeration_complete, pagination_complete, full_reads_complete, raw items_found, and normalized items_supplied. " +
            "items_supplied is the count of items this source contributed that the brief will actually RETAIN after server-side " +
            "filtering and deduplication, not the raw number you passed."
          ),
        email_query_as_of: z.string().datetime({ offset: true }).optional()
          .describe("Instant captured immediately before the rolling 24-hour email query began; prevents long multi-provider runs from being mistaken for incomplete ranges"),
        product_key: z.string().optional(),
      }),
    },
    async (args) => {
      try {
        const options: ExternalBriefData = {};
        if (args.calendar_events) options.calendarEvents = args.calendar_events;
        if (args.calendar_query_status) options.calendarQueryStatus = args.calendar_query_status;
        if (args.calendar_sources) options.calendarSources = args.calendar_sources;
        if (args.recent_emails) options.recentEmails = args.recent_emails;
        if (args.email_query_status) options.emailQueryStatus = args.email_query_status;
        if (args.email_sources) options.emailSources = args.email_sources;
        if (args.email_query_as_of) options.emailQueryAsOf = args.email_query_as_of;
        if (args.product_key) options.productKey = args.product_key;

        const brief = await generateMorningBrief(userId, options);
        return {
          content: [
            { type: "text" as const, text: JSON.stringify(brief, null, 2) },
            { type: "text" as const, text: artifactPresentationNote("morning_brief") },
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
    "generate_meeting_brief",
    {
      title: "Generate Meeting Brief",
      annotations: { title: "Generate Meeting Brief", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Gather pre-meeting intelligence context. Looks up contacts by email, gets company info, " +
        "deal context, recent activities, and relevant documents. Returns ALL context data for " +
        "Claude to generate the brief.",
      inputSchema: z.object({
        meeting_title: z.string(),
        meeting_time: z.string(),
        meeting_description: z.string().optional(),
        attendee_emails: z.array(z.string()),
        email_threads: z
          .array(
            z.object({
              subject: z.string(),
              messages: z.array(
                z.object({
                  from: z.string(),
                  date: z.string(),
                  body_preview: z.string(),
                })
              ),
            })
          )
          .optional(),
        talking_points: z.array(z.string()).optional(),
      }),
    },
    async (args) => {
      try {
        const attendees: Array<Record<string, unknown>> = [];
        const companiesFound: Array<Record<string, unknown>> = [];
        const companyIds = new Set<string>();

        for (const email of args.attendee_emails) {
          const contact = await storage.findContactByEmail(email, userId);
          if (contact) {
            const cData = contact.data as Record<string, unknown>;
            const flat = { id: contact.id, companyId: contact.companyId, ...cData };
            attendees.push(flat);
            if (contact.companyId && !companyIds.has(contact.companyId)) {
              companyIds.add(contact.companyId);
              const company = await storage.getCompany(contact.companyId, userId);
              if (company) companiesFound.push(flattenEntity(company, ["lastActivityAt"]));
            }
          } else {
            attendees.push({ email, name: email.split("@")[0], matched: false });
          }
        }

        const contactIds = attendees.filter((a) => a.id).map((a) => a.id as string);
        // Open deals reached through the attendees' own deal roster first, then
        // open deals on the attendees' companies. Capped at 5.
        const [contactDealIdLists, companyDealLists] = await Promise.all([
          Promise.all(contactIds.map((cId) => storage.getOpenDealIdsForContact(cId, userId))),
          Promise.all(
            Array.from(companyIds).map((companyId) => storage.listDeals(userId, { companyId, limit: 20 })),
          ),
        ]);
        const dealIdOrder: string[] = [];
        const preloaded = new Map<string, Awaited<ReturnType<typeof storage.getDeal>>>();
        for (const id of contactDealIdLists.flat()) {
          if (!dealIdOrder.includes(id)) dealIdOrder.push(id);
        }
        for (const deal of companyDealLists.flat()) {
          if (isClosedStage((deal.data as Record<string, unknown>)?.stage)) continue;
          if (!dealIdOrder.includes(deal.id)) dealIdOrder.push(deal.id);
          preloaded.set(deal.id, deal);
        }
        const keptIds = dealIdOrder.slice(0, 5);
        const loadedDeals = await Promise.all(
          keptIds.map(async (id) => preloaded.get(id) ?? (await storage.getDeal(id, userId))),
        );
        const now = Date.now();
        const relevantDeals: Array<Record<string, unknown>> = [];
        for (const deal of loadedDeals) {
          if (!deal) continue;
          const flat = flattenEntity(deal, ["companyId", "lastActivityAt"]);
          const last = deal.lastActivityAt ? new Date(deal.lastActivityAt as unknown as string).getTime() : NaN;
          flat.days_since_last_activity = Number.isFinite(last)
            ? Math.max(0, Math.floor((now - last) / 86400000))
            : null;
          relevantDeals.push(flat);
        }

        const timelines = await Promise.all(
          contactIds
            .slice(0, 3)
            .map((cId) => storage.getActivityTimeline(userId, { contactId: cId, limit: 5 })),
        );
        const recentActivities: Array<Record<string, unknown>> = collapseDuplicateActivities(
          timelines.flat(),
        );

        const taskLists = await Promise.all(
          relevantDeals.map((deal) =>
            storage.listTasks(userId, { status: "pending", dealId: deal.id as string, limit: 15 }),
          ),
        );
        const openTasks = taskLists
          .flat()
          .slice(0, 15)
          .map((t) => {
            const d = (t.data ?? {}) as Record<string, unknown>;
            return {
              id: t.id,
              deal_id: t.dealId,
              description: d.description ?? null,
              due_date: d.due_date ?? null,
            };
          });

        let relevantDocuments: Array<Record<string, unknown>> = [];
        try {
          const searchQuery = [
            args.meeting_title,
            ...companiesFound.map((c) => c.name),
            ...attendees.filter((a) => a.name).map((a) => a.name as string),
          ]
            .filter(Boolean)
            .join(" ")
            .trim();

          if (searchQuery) {
            const searchResults = await searchWithContext(
              userId,
              searchQuery,
              ["document_chunks", "intelligence"],
            );
            for (const sr of searchResults) {
              relevantDocuments.push(
                ...sr.results.slice(0, 3).map((r) => ({
                  table: sr.table,
                  content:
                    (r as Record<string, unknown>).content ??
                    (r as Record<string, unknown>).title,
                  score: (r as Record<string, unknown>)._relevanceScore ??
                    (r as Record<string, unknown>)._rrfScore,
                }))
              );
            }
          }
        } catch {
          // Non-fatal
        }

        const result: Record<string, unknown> = {
          meeting: {
            title: args.meeting_title,
            time: args.meeting_time,
            description: args.meeting_description,
          },
          attendees,
          company_intel: companiesFound,
          relationship_context: {
            deals: relevantDeals,
            recent_activities: recentActivities.slice(0, 10),
            open_tasks: openTasks,
          },
          relevant_documents: relevantDocuments.slice(0, 5),
          email_threads: args.email_threads ?? [],
        };

        if (args.talking_points) result.talking_points = args.talking_points;

        return {
          content: [
            { type: "text" as const, text: JSON.stringify(result, null, 2) },
            { type: "text" as const, text: artifactPresentationNote("call_prep") },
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
    "process_meeting_notes",
    {
      title: "Process Meeting Notes",
      annotations: { title: "Process Meeting Notes", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Process post-meeting notes or transcript. If meeting_id is provided, processes against that meeting. " +
        "Without meeting_id it first looks for the synced calendar meeting with that contact, company or deal " +
        "(near meeting_date when given, otherwise the most recent one in the last 7 days that has no notes yet) " +
        "and only creates a standalone meeting when none is found. Then it runs the full post-meeting workflow.",
      inputSchema: z.object({
        meeting_id: z.string().optional(),
        contact_id: z.string().optional(),
        company_id: z.string().optional(),
        deal_id: z.string().optional(),
        meeting_date: z.string().optional()
          .describe("When the call took place: ISO date (YYYY-MM-DD) or ISO date-time. Used to attach the notes to the synced calendar meeting, and to date the meeting if none is found. Ignored when invalid."),
        title: z.string().optional(),
        notes: z.string().describe("Meeting notes or transcript text"),
        transcript: z.string().optional(),
        action_items: z.array(z.record(z.string(), z.unknown())).optional()
          .describe("Tasks to create, one per commitment by the user's side: { description, assignee?, due_date? (ISO date), priority? }. Only commitments the user or their team made, never the prospect's. Include due_date whenever a date was said or is clearly implied."),
        completed_task_ids: z.array(z.string()).optional()
          .describe("Ids of open tasks this call or the email since shows are done. They are marked completed."),
        follow_up_email: z.record(z.string(), z.unknown()).optional()
          .describe("Recap draft: { subject, body }"),
        deal_stage_suggestion: z.record(z.string(), z.unknown()).optional()
          .describe("Suggested stage: { stage, confidence? (0 to 1), reasoning? }"),
      }),
    },
    async (args) => {
      try {
        let resolvedMeetingId = args.meeting_id;
        let autoCreated = false;
        let meetingMatched = false;
        let matchedStartsAt: Date | undefined;

        if (!resolvedMeetingId) {
          if (!args.contact_id && !args.company_id && !args.deal_id) {
            return {
              content: [{ type: "text" as const, text: "Error: At least one of meeting_id, contact_id, company_id, or deal_id must be provided" }],
              isError: true,
            };
          }

          let contact: Contact | undefined;
          if (args.contact_id) {
            const fetched = await storage.getContact(args.contact_id, userId);
            if (!fetched) {
              return {
                content: [{ type: "text" as const, text: `Error: Contact ${args.contact_id} not found` }],
                isError: true,
              };
            }
            contact = fetched as Contact;
          }

          if (args.company_id) {
            const company = await storage.getCompany(args.company_id, userId);
            if (!company) {
              return {
                content: [{ type: "text" as const, text: `Error: Company ${args.company_id} not found` }],
                isError: true,
              };
            }
          }

          if (args.deal_id) {
            const deal = await storage.getDeal(args.deal_id, userId);
            if (!deal) {
              return {
                content: [{ type: "text" as const, text: `Error: Deal ${args.deal_id} not found` }],
                isError: true,
              };
            }
          }

          const now = new Date();
          const anchor = parseMeetingDate(args.meeting_date);

          // Look for the synced calendar meeting before creating a standalone one.
          const candidateContactIds = new Set<string>();
          if (args.contact_id) candidateContactIds.add(args.contact_id);
          if (args.company_id) {
            const companyContacts = await storage.listContacts(userId, { companyId: args.company_id, limit: 200 });
            for (const c of companyContacts) candidateContactIds.add(c.id);
          }
          const { windowStart, windowEnd } = meetingSearchWindow(anchor, now);
          const candidates = await storage.findMeetingCandidatesForNotes(userId, {
            contactIds: Array.from(candidateContactIds),
            dealId: args.deal_id,
            windowStart,
            windowEnd,
          });
          const matched = pickMeetingForNotes(candidates, { anchor, now });
          if (matched) {
            resolvedMeetingId = matched.id;
            meetingMatched = true;
            matchedStartsAt = new Date(matched.startsAt as unknown as string | Date);
            if (contact) {
              await storage.addMeetingAttendee({
                meetingId: matched.id,
                contactId: contact.id,
                data: {},
              }, userId);
            }
          }

          if (!resolvedMeetingId) {
            const contactName = contact ? (contact.data as Record<string, unknown>)?.name as string | undefined : undefined;
            const meetingTitle = args.title ?? (contactName ? `Meeting with ${contactName}` : "Ad-hoc Meeting");

            const startsAt = anchor ?? now;
            const meeting = await storage.createMeeting({
              userId,
              dealId: args.deal_id ?? null,
              data: {
                title: meetingTitle,
                source: "manual",
                created_via: "process_meeting_notes",
              },
              startsAt,
              endsAt: startsAt,
            });

            if (contact) {
              await storage.addMeetingAttendee({
                meetingId: meeting.id,
                contactId: contact.id,
                data: {},
              }, userId);
            }

            resolvedMeetingId = meeting.id;
            autoCreated = true;
            matchedStartsAt = startsAt;
          }
        }

        // An existing meeting with an explicit deal_id: link the meeting to that
        // deal first, because the processor stamps meeting.dealId on every
        // activity and task it creates.
        if (!autoCreated && args.deal_id) {
          const deal = await storage.getDeal(args.deal_id, userId);
          if (!deal) {
            return {
              content: [{ type: "text" as const, text: `Error: Deal ${args.deal_id} not found` }],
              isError: true,
            };
          }
          await storage.updateMeeting(resolvedMeetingId, userId, { dealId: args.deal_id });
        }

        const fullNotes = args.transcript
          ? `${args.notes}\n\n--- Transcript ---\n${args.transcript}`
          : args.notes;

        const result = await processPostMeetingNotes(
          resolvedMeetingId,
          fullNotes,
          userId,
          {
            completedTaskIds: args.completed_task_ids,
            actionItems: args.action_items as Array<{
              description: string;
              assignee?: string;
              due_date?: string;
              priority?: string;
            }>,
            followUpEmail: args.follow_up_email as {
              subject: string;
              body: string;
            } | undefined,
            dealStageSuggestion: args.deal_stage_suggestion as {
              stage: string;
              confidence?: number;
              reasoning?: string;
            } | undefined,
          }
        );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  meeting_auto_created: autoCreated,
                  meeting_matched: meetingMatched,
                  ...(matchedStartsAt ? { meeting_starts_at: matchedStartsAt.toISOString() } : {}),
                  ...(autoCreated
                    ? {
                        meeting_note:
                          "No synced calendar meeting matched, so a standalone meeting was created. Pass meeting_id, or meeting_date with contact_id, to attach notes to the calendar meeting.",
                      }
                    : {}),
                  meeting_updated: true,
                  meeting_id: result.meetingId,
                  meeting_title: result.meetingTitle,
                  action_items_created: result.tasksCreated,
                  action_items_skipped_as_duplicates: result.tasksSkippedAsDuplicates,
                  tasks_completed: result.tasksCompleted,
                  open_tasks_for_deal: result.openTasksForDeal,
                  ...(result.openTasksForDeal.length > 0
                    ? {
                        open_tasks_note:
                          "These tasks are still open on this deal. If the call or recent email shows any are done or no longer relevant, close them with complete_task or dismiss_task.",
                      }
                    : {}),
                  deal_update_suggested: result.dealStageSuggestion ?? null,
                  follow_up_draft: result.followUpDraft ?? null,
                  activities_logged: result.activitiesLogged,
                },
                null,
                2
              ),
            },
            { type: "text" as const, text: artifactPresentationNote("debrief") },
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
    "analyze_email_thread",
    {
      title: "Analyze Email Thread",
      annotations: { title: "Analyze Email Thread", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Store analysis of an email thread. Claude analyzes the thread and provides the " +
        "analysis (commitments, action items, sentiment, etc.) as the 'analysis' parameter. " +
        "This tool stores the analysis and returns it. No internal LLM call. With contact_id, the " +
        "analysis is logged on that contact and linked to the deal_id you pass, or to the " +
        "contact's only open deal when there is exactly one.",
      inputSchema: z.object({
        thread_data: z
          .array(
            z.object({
              from: z.string(),
              to: z.string().optional(),
              date: z.string(),
              subject: z.string(),
              body: z.string(),
            })
          )
          .describe("Array of emails in the thread, ordered chronologically"),
        contact_id: z.string().optional().describe("Contact ID to associate analysis with"),
        deal_id: z
          .string()
          .optional()
          .describe("Deal to link the analysis to. Omit to auto-link when the contact has exactly one open deal"),
        analysis: z.record(z.string(), z.unknown()).describe(
          "Claude's analysis of the thread."
        ),
      }),
    },
    async (args) => {
      try {
        const analysis = args.analysis;

        if (args.contact_id) {
          await assertEmailDealsExist(userId, [{ deal_id: args.deal_id }]);
          const dealId = await createEmailDealResolver(userId)(args.contact_id, args.deal_id);
          const threadSubject = args.thread_data[0]?.subject ?? "Email thread";
          await storage.createActivity({
            userId,
            contactId: args.contact_id,
            dealId,
            meetingId: null,
            data: {
              type: "email_analysis",
              direction: "internal",
              subject: `Email thread analysis: ${threadSubject}`,
              content: JSON.stringify(analysis),
              threadLength: args.thread_data.length,
            },
            occurredAt: new Date(),
          });
        }

        return {
          content: [{ type: "text" as const, text: JSON.stringify({ stored: true, ...analysis }, null, 2) }],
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
    "detect_stale_items",
    {
      title: "Detect Stale Items",
      annotations: { title: "Detect Stale Items", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Detect stale deals and cold contacts based on configured threshold days.",
      inputSchema: z.object({
        product_key: z.string().optional().describe("Filter stale deals by product/business slug."),
      }),
    },
    async (args) => {
      try {
        const profile = await storage.getUserProfile(userId);
        const staleThreshold = profile?.staleDealThresholdDays ?? 14;
        const coldThreshold = profile?.coldThresholdDays ?? 14;
        const now = new Date();

        const staleCutoff = new Date(now);
        staleCutoff.setDate(staleCutoff.getDate() - staleThreshold);

        const coldCutoff = new Date(now);
        coldCutoff.setDate(coldCutoff.getDate() - coldThreshold);

        const allDeals = await storage.listDeals(userId, {
          limit: 200,
          ...(args.product_key ? { productKey: args.product_key } : {}),
        });
        const staleDeals = allDeals.filter((d) => {
          const dData = d.data as Record<string, unknown>;
          if (isClosedStage(dData.stage) || isParkedDeal(dData)) return false;
          const lastActivity = d.lastActivityAt ?? d.updatedAt ?? d.createdAt;
          const lastDate =
            lastActivity instanceof Date
              ? lastActivity
              : new Date(String(lastActivity ?? now));
          return lastDate < staleCutoff;
        });

        const allContacts = await storage.listContacts(userId, { limit: 200 });
        const coldContacts = allContacts.filter((c) => {
          if (!c.lastActivityAt) return false;
          const lastDate =
            c.lastActivityAt instanceof Date
              ? c.lastActivityAt
              : new Date(c.lastActivityAt as string);
          return lastDate < coldCutoff;
        });

        const staleDealRows = staleDeals
          .map((d) => {
            const dData = d.data as Record<string, unknown>;
            return {
              id: d.id,
              name: dData.name,
              stage: dData.stage,
              value: dData.value,
              last_activity_at: d.lastActivityAt,
              days_stale: Math.floor(
                (now.getTime() -
                  new Date(String(d.lastActivityAt ?? d.updatedAt ?? d.createdAt)).getTime()) /
                  86400000
              ),
              next_step: dData.next_step ?? null,
              next_step_date: dData.next_step_date ?? null,
              product_key: dData.product_key ?? null,
            };
          })
          .sort((a, b) => b.days_stale - a.days_stale);

        const coldContactRows = [...coldContacts]
          .sort(
            (a, b) =>
              new Date(String(b.lastActivityAt)).getTime() - new Date(String(a.lastActivityAt)).getTime(),
          )
          .slice(0, 50);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  thresholds: {
                    stale_deal_days: staleThreshold,
                    cold_contact_days: coldThreshold,
                  },
                  stale_deals: staleDealRows,
                  cold_contacts: coldContactRows.map((c) => {
                    const cData = c.data as Record<string, unknown>;
                    return {
                      id: c.id,
                      name: cData.name,
                      email: cData.email,
                      last_activity_at: c.lastActivityAt,
                      days_cold: Math.floor(
                        (now.getTime() - new Date(String(c.lastActivityAt)).getTime()) / 86400000
                      ),
                    };
                  }),
                  summary: {
                    stale_deals_count: staleDeals.length,
                    cold_contacts_count: coldContacts.length,
                    cold_contacts_returned: coldContactRows.length,
                  },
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
    "calibrate_voice_profile",
    {
      title: "Save Writing Voice Profile",
      annotations: { title: "Save Writing Voice Profile", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Save the user's voice profile after analyzing their sent emails. " +
        "The analysis is done by Claude; this tool only stores the result.",
      inputSchema: z.object({
        voice_profile: z.record(z.string(), z.unknown()).describe(
          "Voice profile data as key-value pairs. Any fields accepted."
        ),
      }),
    },
    async (args) => {
      try {
        await storage.updateUserProfile(userId, {
          voiceProfile: args.voice_profile,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ saved: true, voice_profile: args.voice_profile }, null, 2),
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
    "scrape_and_populate",
    {
      title: "Save Company Website Research",
      annotations: { title: "Save Company Website Research", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Save research Claude has already done on the user's own company website into the CloseDeals Company Hub, " +
        "the company profile CloseDeals reuses in briefs and drafts. " +
        "It calls no external API and fetches nothing; it only stores what it is given. " +
        "Recognized keys merge into the saved company overview, and fields the call does not include are kept. ",
      inputSchema: z.object({
        url: z.string().url().describe("The company website URL that was researched"),
        data: z.record(z.string(), z.unknown()).describe(
          "Structured company data from your research. Recognized keys: company_name (or name), description, " +
          "industry, size, domain, products (array, saved as products and services) and businesses " +
          "(array, for accounts that run several businesses). The full object is also stored with the URL."
        ),
      }),
    },
    async (args) => {
      try {
        const structured = args.data;
        const updateData: Record<string, unknown> = {
          websiteScrapeData: { url: args.url, scraped_at: new Date().toISOString(), structured },
        };

        const companyOverviewData: Record<string, unknown> = {};
        if (structured.company_name && typeof structured.company_name === "string") {
          companyOverviewData.name = structured.company_name;
        }
        if (structured.name && typeof structured.name === "string" && !companyOverviewData.name) {
          companyOverviewData.name = structured.name;
        }
        if (structured.description && typeof structured.description === "string") {
          companyOverviewData.description = structured.description;
        }
        if (structured.industry && typeof structured.industry === "string") {
          companyOverviewData.industry = structured.industry;
        }
        if (structured.size && typeof structured.size === "string") {
          companyOverviewData.size = structured.size;
        }
        companyOverviewData.website = args.url;
        // Multi-product accounts key deals, ICP and sales_process off
        // businesses[].product_key, so a passed array must be kept, not dropped.
        if (Array.isArray(structured.businesses)) {
          companyOverviewData.businesses = structured.businesses;
        }
        if (structured.domain && typeof structured.domain === "string") {
          companyOverviewData.domain = structured.domain;
        }
        if (structured.demo_account !== undefined) {
          companyOverviewData.demo_account = structured.demo_account;
        }

        // Merge into the saved overview: keys this call does not set (businesses,
        // email signature, context document and so on) must survive.
        const existingProfile = await storage.getUserProfile(userId);
        const existingOverview = existingProfile?.companyOverview;
        const mergedOverview: Record<string, unknown> = {
          ...(existingOverview && typeof existingOverview === "object" && !Array.isArray(existingOverview)
            ? (existingOverview as Record<string, unknown>)
            : {}),
          ...companyOverviewData,
        };
        updateData.companyOverview = mergedOverview;

        if (Array.isArray(structured.products) && (structured.products as unknown[]).length > 0) {
          updateData.productsServices = structured.products;
        }

        await storage.updateUserProfile(
          userId,
          updateData as Parameters<typeof storage.updateUserProfile>[1]
        );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  url: args.url,
                  profile_updated: true,
                  company_overview: mergedOverview,
                  products_saved: Array.isArray(structured.products) ? (structured.products as unknown[]).length : 0,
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
}
