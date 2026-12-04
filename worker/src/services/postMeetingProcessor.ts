/**
 * Post-Meeting Processor (Worker port)
 *
 * Full post-meeting workflow that processes meeting notes/transcripts:
 * 1. Accept action items, follow-up email, and deal stage suggestion from Claude
 * 2. Create Task records from provided action items
 * 3. Stage a follow-up email draft in email_send_log (status='draft')
 * 4. Return deal stage suggestion (does NOT auto-apply, matches Node reference)
 * 5. Log a meeting activity on each associated contact
 *
 * Claude does the analysis. This module does the DB work.
 *
 * Worker port of server/services/postMeetingProcessor.ts.
 */
import { storage } from "../storage";
import { POST_MEETING_PROCESSED_KEY } from "./meetingMatcher";
import type { Contact, Meeting, Task } from "../schema";

// ============================================================================
// Types (match the shapes in worker/src/mcp/stubs.ts exactly)
// ============================================================================

export interface PostMeetingParams {
  /** Ids of open tasks the call or a later email shows are done. */
  completedTaskIds?: string[];
  actionItems?: Array<{
    description: string;
    assignee?: string;
    due_date?: string;
    priority?: string;
  }>;
  followUpEmail?: { subject: string; body: string };
  dealStageSuggestion?: {
    stage: string;
    confidence?: number;
    reasoning?: string;
  };
}

export interface PostMeetingResult {
  meetingId: string;
  meetingTitle: string;
  tasksCreated: number;
  tasksSkippedAsDuplicates: number;
  tasksCompleted: string[];
  openTasksForDeal: Array<{
    id: string;
    description: string | null;
    due_date: string | null;
    created_at: string | null;
  }>;
  followUpDraft: {
    toName: string;
    toEmail: string;
    subject: string;
    body: string;
  } | null;
  dealStageSuggestion: {
    dealName: string;
    currentStage: string;
    suggestedStage: string;
    confidence?: number;
    reasoning?: string;
  } | null;
  activitiesLogged: number;
}

type Priority = "low" | "normal" | "high" | "urgent";

interface NormalizedActionItem {
  description: string;
  dueDate: string | null;
  priority: Priority;
  assignee: string | null;
}

// ============================================================================
// Main orchestrator
// ============================================================================

export async function processPostMeetingNotes(
  meetingId: string,
  notes: string,
  userId: string,
  params: PostMeetingParams,
): Promise<PostMeetingResult> {
  const meeting = await storage.getMeeting(meetingId, userId);
  if (!meeting) {
    throw new Error(`Meeting ${meetingId} not found`);
  }

  const attendees = await storage.getMeetingAttendees(meetingId, userId);
  const meetingTitle =
    ((meeting.data as Record<string, unknown>)?.title as string | undefined) ??
    "Untitled Meeting";

  const actionItems: NormalizedActionItem[] = (params.actionItems ?? [])
    .map((item) => ({
      description: String(item.description ?? ""),
      dueDate: normalizeDueDate(item.due_date),
      priority: validatePriority(item.priority),
      assignee: typeof item.assignee === "string" ? item.assignee : null,
    }))
    .filter((item) => item.description.length > 0);

  // Close tasks the caller says are done BEFORE loading the pending set used for dedupe.
  const tasksCompleted = await completeTasks(params.completedTaskIds ?? [], userId);

  const { items: newItems, skipped } = await dropDuplicateActionItems(actionItems, meeting, userId);
  const createdTasks = await createTaskRecords(newItems, meeting, attendees, userId);
  const followUpDraft = await buildFollowUpDraft(params, meeting, attendees, userId);
  const dealStageSuggestion = await buildDealStageSuggestion(params, meeting, userId);
  const activitiesLogged = await logMeetingActivities(
    meeting,
    attendees,
    notes,
    actionItems,
    userId,
  );

  const openTasksForDeal = await loadOpenTasksForDeal(meeting, userId);

  // Mark the meeting as carrying notes so a later lookup for the same contact
  // does not attach a different call's notes to it. Additive JSONB key.
  try {
    await storage.updateMeeting(meeting.id, userId, {
      data: { [POST_MEETING_PROCESSED_KEY]: new Date().toISOString() },
    });
  } catch (err) {
    console.error("[postMeetingProcessor] could not stamp processed marker:", err);
  }

  return {
    meetingId: meeting.id,
    meetingTitle,
    tasksCreated: createdTasks.length,
    tasksSkippedAsDuplicates: skipped,
    tasksCompleted,
    openTasksForDeal,
    followUpDraft,
    dealStageSuggestion,
    activitiesLogged,
  };
}

// ============================================================================
// Helpers
// ============================================================================

/** Accepts YYYY-MM-DD or any string that starts with one (ISO date-times); null otherwise. */
export function normalizeDueDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const head = value.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}/.test(value.trim())) return null;
  const date = new Date(`${head}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== head) return null;
  return head;
}

function normalizeDescription(description: string): string {
  return description.toLowerCase().replace(/\s+/g, " ").trim().replace(/[\s.,;:!?]+$/, "");
}

function taskDescription(task: Task): string | null {
  const d = (task.data as Record<string, unknown> | null)?.description;
  return typeof d === "string" ? d : null;
}

async function completeTasks(ids: string[], userId: string): Promise<string[]> {
  const completed: string[] = [];
  for (const id of Array.from(new Set(ids))) {
    try {
      const task = await storage.getTask(id, userId);
      if (!task) continue;
      const status = (task.data as Record<string, unknown> | null)?.status;
      if (status !== "pending" && status !== "snoozed") continue;
      await storage.completeTask(id, userId);
      completed.push(id);
    } catch (err) {
      console.error("[postMeetingProcessor] completeTask failed:", err);
    }
  }
  return completed;
}

async function dropDuplicateActionItems(
  items: NormalizedActionItem[],
  meeting: Meeting,
  userId: string,
): Promise<{ items: NormalizedActionItem[]; skipped: number }> {
  if (items.length === 0) return { items, skipped: 0 };
  const seen = new Set<string>();
  try {
    const [forMeeting, forDeal] = await Promise.all([
      storage.listTasks(userId, { status: "pending", meetingId: meeting.id, limit: 200 }),
      meeting.dealId
        ? storage.listTasks(userId, { status: "pending", dealId: meeting.dealId, limit: 200 })
        : Promise.resolve([] as Task[]),
    ]);
    for (const task of [...forMeeting, ...forDeal]) {
      const d = taskDescription(task);
      if (d) seen.add(normalizeDescription(d));
    }
  } catch (err) {
    console.error("[postMeetingProcessor] could not load existing tasks for dedupe:", err);
  }
  const kept: NormalizedActionItem[] = [];
  let skipped = 0;
  for (const item of items) {
    const key = normalizeDescription(item.description);
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    kept.push(item);
  }
  return { items: kept, skipped };
}

async function loadOpenTasksForDeal(
  meeting: Meeting,
  userId: string,
): Promise<PostMeetingResult["openTasksForDeal"]> {
  if (!meeting.dealId) return [];
  try {
    const tasks = await storage.listTasks(userId, { status: "pending", dealId: meeting.dealId, limit: 200 });
    const time = (t: Task) => (t.createdAt ? new Date(t.createdAt as unknown as string).getTime() : 0);
    return [...tasks]
      .sort((a, b) => time(b) - time(a))
      .slice(0, 15)
      .map((t) => {
        const data = (t.data ?? {}) as Record<string, unknown>;
        return {
          id: t.id,
          description: taskDescription(t),
          due_date: typeof data.due_date === "string" ? data.due_date : null,
          created_at: t.createdAt ? new Date(t.createdAt as unknown as string).toISOString() : null,
        };
      });
  } catch (err) {
    console.error("[postMeetingProcessor] could not load open tasks for deal:", err);
    return [];
  }
}

function validatePriority(value: unknown): Priority {
  const valid: Priority[] = ["low", "normal", "high", "urgent"];
  if (typeof value === "string" && (valid as string[]).includes(value)) {
    return value as Priority;
  }
  return "normal";
}

function getContactEmail(contact: Contact): string | null {
  const email = (contact.data as Record<string, unknown>)?.email;
  return typeof email === "string" && email.length > 0 ? email : null;
}

function getContactName(contact: Contact): string {
  const name = (contact.data as Record<string, unknown>)?.name;
  return typeof name === "string" && name.length > 0 ? name : "there";
}

// ============================================================================
// Task creation
// ============================================================================

async function createTaskRecords(
  actionItems: NormalizedActionItem[],
  meeting: Meeting,
  attendees: Contact[],
  userId: string,
): Promise<Task[]> {
  const tasks: Task[] = [];

  for (const item of actionItems) {
    let contactId: string | null = null;
    if (item.assignee && attendees.length > 0) {
      const assigneeLower = item.assignee.toLowerCase();
      const matched = attendees.find((a) => {
        const name = ((a.data as Record<string, unknown>)?.name ?? "") as string;
        return name
          .toLowerCase()
          .split(/\s+/)
          .some((part) => part.length > 2 && assigneeLower.includes(part));
      });
      if (matched) contactId = matched.id;
    }
    if (!contactId && attendees.length > 0) {
      contactId = attendees[0].id;
    }

    try {
      const task = await storage.createTask({
        userId,
        contactId,
        dealId: meeting.dealId ?? null,
        meetingId: meeting.id,
        data: {
          description: item.description,
          due_date: item.dueDate,
          priority: item.priority,
          status: "pending",
          type: "action_item",
          auto_generated: true,
          source: "post_meeting_processor",
        },
      });
      tasks.push(task);
    } catch (err) {
      console.error("[postMeetingProcessor] createTask failed:", err);
    }
  }

  return tasks;
}

// ============================================================================
// Follow-up email draft (staged in email_send_log with status='draft')
// ============================================================================

async function buildFollowUpDraft(
  params: PostMeetingParams,
  meeting: Meeting,
  attendees: Contact[],
  userId: string,
): Promise<PostMeetingResult["followUpDraft"]> {
  if (!params.followUpEmail) return null;

  const primary = attendees.find((a) => getContactEmail(a) !== null);
  if (!primary) return null;

  const toEmail = getContactEmail(primary);
  if (!toEmail) return null;

  const toName = getContactName(primary);
  const subject = params.followUpEmail.subject;
  const body = params.followUpEmail.body;

  // Stage the draft in email_send_log so downstream tooling can see and send
  // it. status='draft' keeps it out of the worker claim batch (which only
  // grabs 'queued' and retryable 'failed' rows).
  const emailKey = `post_meeting_followup:${meeting.id}:${primary.id}`;
  try {
    await storage.createEmailSendLog({
      userId,
      emailKey,
      emailType: "post_meeting_followup",
      source: "post_meeting_processor",
      status: "draft",
      payload: {
        meeting_id: meeting.id,
        to_contact_id: primary.id,
        to_email: toEmail,
        to_name: toName,
        subject,
        body,
      },
    });
  } catch (err) {
    // Non-fatal: unique(user_id, email_key) collisions mean a draft is
    // already staged; surface the draft to the caller either way.
    console.error("[postMeetingProcessor] createEmailSendLog failed:", err);
  }

  return { toName, toEmail, subject, body };
}

// ============================================================================
// Deal stage suggestion (returned only, never auto-applied)
// ============================================================================

async function buildDealStageSuggestion(
  params: PostMeetingParams,
  meeting: Meeting,
  userId: string,
): Promise<PostMeetingResult["dealStageSuggestion"]> {
  if (!params.dealStageSuggestion || !meeting.dealId) return null;

  const deal = await storage.getDeal(meeting.dealId, userId);
  if (!deal) return null;

  const dealData = deal.data as Record<string, unknown>;
  const confidenceRaw = params.dealStageSuggestion.confidence;
  const confidence =
    typeof confidenceRaw === "number" ? Math.min(1, Math.max(0, confidenceRaw)) : 0.5;

  return {
    dealName: (dealData?.name as string | undefined) ?? "Unknown Deal",
    currentStage: (dealData?.stage as string | undefined) ?? "unknown",
    suggestedStage: params.dealStageSuggestion.stage,
    confidence,
    reasoning: String(params.dealStageSuggestion.reasoning ?? ""),
  };
}

// ============================================================================
// Activity logging
// ============================================================================

async function logMeetingActivities(
  meeting: Meeting,
  attendees: Contact[],
  notes: string,
  actionItems: NormalizedActionItem[],
  userId: string,
): Promise<number> {
  const meetingTitle =
    ((meeting.data as Record<string, unknown>)?.title as string | undefined) ??
    "Untitled Meeting";

  const activityContent = [
    notes,
    actionItems.length > 0
      ? `\nAction items extracted:\n${actionItems
          .map(
            (ai) =>
              `- ${ai.description}${ai.assignee ? ` (${ai.assignee})` : ""}${ai.dueDate ? ` due ${ai.dueDate}` : ""}`,
          )
          .join("\n")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  // Use the meeting's end time (not now) so repeated processing produces the
  // same dedup key and doesn't create duplicates.
  const activityTime = meeting.endsAt
    ? new Date(meeting.endsAt as unknown as string | Date)
    : new Date();

  let logged = 0;

  if (attendees.length === 0) {
    try {
      await storage.createActivity({
        userId,
        contactId: null,
        dealId: meeting.dealId ?? null,
        meetingId: meeting.id,
        data: {
          type: "meeting",
          direction: "internal",
          subject: `Post-meeting notes: ${meetingTitle}`,
          content: activityContent,
        },
        occurredAt: activityTime,
      });
      logged = 1;
    } catch (err) {
      console.error("[postMeetingProcessor] createActivity (no attendees) failed:", err);
    }
    return logged;
  }

  for (const attendee of attendees) {
    try {
      await storage.createActivity({
        userId,
        contactId: attendee.id,
        dealId: meeting.dealId ?? null,
        meetingId: meeting.id,
        data: {
          type: "meeting",
          direction: "internal",
          subject: `Post-meeting notes: ${meetingTitle}`,
          content: activityContent,
        },
        occurredAt: activityTime,
      });
      logged++;
    } catch (err) {
      console.error("[postMeetingProcessor] createActivity failed:", err);
    }
  }

  return logged;
}
