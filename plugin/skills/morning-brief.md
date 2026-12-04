# Morning Brief

Generate a structured daily sales briefing combining calendar, email, and sales data.

## Triggers

- "morning brief"
- "what's on today"
- "what's on my plate"
- "daily brief"
- Scheduled: `daily-morning-brief` task

## Steps

### 1. Gather calendar events

Call `get_company_hub` first and read `connector_expectations`. Treat every saved provider/account in the calendar and email lanes as expected even when its native tool is absent from this session. Then use the **calendar connector query pattern** in `system.md`. Enumerate every configured or explicitly expected calendar provider before inspecting tools. Add an `unavailable` `calendar_sources` entry when an expected provider lacks an event-read tool; never omit it. Query every expected provider whose required tools are loaded.

Use the half-open local-time range from today at 00:00 through the day after tomorrow at 00:00 in the user's timezone so both Today and Tomorrow are covered.

**Google Calendar path:**

- Discover whether `gcal_list_calendars` and `gcal_list_events` are loaded. If so, call `gcal_list_calendars`, filter Google system calendars, then call `gcal_list_events` for each qualifying calendar with the exact bounds and `singleEvents: true`.
- Exhaust supported pagination for every calendar. A primary-calendar fallback after calendar listing fails is `partial`, not `complete`.

**Microsoft 365 path:**

- When `outlook_calendar_search` is loaded, call it for every event overlapping the exact local-time range. Prefer structured bounds; otherwise include both ISO bounds and the user's timezone in the request and verify coverage.
- Exhaust supported pages and include every calendar in the user's configured connector scope, including selected shared calendars.
- Call `read_resource` for every selected event when its search result exposes a readable resource. Use the hydrated resource as authoritative for attendees and lifecycle, preserve `iCalUId` unchanged as `calendar_event_uid` plus the provider occurrence identity, and treat attendees as complete only after authoritative full-resource hydration. Mark full reads incomplete if a required resource cannot be read.
- `find_meeting_availability` is for free/busy availability only. Never use it, `outlook_email_search`, `chat_message_search`, or meeting-summary search as calendar event evidence.

**Other calendar provider path:**

- Use another connector only when its loaded tool descriptions prove bounded event search or listing for the requested range.
- Query every configured calendar, exhaust pagination, and use the provider's full-event read tool when one exists. If a connector caps the result, split the range into smaller non-overlapping ranges when supported; otherwise mark the provider `partial`. Record the stable connector key and exact tool coverage; do not claim blanket support for unknown connectors.

Maintain one internal ledger entry for every expected provider/account pair. When calling `generate_morning_brief`, project it into `calendar_sources` using the tool's exact fields:

```json
{
  "provider": "microsoft_365",
  "account_id": "<opaque account ID, optional>",
  "query_status": "complete|partial|unavailable|failed",
  "query_range_start": "2026-08-20T00:00:00-07:00",
  "query_range_end": "2026-08-22T00:00:00-07:00",
  "resources_queried": ["<opaque calendar IDs>"],
  "resource_enumeration_complete": true,
  "pagination_complete": true,
  "full_reads_complete": true,
  "items_found": 0,
  "items_supplied": 0,
  "error_code": "<optional stable error code>"
}
```

Track resource enumeration, pagination, and required full-read completion while building the ledger. `resources_queried` contains opaque calendar IDs or scope identifiers. Set `resource_enumeration_complete: true` only after every expected calendar from `connector_expectations` was queried or the provider tool explicitly guarantees full-account scope. An unenumerable shared calendar or capped query that cannot prove full scope is `partial`. Set `pagination_complete` and `full_reads_complete` independently from resource enumeration. `items_found` is the raw fully paginated result count. `items_supplied` is the number of normalized, filtered items attributed to that source in `calendar_events`; after cross-provider deduplication, attribute each retained item to exactly one source so the supplied counts sum to the payload length. Set `query_status: "complete"` only when that provider/account covered the full range, every expected calendar, every page, and all required resource reads. If multiple providers or accounts are configured, query all of them. Merge results and deduplicate first by provider-qualified event identity, then by normalized title plus start plus end.

Before building `calendar_events` or calling `generate_morning_brief`, call `sync_calendar_event` for every returned event row, including active rows and every supplied cancellation, deletion, decline, or attendee-removal lifecycle transition. Preserve opaque provider/account/calendar identity, connector-supplied URL, `iCalUId` as `calendar_event_uid`, and connector-supplied occurrence identity. Pass lifecycle fields only when supplied. Pass attendee `is_internal` and event `is_internal_only` only from verified mailbox/domain context, and pass `attendees_complete: true` only when the receiving schema supports it and full-resource hydration proved completeness. Sync all rows before filtering provider-cancelled/deleted or current-user-declined events from the brief. After syncing every event for one provider/account source, call `reconcile_calendar_snapshot` only when its ledger is complete, resource-enumerated, fully paginated, and account-scoped. Pass its exact query range and every retained event identity. Never reconcile a partial, capped, unavailable, failed, or accountless snapshot. This retires stored events omitted by search, including deletions absent from search results.

Set `calendar_query_status` after the connector calls:

- `complete`: Every expected provider/account and calendar completed the full time-range query, even if the result is empty.
- `partial`: At least one provider/account or calendar succeeded, but another failed, was truncated, or could not be queried.
- `unavailable`: No connected calendar read tool is available.
- `failed`: Calendar tools were available, but no full or partial query succeeded.

The aggregate is `complete` only when every expected provider/account ledger entry is complete. Never infer `complete` from an empty result. Never say there are no meetings today unless the aggregate is complete and the normalized timed-event list for today, including internal-only timed meetings, is empty.

Format each timed event as:
```json
{
  "provider": "microsoft_365",
  "account_id": "<opaque connector account ID, optional>",
  "event_id": "<opaque connector event ID>",
  "title": "Meeting title",
  "start": "ISO 8601 with timezone offset",
  "end": "ISO 8601 with timezone offset",
  "attendees": ["email1@example.com"],
  "location": "optional",
  "description": "optional",
  "calendar_id": "<opaque connector calendar ID>",
  "calendar_event_uid": "<connector-supplied stable UID, optional>",
  "occurrence_key": "<connector-supplied occurrence identity, optional>",
  "source_url": "<connector-supplied URL only>",
  "is_all_day": false,
  "calendar_status": "confirmed|tentative|cancelled|deleted, optional",
  "user_response_status": "accepted|tentative|declined, optional",
  "is_cancelled": false
}
```

Treat the provider plus each connector ID as the identity. Keep the opaque component unchanged. Use a `provider:<opaque-id>` serialization only where a single provider-qualified string is needed. Preserve `source_url` only when the connector supplied it; never construct a provider URL.

Classify attendees against the user's verified mailbox addresses and company domains from Company Hub context. Mark an attendee `is_internal` only from that authoritative context, and treat an event as `is_internal_only` only when every non-self attendee is authoritatively internal. Never create prospect contacts, sales-prep content, or post-meeting sales automation for coworkers. Keep internal-only timed meetings in `calendar_events`, the agenda, and the meeting count so they cannot lead to a false "No meetings scheduled" result. If classification is uncertain, do not guess.

Keep all-day events out of the timed `calendar_events` array and present them separately as:
```json
{
  "provider": "microsoft_365",
  "account_id": "<opaque connector account ID, optional>",
  "calendar_id": "<opaque connector calendar ID>",
  "event_id": "<opaque connector event ID>",
  "title": "Company offsite",
  "is_all_day": true,
  "source_calendar_name": "Team Calendar",
  "source_url": "<connector-supplied URL only>"
}
```

### 2. Gather recent emails

Enumerate every configured or explicitly expected email provider before inspecting tools. Add an `unavailable` `email_sources` entry when an expected provider lacks search or full-read capability; never omit it. Query the last 24 hours from every expected provider whose required tools are loaded. Do not assume Gmail and do not stop after the first provider succeeds.

Capture `email_query_as_of` immediately before the first email provider query. Use that instant as the common upper bound for every provider's 24-hour range and pass it unchanged to `generate_morning_brief`.

**Google Workspace path:**

- Discover the loaded identity and search tools, commonly `gmail_get_profile` and `gmail_search_messages`, plus a full-thread or full-message reader such as `gmail_get_thread`, `get_thread`, `gmail_get_message`, or `get_message`.
- Search the exact 24-hour range when supported, or use `newer_than:1d` with the current local boundary noted in the ledger. Exhaust supported pagination.
- Treat search results as locators. Fully read each selected message or thread used for categorization, relationship state, or an action recommendation.

**Microsoft 365 path:**

- Call `outlook_email_search` with the exact 24-hour bounds and relevant mailbox scope. Include a shared mailbox only when the user configured it and the connector returns it.
- Query authoritative received/Inbox and Sent scopes separately when the tool supports folder or scope filtering. Otherwise use connector-reported mailbox identity or direction; never infer direction from display names, snippets, or address position alone.
- Exhaust supported pagination and call `read_resource` for each selected message or conversation used in the brief.
- Normalize with stable `provider`, opaque `account_id`, raw opaque `message_id`, supplied RFC `internetMessageId` unchanged as `internet_message_id`, opaque `conversation_id`, and connector-supplied `source_url`. Map a supplied boolean `isRead` or `is_read` to `is_unread = !isRead`; omit `is_unread` when no authoritative read flag exists. Never parse or fabricate an ID.

**Other email provider path:**

- Use another connector only when its loaded tool descriptions prove bounded search and full-message or full-conversation reads. Exhaust pagination and record the stable connector key. For any provider, split a capped range into smaller non-overlapping ranges when supported; otherwise mark it `partial`.

For every expected provider/account pair, maintain an internal ledger with exact range, status, `pagination_complete`, `full_reads_complete`, `resource_enumeration_complete`, opaque `resources_queried`, raw `items_found`, and normalized `items_supplied`. Preserve expected mailboxes/scopes from `connector_expectations`. Set `resource_enumeration_complete: true` only after every expected mailbox/scope was queried or the provider explicitly guarantees full-account scope; an unenumerable shared mailbox or capped query that cannot prove full scope is `partial`. After filtering and deduplication, attribute every retained message to exactly one source so `items_supplied` sums to the `recent_emails` payload length. When calling `generate_morning_brief`, project the ledger into `email_sources` using `provider`, optional opaque `account_id`, `query_status`, `query_range_start`, `query_range_end`, `resources_queried`, `resource_enumeration_complete`, `pagination_complete`, `full_reads_complete`, `items_found`, `items_supplied`, and optional `error_code`. Use the same `complete`, `partial`, `unavailable`, and `failed` meanings as calendar. Set aggregate `email_query_status` to `complete` only when every expected provider/account is complete.

Filter excluded domains, billing notices, newsletters, automated messages, and transactional traffic. Format each selected message as:
```json
{
  "provider": "microsoft_365",
  "account_id": "<opaque connector account ID, optional>",
  "message_id": "<opaque connector ID>",
  "internet_message_id": "<connector-supplied RFC Internet Message ID, optional>",
  "conversation_id": "<opaque connector conversation ID, optional>",
  "from": "sender@example.com",
  "to": "user@example.com",
  "subject": "Email subject",
  "date": "ISO 8601",
  "body_preview": "First 200 characters",
  "is_unread": true,
  "source_url": "<connector-supplied URL only>"
}
```

Keep every opaque ID unchanged and preserve `source_url` only when supplied by the connector.

### 3. Generate the brief

Call the **CloseDeals MCP** tool:

```
generate_morning_brief(
  calendar_events: [array from step 1],
  calendar_query_status: "complete | partial | unavailable | failed",
  calendar_sources: [per-provider entries from step 1],
  recent_emails: [array from step 2],
  email_query_as_of: "<captured ISO timestamp immediately before the email query>",
  email_query_status: "complete | partial | unavailable | failed",
  email_sources: [per-provider entries from step 2]
)
```

This merges connector data with sales data (open deals, overdue tasks, cold contacts, stale deals) and returns a structured brief.

### 4. Check data freshness and handle degradation

Before presenting, assess what data is available and add appropriate caveats. The principle: **never present an empty brief with no explanation. Always tell the user what's missing and how to fix it.**

**Scenario 1: Calendar query complete and fresh data available**
Generate the full brief normally. No caveats needed.

**Scenario 2: Email data is stale (>24 hours old), partial, unavailable, or failed**
Generate the brief from whatever data IS available, but prepend:
```
Heads up: I could not fully verify recent email across [affected provider or providers]. This brief may be missing recent conversations. [If stale: The newest verified email data is X hours/days old.]

Check that each email connector you use is enabled for this task and that Data & Context Refresh is running in Claude. If you have not set it up yet, say "schedule tasks walkthrough" and I'll walk you through it.
```
Continue with the brief using available data. Do NOT skip the brief entirely.

**Scenario 3: Calendar query is unavailable or failed**
Generate the brief without meeting context, but note:
```
I could not verify your calendar for today, so I cannot confirm whether you have meetings scheduled.

Check that every calendar connector you use is enabled for this task. If you have not set it up yet, say "schedule tasks walkthrough" and I'll walk you through it.
```
Continue with pipeline, tasks, and whatever else is available.

**Scenario 4: Calendar query is partial**
Present any meetings that were found, but prepend:
```
I found some calendar data, but I could not verify every connected calendar. There may be additional meetings not shown here.
```
Do not state that open time is free or that no other meetings exist.

**Scenario 5: No data at all (new account, no ingestion tasks set up)**
Don't generate an empty brief. Instead:
```
I don't have any email, calendar, or activity data yet. This usually means the scheduled tasks have not been set up in Claude.

These tasks are what keep me informed. Without them, I can't build your morning brief, prep you for meetings, or track your pipeline activity.

Say "schedule tasks walkthrough" and I'll walk you through setting them up. It takes about 5 minutes and you only do it once.
```

**Scenario 6: Partial data (some tasks running, others not)**
Generate the brief from what's available and note the gaps at the top:
```
Note: [specific provider and capability gap]. Say "schedule tasks walkthrough" to set up the missing pieces.
```
Examples:
- "I have your calendar but not your emails. Meeting prep will work but I'm missing recent email activity."
- "I have email activity, but I could not verify your calendar. I can show pipeline and contacts, but I cannot confirm today's meetings."

### 5. Present the brief

Render the brief as a CloseDeals artifact: call `get_artifact_style(kind: "morning_brief")` and follow the contract it returns (layout, stylesheet, and the wording rules below). If the client cannot create artifacts, give the same sections as markdown. The brief covers:

**Today**
- Meetings with prep notes (link to meeting-prep skill for deeper prep)
- Overdue tasks requiring attention
- Follow-ups due today
- Unanswered emails tied to opportunities

**Tomorrow**
- Calendar preview
- Tasks due tomorrow

**This Week**
- Pipeline summary (total deals, total value by stage)
- Cold contacts needing re-engagement
- Approaching deadlines

**Horizon**
- Deals expected to close this month/quarter

If any non-calendar section is empty, state "Nothing here" rather than omitting the section. For meetings, name the day inside the same sentence that carries the empty-calendar phrase, because a sentence with no day word is read as a claim about today. In the Today section, say "No meetings scheduled today" only when `calendar_verification.empty_day_verified` is true. In the Tomorrow calendar preview, say "No meetings scheduled tomorrow" only when `calendar_verification.is_complete` is true and the calendar query returned no events for tomorrow. In every other case say "Calendar not verified." Use the literal words "today" and "tomorrow". Do not substitute a weekday name or a calendar date, such as "No meetings scheduled Sept 8", because that carries no day word and is treated as an unverified claim about today.

### 6. Send scheduled email delivery when requested

If the scheduled task configuration requests email delivery, render only the brief body as simple semantic HTML (headings, paragraphs, lists, and links). Do not build the full email chrome yourself. Call `send_email` with `email_type: "morning_brief"`, the subject, `html_body`, a plain text fallback if available, and the exact `calendar_verification` returned by `generate_morning_brief`. The delivery tool rejects an empty-calendar claim about today, or one that names no day, unless `calendar_verification.empty_day_verified` is true, and rejects an empty-calendar claim about tomorrow unless `calendar_verification.is_complete` is true. The CloseDeals server applies the branded email shell before Resend sends it. The email is separate from the artifact in step 5: never paste the artifact's HTML or stylesheet into `html_body`.

This CloseDeals transactional delivery is separate from writing through a connected mailbox. Capability-gate any requested mailbox action immediately before use. Discover the exact loaded Gmail or other provider draft/send/reply/forward tool. For Microsoft 365 mail, use only the matching loaded `outlook_create_draft`, `outlook_create_reply_draft`, `outlook_create_reply_all_draft`, `outlook_update_draft`, `outlook_send_draft`, `outlook_send_mail`, or `outlook_forward_mail`; for calendar, use only `outlook_create_event`, `outlook_update_event`, `outlook_delete_event`, or `outlook_respond_to_event`. Require connector/admin policy and user approval, and claim only the action confirmed by a successful tool result.

### 7. Enable immediate action

After presenting the brief, let the user act on items conversationally:
- "Draft a follow-up to [contact]" -- invoke the email-drafting skill
- "Prep me for the [meeting]" -- invoke the meeting-prep skill
- "Snooze that task until Friday" -- call `snooze_task(id, until)`
- "Mark that task done" -- call `complete_task(id)`
- "Tell me more about the [deal]" -- call `get_deal(id)` for details

## Error Handling

- If no calendar connector is available, call `generate_morning_brief` with `calendar_query_status: "unavailable"`, generate the brief from sales data, and note that the calendar was not verified.
- If a calendar connector call fails, use `failed` or `partial` as appropriate. Never convert a connector error into zero meetings.
- If one configured calendar provider succeeds and another does not, preserve both `calendar_sources` entries and use aggregate `partial`. Do not claim an open time is free.
- If no email connector is available, set `email_query_status` to `unavailable`, generate the brief without email data, and note the gap. Direct users to "schedule tasks walkthrough" to set up Data & Context Refresh.
- If one configured email provider succeeds and another does not, preserve both `email_sources` entries and use aggregate `partial`. Do not imply that the relationship view is complete.
- If a provider search succeeds but pagination or required full reads do not, mark that provider `partial`, not `complete`.
- If the MCP server is unreachable, notify the user: "CloseDeals server is currently unavailable. Please try again shortly."
- See Step 4 above for detailed degradation scenarios covering stale data, missing data, and partial data.

## Example Prompts

- "Good morning, what's on my plate?"
- "Give me my morning brief"
- "What do I need to focus on today?"
