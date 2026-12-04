/**
 * The morning-brief skill, served over MCP as skill://closedeals/morning-brief/.
 * Model-facing workflow; the visual contract stays in get_artifact_style and
 * the payload contract stays in generate_morning_brief's schema.
 */
export const MORNING_BRIEF_SKILL_FILES: Record<string, string> = {
  "SKILL.md": `---
name: morning-brief
description: Build the user's CloseDeals morning brief from their calendar, email and sales data. Use when the user asks for their morning brief or daily brief, or when a scheduled morning run builds or emails it.
---

# Morning brief

One screen that tells the user what matters today: the meetings, what is overdue, who is waiting on a reply, and where the pipeline stands. The brief is only trustworthy if it is honest about what it could read, so an unread calendar is never shown as an empty day.

## 1. Know what to read

Call get_company_hub. connector_expectations is the minimum set of calendar and mail providers, accounts and resources to read. Discover which connector tools are loaded. An expected source with no read tool is recorded as unavailable, never left out.

## 2. Read the calendar

- Window: today at local 00:00 to the day after tomorrow at local 00:00, so today and tomorrow are both covered.
- Google Calendar: list the calendars, then list events on each one, through every page.
- Microsoft 365: outlook_calendar_search through every page, then read_resource for each event that exposes one. Keep iCalUId unchanged as calendar_event_uid.
- Call sync_calendar_event for every active event and every cancellation or change, before filtering.
- Internal-only meetings stay in the agenda and the count, with no sales prep.
- For each provider and account, record a calendar_sources entry: query_status, the exact range, resources_queried, resource_enumeration_complete, pagination_complete, full_reads_complete, items_found and items_supplied. Set calendar_query_status to complete only when every expected calendar was read in full.

## 3. Read the inbox

- Capture email_query_as_of right before the first mail query, and read the 24 hours before it from every expected mailbox.
- Keep each message's provider, account_id, message_id, conversation_id and is_unread. Outlook isRead becomes is_unread as its inverse. Never guess whether a message was sent or received.
- Record an email_sources entry per provider and account the same way, and set email_query_status.

## 4. Generate and render

- Call generate_morning_brief with calendar_events, calendar_query_status, calendar_sources, recent_emails, email_query_as_of, email_query_status and email_sources.
- Call get_artifact_style with kind morning_brief and follow it exactly, including its wording for empty and unverified calendars.
- Use cached briefings only. A morning brief never builds new ones.
- When the user asked for email delivery or a scheduled run sends it, call send_email with email_type morning_brief, the brief body as simple semantic HTML and the exact calendar_verification generate_morning_brief returned. Never send the artifact's HTML.

## 5. After the brief

Say at most two lines in chat: the one thing that matters most today and the natural next step, such as prepping the first external call with the call-prep skill. The user can act on any item conversationally: prep a meeting, draft a reply, snooze or finish a task.
`,
};
