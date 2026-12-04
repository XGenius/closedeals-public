/**
 * The call-debrief skill, served over MCP as skill://closedeals/call-debrief/.
 * Model-facing workflow; the visual contract stays in get_artifact_style.
 */
export const CALL_DEBRIEF_SKILL_FILES: Record<string, string> = {
  "SKILL.md": `---
name: call-debrief
description: Debrief a sales call after it ends by reading its transcript, then update the deal, create the follow-up tasks and draft the recap email. Use when the user says a call just ended, asks how a call went or what was agreed, or when a scheduled run processes new call transcripts.
---

# Call debrief

CloseDeals reads the call itself. The user should never have to tell it what happened, log the call, move the stage or write the tasks. Find the transcript, understand the call, update everything, and show the user what changed.

## 1. Find the meeting and its transcript

- Resolve the meeting: the one the user named, or the most recent external meeting that ended. get_todays_meetings and search find meetings CloseDeals synced.
- Call get_company_hub for connector_expectations and the user's sales_process, and get_transcript_config for the configured transcript sources. Search only sources whose auto_process is true.
- Google Meet: the transcript is a Google Doc in the meeting organizer's Drive, usually in a "Meet Recordings" folder, titled with the meeting title and date. It can take a while to appear after the call ends. For Microsoft 365, re-read the event with outlook_calendar_search and read_resource, and search SharePoint or OneDrive with sharepoint_search.
- Before reading, call check_processed_transcript with the source identity. If it was already processed, show the existing debrief instead of processing it again.
- If the transcript is not there yet, say so and offer to check again shortly. Only when no source has a transcript at all, ask the user for a few lines of notes.

## 2. Understand the call

Read the whole transcript, plus the latest email thread with the attendees. Pull out:

- What they want, in their own words, with the timestamp when the transcript has one.
- Pains, decision criteria, decision process, budget and timeline signals.
- Objections raised and how they landed.
- Every commitment on each side, with the date said.
- People: who was there, who else was mentioned as involved, and each person's role in the deal.
- Buying signals and risks.

## 3. Decide the deal movement

Compare what happened with the stages in the user's sales_process and with get_deal_context called with the deal_id. Suggest the stage the evidence supports, with your reasoning and a confidence from 0 to 1. A stage change stays a suggestion until the user confirms it; then apply it with update_deal_stage.

## 4. Save it

Call process_meeting_notes once:

- meeting_id when you have it, otherwise contact_id, company_id or deal_id with a title, and meeting_date (the date of the call) so the notes attach to the calendar meeting.
- notes: your structured summary from step 2. transcript: the full transcript text.
- action_items: one per real commitment by the user's side, each with description, assignee, due_date (ISO date, when one was said or is obvious) and priority.
- completed_task_ids: ids of open tasks from get_deal_context that this call or the email since shows are done.
- follow_up_email: subject and body of the recap draft from step 5.
- deal_stage_suggestion: stage, confidence and reasoning.

Then call log_processed_transcript for the source so it is never processed twice. Add new people with upsert_contact, and save durable facts, such as a named decision-maker or a budget figure, with store_intelligence.

## 5. Draft the recap

- get_email_context for the main contact with an intent of post-call recap, for the voice profile and the thread.
- Write it in the user's voice: short, their needs restated in their words, the agreed next steps with dates, and one clear next step. Nothing invented, no mention of AI.
- Save it as a draft in the user's mail connector, threaded to the conversation, when a draft tool is loaded. Never send it without the user's explicit yes. Claim only what a tool result confirmed, and log only the draft or send that succeeded.

## 6. Render

Call get_artifact_style with kind debrief and follow it exactly. After publishing, say at most two lines in chat: the outcome and the next step.
`,
};
