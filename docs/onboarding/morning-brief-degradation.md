# Morning Brief - Data Freshness & Degradation

This document describes how the morning brief should handle missing or stale data when ingestion scheduled tasks haven't run.

## Data Freshness Check

Before generating the morning brief, call `get_company_hub` and treat `connector_expectations.calendar` and `connector_expectations.email` as the minimum expected provider/account inventories. Then check data freshness by examining the most recent activity timestamps in CloseDeals:

1. **Email data**: Inspect `email_sources`, `email_query_status`, and the returned `email_verification`, then check the newest verified email activity. An empty result is authoritative only when every expected provider completed the requested range.
2. **Calendar data**: Inspect `calendar_sources`, `calendar_query_status`, and the returned `calendar_verification`. Absence of calendar events is not enough to decide that the day is empty.
3. **General activity**: If there are zero activities in the last 7 days and the account is new, the ingestion tasks likely haven't been set up at all.

## Degradation Behavior

### Scenario 1: Calendar query complete and fresh data available

Generate the full brief normally. No caveats needed.

### Scenario 2: Email data is stale, partial, unavailable, or failed

Generate the brief from whatever data IS available, but prepend a notice:

```
Heads up: I could not fully verify recent email across [affected provider or providers]. This brief may be missing recent conversations. [If stale: The newest verified email data is X hours/days old.]

To fix this, make sure your "Data & Context Refresh" scheduled task is running in Claude. If you haven't set it up yet, say "schedule tasks walkthrough" and I'll walk you through it.
```

Continue with the brief using available data. Do NOT skip the brief entirely.

### Scenario 3: Calendar query is unavailable or failed

Generate the brief without meeting context, but note it:

```
I could not verify your calendar for today, so I cannot confirm whether you have meetings scheduled.

Check that every calendar connector you rely on is enabled for this task. If you have not set it up yet, say "schedule tasks walkthrough" and I'll walk you through it.
```

Continue with pipeline, tasks, and whatever else is available.

### Scenario 4: Calendar query is partial

Present any meetings that were found, but prepend:

```
I found some calendar data, but I could not verify every connected calendar. There may be additional meetings not shown here.
```

Do not state that open time is free or that no other meetings exist.

### Scenario 5: No data at all (new account, no ingestion tasks set up)

This is the first-run case. Don't generate an empty brief. Instead:

```
I don't have any email, calendar, or activity data yet. This usually means the scheduled tasks have not been set up in Claude.

These tasks are what keep me informed. Without them, I can't build your morning brief, prep you for meetings, or track your pipeline activity.

Say "schedule tasks walkthrough" and I'll walk you through setting them up. It takes about 5 minutes and you only do it once.
```

### Scenario 6: Partial data (some tasks running, others not)

Generate the brief from what's available and note the gaps at the top:

```
Note: [specific gap]. Say "schedule tasks walkthrough" to set up the missing pieces.
```

Examples:
- "I have your calendar but not your emails. Meeting prep will work but I'm missing recent email activity."
- "I have email activity, but I could not verify your calendar. I can show pipeline and contacts, but I cannot confirm today's meetings."

## Implementation Notes

The `generate_morning_brief` MCP tool accepts optional `calendar_events`, `calendar_query_status`, `calendar_sources`, `recent_emails`, `email_query_as_of`, `email_query_status`, and `email_sources`. Capture `email_query_as_of` immediately before the first email provider query. The calendar ledger covers the half-open local range from today at 00:00 through the day after tomorrow at 00:00 so Today and Tomorrow are both verified. Each source entry names the provider and optional account, records the exact query range, opaque `resources_queried`, `resource_enumeration_complete`, `pagination_complete`, and `full_reads_complete`, carries raw `items_found` plus normalized `items_supplied`, and uses `complete`, `partial`, `unavailable`, or `failed`. Resource enumeration is complete only after every expected calendar/mailbox/scope from `connector_expectations` was queried or the connector guarantees full-account scope; unenumerable shared resources and capped queries are partial. An omitted aggregate status is treated as unverified. Explicit legacy aggregate status remains accepted for previously installed tasks, but every updated multi-provider task must pass one source entry for every expected provider or account.

Before generation, sync every returned active calendar event and every supplied lifecycle row through `sync_calendar_event`. Keep verified internal-only timed meetings in the agenda and meeting count so they cannot produce a false zero-meeting result; suppress only prospect-contact creation, sales prep, and post-meeting sales automation for those events. For Microsoft 365 email, preserve stable provider/account identity, raw opaque `message_id`, supplied RFC `internetMessageId` as `internet_message_id`, opaque conversation ID, and connector-supplied URL; map a supplied boolean `isRead` or `is_read` to `is_unread = !isRead`.

The backend may say there are zero meetings only when a nonempty source ledger is present, every expected `calendar_sources` entry is `complete`, each complete row passes range/resource/count validation, and any legacy aggregate is also complete and neither connector data nor stored meetings contains a timed meeting, including an internal-only timed meeting, for the user's local day. The same fail-closed rule applies to a claim that no recent email exists. A legacy aggregate `complete` flag without a source ledger is unverified and cannot authorize an empty-result claim. Missing tools, connector errors, partial results, and an omitted aggregate status must be presented as unverified, never as a verified empty result.

The presentation layer still adds the user-facing freshness caveat, while the MCP tool enforces both empty-result safety boundaries and returns `calendar_verification` and `email_verification` metadata with the normalized per-provider source ledgers. Pass that exact `calendar_verification` to `send_email` for Morning Brief delivery; the delivery tool rejects an empty-calendar claim about today, or one that names no day, unless `empty_day_verified` is true, and rejects an empty-calendar claim about tomorrow unless `is_complete` is true.

## Key Principle

Never present an empty brief with no explanation. Never convert a missing or failed calendar query into a claim that the user has no meetings. Tell the user whether calendar access was complete, partial, unavailable, or failed, plus the exact connector or scheduled-task action that can restore verification.
