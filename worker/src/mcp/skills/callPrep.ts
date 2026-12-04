/**
 * The call-prep skill, served over MCP as skill://closedeals/call-prep/.
 * Model-facing workflow; the visual contract stays in get_artifact_style.
 */
export const CALL_PREP_SKILL_FILES: Record<string, string> = {
  "SKILL.md": `---
name: call-prep
description: Prepare the user for an upcoming sales call or meeting with a prospect or customer. Use when they ask to prep for a call, a meeting or a person, ask what to know before a meeting, or when a scheduled run preps upcoming external meetings.
---

# Call prep

The user should walk into the call knowing who they are talking to, what that person wants, where the deal stands, and what to leave the call with. CloseDeals has already read past calls and email. Your job is to pull that together with whatever is new since, think it through, and hand the user a plan.

Never ask the user to dictate notes or log anything to build the prep. Read it.

## 1. Find the meeting

- If the user named a meeting, person or company, resolve it. Otherwise take the next meeting with an external attendee.
- Call get_company_hub once. Keep connector_expectations (which calendars and mailboxes to read), the user's products, ICP and sales_process (the stages and what each one means). In a multi-product account, work out which product this meeting is about.
- Read the event from the user's calendar connector: title, start, length, attendees, description and anything attached. get_upcoming_meetings and get_todays_meetings return meetings CloseDeals already synced. Call sync_calendar_event for the event so CloseDeals tracks it.
- A verified internal-only meeting gets no prep. Say so in one line and stop.
- When the meeting starts in under 15 minutes, send the three must-knows in chat first and say the full prep is coming.

## 2. Gather

Run these in parallel where you can. Track every source as complete, partial, unavailable or failed, and never present a partial read as "no history".

- Briefings: for each external attendee and their company, call get_briefing. When it is missing or is_expired, build it from the tools get_briefing names and save it with store_briefing.
- Meeting context: call generate_meeting_brief with the meeting title, time, description, attendee emails and the email threads you read. It returns the contacts, company, deal, recent activity and documents CloseDeals holds.
- The deal: get_deal_context with the deal_id for the open deal, for stage, days in stage, value, close date, open tasks and commitments.
- Email: search every expected mail connector for threads with each attendee and their company domain over the last 90 days, and read the most recent threads in full. Note what they asked for, what was promised on each side, and anything still unanswered.
- Past calls: get_activity_timeline for earlier meetings with this company. When an earlier call's transcript is not in CloseDeals yet, find it in the transcript source get_transcript_config names (Google Meet transcripts are Google Docs in Drive) and read it. Keep the prospect's own words.
- Documents: search with entity_types document_chunks for proposals, pricing, decks or a mutual plan tied to the company.
- Research: when the briefing is thin or old and you have web search, check the company's site and recent news such as funding, hiring, leadership changes and launches. Cite each fact with its date.

## 3. Think before you write

Answer these for yourself first. The prep is only as good as these answers.

- What does this person want, from this call and from the deal? Use their words.
- What stage is this deal really at, judged against the user's own sales_process, whatever stage is recorded? If the two differ, say so.
- What changed since the last conversation?
- What did each side commit to, and is anything overdue on either side?
- Who decides, who influences, and who has not shown up yet?
- What is most likely to stall this deal, and how does the user address it on this call?
- What must the user leave the call with: the next meeting booked, the decision process confirmed, the champion's next step?
- For a first call, which ICP criteria this account meets or misses.

Separate what a source shows from what you infer, and mark the inference.

## 4. Render

Call get_artifact_style with kind call_prep and follow it exactly. Build the call plan to the meeting's real length. Write questions specific to this deal, never a generic discovery list. After publishing, say at most two lines in chat: the one thing that matters most and the next step.

## 5. Save what you learned

- store_briefing when you built or refreshed a briefing.
- store_intelligence for durable new facts from research or email, such as a new decision-maker, a budget figure or a funding round. Do not store the prep itself.
- Do not create tasks or change the deal stage during prep. That happens in the debrief, after the call.

## After the call

Tell the user the debrief is automatic: once the transcript lands, the call-debrief skill reads it, updates the deal and drafts the recap.
`,
};
