/**
 * MCP Tools: Meetings
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { processPostMeetingNotes, type PostMeetingParams } from "../../services/postMeetingProcessor";
import { getConnectorExpectations } from "../../services/connectorExpectations";

/**
 * Resolve the calendar provider for a sync when the caller did not name one.
 *
 * this argument used to `.default("google_calendar")`. On an account
 * with no Google Calendar that silently filed the event under a provider that
 * does not exist there, and because the provider is part of the calendar source
 * IDENTITY KEY (see storage.buildCalendarSourceKey), the damage was not merely
 * cosmetic: a later sync of the same event with the correct provider produced a
 * SECOND meeting row, and a cancellation sent with the correct provider could
 * never match the row written under the wrong one, so cancelled meetings stayed
 * live in briefs.
 *
 * A constant is never a safe guess for identity. Resolve it from what the
 * account actually has connected, and only when that is unambiguous:
 *
 *   - exactly one calendar provider registered -> use it, and tell the caller we
 *     inferred it so an agent can correct course.
 *   - zero, or more than one -> refuse. Guessing between two real providers
 *     would misfile just as badly, and silently.
 */
async function resolveCalendarProvider(
  userId: string,
  supplied: string | undefined,
): Promise<{ provider: string; inferred: boolean } | { error: string }> {
  if (supplied?.trim()) return { provider: supplied.trim(), inferred: false };

  const profile = await storage.getUserProfile(userId).catch(() => undefined);
  const expectations = getConnectorExpectations(profile?.scheduledTaskPreferences);
  // Typed predicate rather than a bare `filter(Boolean)`: ConnectorExpectedSource
  // .provider is currently a required string, so this is defensive today, but if
  // that field is ever made optional a bare Boolean filter would silently widen
  // the array to (string | undefined)[] and providers[0] would become possibly
  // undefined without a type error here.
  const providers = Array.from(
    new Set(
      expectations.calendar
        .map((source) => source.provider)
        .filter((provider): provider is string => Boolean(provider)),
    ),
  );

  if (providers.length === 1) return { provider: providers[0], inferred: true };

  if (providers.length === 0) {
    return {
      error:
        "calendar_provider is required: this account has no registered calendar provider inventory to infer it from. " +
        "Pass the provider explicitly, for example microsoft_365 or google_calendar. " +
        "Declare the inventory once with set_connector_inventory(lane: 'calendar', sources: [{ provider, account_id }]) " +
        "so it can be inferred on later calls.",
    };
  }
  return {
    error:
      `calendar_provider is required: this account has more than one registered calendar provider (${providers.join(", ")}), ` +
      "so it cannot be inferred. Pass the provider the event actually came from.",
  };
}

function flattenMeeting(meeting: Record<string, unknown>) {
  const data = meeting.data as Record<string, unknown> | undefined;
  return {
    id: meeting.id,
    dealId: meeting.dealId,
    startsAt: meeting.startsAt,
    endsAt: meeting.endsAt,
    ...data,
    createdAt: meeting.createdAt,
  };
}

function flattenContact(contact: Record<string, unknown>) {
  const data = contact.data as Record<string, unknown> | undefined;
  return {
    id: contact.id,
    companyId: contact.companyId,
    ...data,
  };
}

export function registerMeetingTools(server: McpServer, userId: string) {
  server.registerTool(
    "get_todays_meetings",
    {
      title: "Get Today's Meetings",
      annotations: { title: "Get Today's Meetings", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Get all meetings scheduled for today",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const profile = await storage.getUserProfile(userId);
        const meetingList = await storage.getTodaysMeetings(userId, profile?.timezone ?? "UTC");
        const withAttendees = await Promise.all(
          meetingList.map(async (m) => ({
            ...flattenMeeting(m),
            attendees: (await storage.getMeetingAttendees(m.id, userId)).map(flattenContact),
          }))
        );
        return { content: [{ type: "text" as const, text: JSON.stringify(withAttendees, null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_upcoming_meetings",
    {
      title: "Get Upcoming Meetings",
      annotations: { title: "Get Upcoming Meetings", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Get upcoming meetings for the next N days",
      inputSchema: z.object({
        days: z.number().int().min(1).max(30).optional().default(7),
      }),
    },
    async (args) => {
      try {
        const meetingList = await storage.getUpcomingMeetings(userId, args.days);
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify(meetingList.map(flattenMeeting), null, 2),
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

  server.registerTool(
    "get_meeting",
    {
      title: "Get Meeting",
      annotations: { title: "Get Meeting", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Get full details for a meeting including attendees and intelligence brief",
      inputSchema: z.object({ id: z.string() }),
    },
    async (args) => {
      try {
        const meeting = await storage.getMeeting(args.id, userId);
        if (!meeting) {
          return { content: [{ type: "text" as const, text: `Meeting ${args.id} not found` }], isError: true };
        }
        const attendees = await storage.getMeetingAttendees(args.id, userId);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                meeting: flattenMeeting(meeting),
                attendees: attendees.map(flattenContact),
              }, null, 2),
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
    "update_meeting_notes",
    {
      title: "Update Meeting Notes",
      annotations: { title: "Update Meeting Notes", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description: "Update notes, agenda, or action items for a meeting. When post-meeting notes or outcome are provided, automatically marks the meeting as post-meeting completed, runs the post-meeting workflow (create tasks, store follow-up, log activities). Claude provides the analysis (action_items, follow_up_email, deal_stage_suggestion) - no internal LLM calls. Set process=false to skip the automated workflow.",
      inputSchema: z.object({
        id: z.string(),
        data: z.record(z.string(), z.unknown()).describe(
          "Meeting data to merge. Common fields: notes (post-meeting notes or pasted transcript), " +
          "agenda, action_items (array of {description, assignee?, due_date?}), " +
          "outcome (positive/negative/neutral). Any additional fields are accepted."
        ),
        deal_id: z.string().optional().describe("Link the meeting to a deal (sets the meeting's deal). May also be passed as data.deal_id."),
        process: z.boolean().optional().default(true).describe("Run full post-meeting workflow (create tasks, store follow-up, suggest deal update). Default: true. Set false to save only the merged data: no post-meeting flag, no activity, no tasks."),
        action_items: z
          .array(z.record(z.string(), z.unknown()))
          .optional()
          .describe("Action items from Claude's analysis: [{description, assignee?, due_date?, priority?}]"),
        follow_up_email: z
          .record(z.string(), z.unknown())
          .optional()
          .describe("Follow-up email draft from Claude: {subject, body}"),
        deal_stage_suggestion: z
          .record(z.string(), z.unknown())
          .optional()
          .describe("Deal stage suggestion from Claude: {stage, confidence?, reasoning?}"),
      }),
    },
    async (args) => {
      try {
        const { id, process } = args;
        const { deal_id: dataDealId, ...meetingData } = args.data as Record<string, unknown>;

        // deal_id belongs in the meeting's dealId column, not as a loose key in data.
        const requestedDealId = args.deal_id ?? (typeof dataDealId === "string" ? dataDealId : undefined);
        if (requestedDealId) {
          const deal = await storage.getDeal(requestedDealId, userId);
          if (!deal) {
            return {
              content: [{ type: "text" as const, text: `Error: Deal ${requestedDealId} not found.` }],
              isError: true,
            };
          }
        }

        if (process !== false && (meetingData.notes || meetingData.outcome)) {
          meetingData.post_meeting_completed = true;
        }

        const meeting = await storage.updateMeeting(id, userId, {
          data: meetingData,
          ...(requestedDealId ? { dealId: requestedDealId } : {}),
        });

        const notes = meetingData.notes as string | undefined;

        if (notes && process !== false) {
          try {
            const postMeetingParams: PostMeetingParams = {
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
            };

            const result = await processPostMeetingNotes(id, notes, userId, postMeetingParams);

            const response: Record<string, unknown> = {
              meeting: flattenMeeting(meeting),
              workflow: {
                tasks_created: result.tasksCreated,
                follow_up_draft: result.followUpDraft
                  ? {
                      to: `${result.followUpDraft.toName} <${result.followUpDraft.toEmail}>`,
                      subject: result.followUpDraft.subject,
                      body: result.followUpDraft.body,
                      instructions: "Review the follow-up draft above. Copy to send via your email client.",
                    }
                  : null,
                deal_stage_suggestion: result.dealStageSuggestion
                  ? {
                      deal: result.dealStageSuggestion.dealName,
                      current_stage: result.dealStageSuggestion.currentStage,
                      suggested_stage: result.dealStageSuggestion.suggestedStage,
                      confidence: result.dealStageSuggestion.confidence,
                      reasoning: result.dealStageSuggestion.reasoning,
                      instructions: "This is a suggestion only. Use update_deal to change the stage if you agree.",
                    }
                  : null,
                activities_logged: result.activitiesLogged,
              },
            };

            return { content: [{ type: "text" as const, text: JSON.stringify(response, null, 2) }] };
          } catch (workflowErr) {
            console.error("[MCP Meetings] Post-meeting workflow error:", workflowErr);
            return {
              content: [
                {
                  type: "text" as const,
                  text: JSON.stringify(
                    {
                      meeting: flattenMeeting(meeting),
                      workflow_error: `Post-meeting workflow failed: ${workflowErr instanceof Error ? workflowErr.message : String(workflowErr)}. Meeting notes were saved successfully.`,
                    },
                    null,
                    2
                  ),
                },
              ],
            };
          }
        }

        const mData = meeting.data as Record<string, unknown>;

        if (process !== false && !notes && meetingData.outcome) {
          const attendees = await storage.getMeetingAttendees(id, userId);
          const firstAttendee = attendees[0];
          const actionItems = meetingData.action_items as Array<{ description: string; assignee?: string; due_date?: string }> | undefined;

          const activityContent = [
            meetingData.outcome ? `Outcome: ${meetingData.outcome}` : null,
            notes ?? null,
            actionItems && actionItems.length > 0
              ? `Action items:\n${actionItems.map((ai) => `- ${ai.description}${ai.assignee ? ` (${ai.assignee})` : ""}${ai.due_date ? ` due ${ai.due_date}` : ""}`).join("\n")}`
              : null,
          ]
            .filter(Boolean)
            .join("\n\n");

          await storage.createActivity({
            userId,
            contactId: firstAttendee?.id ?? null,
            dealId: meeting.dealId ?? null,
            meetingId: id,
            data: {
              type: "meeting",
              direction: "internal",
              subject: `Meeting notes: ${mData.title ?? "Untitled Meeting"}`,
              content: activityContent,
            },
            occurredAt: new Date(),
          });
        }

        return { content: [{ type: "text" as const, text: JSON.stringify(flattenMeeting(meeting), null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "sync_calendar_event",
    {
      title: "Sync Calendar Event",
      annotations: { title: "Sync Calendar Event", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Sync a calendar event into CloseDeals. Creates or updates the meeting record " +
        "and links attendees. For attendees not yet in CloseDeals, creates stub contacts " +
        "with name and email from the calendar event (source: calendar_sync, lifecycle_stage: prospect). " +
        "Uses provider-qualified calendar source lookup to update an existing matching event during normal serialized sync runs; this is not a database-level uniqueness guarantee. " +
        "Use this during calendar sync or before generating a meeting brief to ensure the meeting exists.",
      inputSchema: z.object({
        calendar_event_id: z.string().describe("Opaque, case-sensitive event ID from the calendar provider"),
        calendar_provider: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe(
            "Calendar provider namespace the event actually came from, such as google_calendar or microsoft_365. " +
            "Always pass this. It is part of the stored event identity, so a wrong value creates a duplicate meeting " +
            "and makes later cancellations for the same event fail to match. If omitted, it is inferred from the " +
            "account's registered calendar inventory, and the call fails when that inventory is empty or ambiguous. " +
            "That inventory is declared with set_connector_inventory(lane: 'calendar', sources: [{ provider, account_id }])."
          ),
        title: z.string().optional().describe("Meeting title. Required only when creating a new meeting; omit for lifecycle-only updates."),
        start: z.string().datetime({ offset: true }).optional().describe("RFC 3339 start time with Z or a numeric timezone offset. Required with end when creating a new meeting or changing time."),
        end: z.string().datetime({ offset: true }).optional().describe("RFC 3339 end time with Z or a numeric timezone offset. Required with start when creating a new meeting or changing time."),
        attendees: z
          .array(
            z.object({
              email: z.string(),
              name: z.string().optional(),
              self: z.boolean().optional().describe("True if this is the user's own calendar email"),
              is_internal: z.boolean().optional().describe("True when this attendee belongs to the user's verified internal organization/domain"),
            })
          )
          .optional()
          .describe("Attendees returned by the connector. Omit when the search result does not include a complete attendee list."),
        attendees_complete: z
          .boolean()
          .optional()
          .default(false)
          .describe("True only after a full resource read proved attendees is the authoritative complete attendee set"),
        user_email_domains: z
          .array(z.string().trim().min(1))
          .optional()
          .describe("Verified internal email domains used to classify attendees when the connector does not provide is_internal"),
        is_internal_only: z
          .boolean()
          .optional()
          .describe("Authoritative marker that the event has no external attendees"),
        location: z.string().optional(),
        description: z.string().optional(),
        conference_link: z.string().optional(),
        source_account_id: z.string().optional().describe("Opaque provider account or mailbox ID, when supplied by the connector"),
        source_calendar_id: z.string().optional().describe("Opaque provider calendar ID this event was pulled from"),
        source_calendar_name: z.string().optional().describe("Human-readable name of the source calendar (e.g., 'Work', 'Team Meetings')"),
        calendar_event_uid: z.string().optional().describe("Provider event UID, such as iCalUID, when available"),
        occurrence_key: z.string().optional().describe("Provider recurrence occurrence key, when available"),
        source_url: z.string().url().optional().describe("Connector-supplied URL for opening the source event, when available"),
        is_all_day: z.boolean().optional().describe("True if this is an all-day event, not a timed meeting"),
        calendar_status: z.string().optional().describe("Provider event status, for example confirmed, tentative, cancelled, or deleted"),
        user_response_status: z.string().optional().describe("Current user's response, for example accepted, tentative, or declined"),
        is_cancelled: z.boolean().optional().describe("Explicit cancellation marker when supplied by the connector"),
      }),
    },
    async (args) => {
      try {
        const normalizedCalendarStatus = args.calendar_status?.trim().toLowerCase();
        const normalizedUserResponseStatus = args.user_response_status?.trim().toLowerCase();
        const hasCancellationEvidence = args.is_cancelled !== undefined || normalizedCalendarStatus !== undefined;
        const isCancelled = args.is_cancelled === true ||
          ["cancelled", "canceled", "deleted"].includes(normalizedCalendarStatus ?? "");
        const isDeclined = normalizedUserResponseStatus === "declined";
        const isInactiveForSales = isCancelled || isDeclined || args.is_all_day === true;
        if (args.attendees_complete && !args.attendees) {
          return {
            content: [{ type: "text" as const, text: "Error: attendees_complete requires an attendees array from an authoritative full resource read" }],
            isError: true,
          };
        }
        const internalDomains = new Set(
          (args.user_email_domains ?? []).map((domain) => domain.trim().toLowerCase()),
        );
        const nonSelfAttendees = (args.attendees ?? []).filter((attendee) => !attendee.self);
        const attendeeIsInternal = (attendee: (typeof nonSelfAttendees)[number]): boolean => {
          if (attendee.is_internal !== undefined) return attendee.is_internal;
          const domain = attendee.email.trim().toLowerCase().split("@")[1];
          return Boolean(domain && internalDomains.has(domain));
        };
        const classifiedExternalAttendees = nonSelfAttendees
          .filter((attendee) => !attendeeIsInternal(attendee));
        const attendeeClassificationComplete = args.attendees_complete &&
          (internalDomains.size > 0 || nonSelfAttendees.every((attendee) => attendee.is_internal !== undefined));
        const derivedInternalOnly = args.is_internal_only ??
          (attendeeClassificationComplete ? classifiedExternalAttendees.length === 0 : undefined);
        const shouldClearSalesAttendees = isInactiveForSales || derivedInternalOnly === true;
        const externalAttendees = shouldClearSalesAttendees ? [] : classifiedExternalAttendees;

        if ((args.start === undefined) !== (args.end === undefined)) {
          return {
            content: [{ type: "text" as const, text: "Error: start and end must be supplied together" }],
            isError: true,
          };
        }
        const startsAt = args.start ? new Date(args.start) : undefined;
        const endsAt = args.end ? new Date(args.end) : undefined;
        if ((startsAt && Number.isNaN(startsAt.getTime())) ||
          (endsAt && Number.isNaN(endsAt.getTime()))) {
          return {
            content: [{ type: "text" as const, text: "Error: start and end must be valid ISO 8601 datetime strings" }],
            isError: true,
          };
        }
        if (startsAt && endsAt && endsAt <= startsAt) {
          return {
            content: [{ type: "text" as const, text: "Error: end must be later than start" }],
            isError: true,
          };
        }

        const resolved = await resolveCalendarProvider(userId, args.calendar_provider);
        if ("error" in resolved) {
          return {
            content: [{ type: "text" as const, text: `Error: ${resolved.error}` }],
            isError: true,
          };
        }
        const calendarProvider = storage.normalizeCalendarProvider(resolved.provider);
        const providerWasInferred = resolved.inferred;
        // When we inferred the provider, say so in the response. A caller that
        // omitted it should be able to see that CloseDeals filled it in, and
        // with what, rather than discovering it via a duplicate row later.
        const inferredNote = providerWasInferred
          ? {
              calendar_provider_inferred: true,
              calendar_provider_inferred_warning:
                `calendar_provider was not supplied and was inferred as "${calendarProvider}" from this account's ` +
                "registered calendar inventory. Pass it explicitly: it is part of the stored event identity.",
            }
          : {};
        const sourceIdentity = {
          calendarProvider,
          sourceAccountId: args.source_account_id,
          sourceCalendarId: args.source_calendar_id,
          calendarEventUid: args.calendar_event_uid,
          occurrenceKey: args.occurrence_key,
        };
        const calendarSourceKey = storage.buildCalendarSourceKey(
          args.calendar_event_id,
          sourceIdentity,
        );
        const calendarProvenance = {
          calendar_event_id: args.calendar_event_id,
          calendar_source_key: calendarSourceKey,
          calendar_provider: calendarProvider,
          ...(args.source_account_id !== undefined ? { source_account_id: args.source_account_id } : {}),
          ...(args.source_calendar_id !== undefined ? { source_calendar_id: args.source_calendar_id } : {}),
          ...(args.source_calendar_name !== undefined ? { source_calendar_name: args.source_calendar_name } : {}),
          ...(args.calendar_event_uid !== undefined ? { calendar_event_uid: args.calendar_event_uid } : {}),
          ...(args.occurrence_key !== undefined ? { occurrence_key: args.occurrence_key } : {}),
          ...(args.source_url !== undefined ? { source_url: args.source_url } : {}),
          ...(normalizedCalendarStatus !== undefined ? { calendar_status: normalizedCalendarStatus } : {}),
          ...(normalizedUserResponseStatus !== undefined
            ? { user_response_status: normalizedUserResponseStatus }
            : {}),
          ...(hasCancellationEvidence ? { is_cancelled: isCancelled } : {}),
          ...(derivedInternalOnly !== undefined ? { is_internal_only: derivedInternalOnly } : {}),
        };

        let meeting = await storage.findMeetingByCalendarEventId(
          args.calendar_event_id,
          userId,
          sourceIdentity,
        );
        const isNew = !meeting;
        if (!meeting && (!args.title?.trim() || !startsAt || !endsAt)) {
          return {
            content: [{
              type: "text" as const,
              text: JSON.stringify({
                action: "not_found_lifecycle_event",
                meeting_found: false,
                calendar_event_id: args.calendar_event_id,
                calendar_provider: calendarProvider,
                ...inferredNote,
                message: "No matching stored meeting exists; lifecycle-only input did not create a new meeting.",
              }, null, 2),
            }],
          };
        }

        if (meeting) {
          const existingData = (meeting.data ?? {}) as Record<string, unknown>;
          meeting = await storage.updateMeeting(meeting.id, userId, {
            data: {
              ...calendarProvenance,
              ...(args.title !== undefined ? { title: args.title } : {}),
              ...(args.description !== undefined ? { description: args.description } : {}),
              ...(args.location !== undefined ? { location: args.location } : {}),
              ...(args.conference_link !== undefined ? { conference_link: args.conference_link } : {}),
              ...(args.is_all_day !== undefined ? { is_all_day: args.is_all_day } : {}),
            },
            sourceCalendarId: args.source_calendar_id ?? meeting.sourceCalendarId ??
              (typeof existingData.source_calendar_id === "string" ? existingData.source_calendar_id : null),
            sourceCalendarName: args.source_calendar_name ?? meeting.sourceCalendarName ??
              (typeof existingData.source_calendar_name === "string" ? existingData.source_calendar_name : null),
            startsAt,
            endsAt,
          });
        } else {
          meeting = await storage.createMeeting({
            userId,
            data: {
              ...calendarProvenance,
              calendar_status: normalizedCalendarStatus ?? "confirmed",
              user_response_status: normalizedUserResponseStatus ?? null,
              is_cancelled: isCancelled,
              title: args.title,
              description: args.description ?? null,
              location: args.location ?? null,
              conference_link: args.conference_link ?? null,
              is_all_day: args.is_all_day ?? false,
            },
            sourceCalendarId: args.source_calendar_id ?? null,
            sourceCalendarName: args.source_calendar_name ?? null,
            startsAt,
            endsAt,
          });
        }

        const linkedAttendees: Array<Record<string, unknown>> = [];
        const linkedContactIds: string[] = [];
        let contactsCreated = 0;

        for (const attendee of externalAttendees) {
          if (!attendee.email) continue;

          let contact = await storage.findContactByEmail(attendee.email, userId);
          let isStub = false;

          if (!contact) {
            const name = attendee.name || attendee.email.split("@")[0];
            contact = await storage.createContact({
              userId,
              companyId: null,
              data: {
                name,
                email: attendee.email,
                source: "calendar_sync",
                lifecycle_stage: "prospect",
              },
            });
            isStub = true;
            contactsCreated++;
          }

          await storage.addMeetingAttendee({
            meetingId: meeting.id,
            contactId: contact.id,
            data: {},
          }, userId);

          const cData = contact.data as Record<string, unknown>;
          linkedAttendees.push({
            id: contact.id,
            name: cData.name,
            email: cData.email,
            stub: isStub,
          });
          linkedContactIds.push(contact.id);
        }

        const shouldReconcileAttendees = shouldClearSalesAttendees || args.attendees_complete;
        const attendeesRemoved = shouldReconcileAttendees
          ? await storage.reconcileMeetingAttendees(
              meeting.id,
              shouldClearSalesAttendees ? [] : linkedContactIds,
            )
          : 0;

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  action: isNew ? "created" : "updated",
                  meeting: flattenMeeting(meeting),
                  attendees: linkedAttendees,
                  contacts_created: contactsCreated,
                  attendees_removed: attendeesRemoved,
                  attendees_reconciled: shouldReconcileAttendees,
                  is_internal_only: derivedInternalOnly ?? null,
                  ...inferredNote,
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
    "reconcile_calendar_snapshot",
    {
      title: "Reconcile Calendar Snapshot",
      annotations: { title: "Reconcile Calendar Snapshot", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Retire stored events omitted from an authoritative complete calendar snapshot. " +
        "Use only after enumerating every event in the exact provider/account scope and range. " +
        "Never call for a partial, capped, unavailable, or accountless result.",
      inputSchema: z.object({
        calendar_provider: z.string().trim().min(1),
        source_account_id: z.string().trim().min(1).describe("Required opaque account/mailbox scope for safe reconciliation"),
        source_calendar_id: z.string().optional(),
        query_range_start: z.string().datetime({ offset: true }),
        query_range_end: z.string().datetime({ offset: true }),
        snapshot_complete: z.literal(true).describe("Must be true only after exhaustive pagination and resource enumeration"),
        retained_events: z.array(z.object({
          calendar_event_id: z.string(),
          source_calendar_id: z.string().optional(),
          calendar_event_uid: z.string().optional(),
          occurrence_key: z.string().optional(),
        })),
      }),
    },
    async (args) => {
      try {
        const rangeStart = new Date(args.query_range_start);
        const rangeEnd = new Date(args.query_range_end);
        if (Number.isNaN(rangeStart.getTime()) || Number.isNaN(rangeEnd.getTime()) || rangeEnd <= rangeStart) {
          return {
            content: [{ type: "text" as const, text: "Error: query_range_end must be later than query_range_start" }],
            isError: true,
          };
        }
        const retired = await storage.reconcileCalendarSnapshot(userId, {
          calendarProvider: args.calendar_provider,
          sourceAccountId: args.source_account_id,
          sourceCalendarId: args.source_calendar_id,
          rangeStart,
          rangeEnd,
          retainedEvents: args.retained_events.map((event) => ({
            calendarEventId: event.calendar_event_id,
            sourceCalendarId: event.source_calendar_id,
            calendarEventUid: event.calendar_event_uid,
            occurrenceKey: event.occurrence_key,
          })),
        });
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              reconciled: true,
              retired_events: retired,
              calendar_provider: storage.normalizeCalendarProvider(args.calendar_provider),
              source_account_id: args.source_account_id,
            }, null, 2),
          }],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    },
  );
}
