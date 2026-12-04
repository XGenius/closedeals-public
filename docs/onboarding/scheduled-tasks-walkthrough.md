# Schedule Tasks Walkthrough

Guide the user through creating CloseDeals scheduled tasks in Claude. Every CloseDeals behavior can run two ways: on demand when the user asks, or proactively through a scheduled task. Do not imply that only some behaviors are automated.

CloseDeals is a sales intelligence layer, NOT a CRM. Never call it a CRM.

## Claude Scheduling Constraints

- Claude scheduled tasks cannot run more often than hourly. Never recommend 15-minute or 30-minute schedules.
- Claude accounts have a limited number of scheduled task slots.
- Scheduled tasks run remotely at their configured times; the user's computer and the Claude app do not need to remain open.
- Prefer consolidated scheduled tasks that batch multiple CloseDeals functions in one run.
- Ask whether the user wants each recommended automation running on an ongoing basis. If they decline, leave that behavior on demand.
- If the user wants separate tasks instead of a combined task, every separate task still uses an hourly-or-slower cadence.

## Connector Rules For Every Task

- Enumerate every configured or explicitly expected provider/account at the start of every run, then inspect tools. Route calendar, email, files, transcripts, chat, and writes as separate capability lanes. Add an `unavailable` ledger row when an expected provider/account lacks the required read tool; never omit it.
- Query every expected provider/account with verified tools for the requested lane. Maintain one ledger entry per provider/account with the exact scope, `complete`, `partial`, `unavailable`, or `failed` status, opaque `resources_queried`, `resource_enumeration_complete`, `pagination_complete`, `full_reads_complete`, raw `items_found`, and normalized `items_supplied`. `resources_queried` contains opaque calendar/mailbox IDs or scope identifiers. Set `resource_enumeration_complete: true` only after every expected resource was queried or the provider tool explicitly guarantees full-account scope. Preserve expected resources from `connector_expectations`; if a shared calendar/mailbox cannot be enumerated or a capped search cannot prove full scope, mark that source `partial`. The aggregate is complete only when every expected provider/account is complete.
- Exhaust pagination. If a connector caps or truncates a range, split it into smaller non-overlapping ranges when supported; otherwise mark that provider `partial`.
- For Microsoft 365, use `outlook_email_search`, `outlook_calendar_search`, `find_meeting_availability`, `sharepoint_search`, `sharepoint_folder_search`, `chat_message_search`, and `read_resource` only for their documented lanes. `find_meeting_availability` cannot replace event search. Email or Teams results cannot verify a calendar.
- For Google Workspace, discover the loaded tools each run. Common candidates include `gmail_get_profile`, `gmail_search_messages`, `gmail_get_thread`, `get_thread`, `gmail_get_message`, `get_message`, `gmail_create_draft`, `gcal_list_calendars`, and `gcal_list_events`. Use only tools actually loaded.
- Use another connector only when its loaded tool descriptions prove the needed search, full-read, or write capability. Do not claim blanket support.
- Keep connector IDs opaque and preserve separate provider metadata. Preserve only connector-supplied source URLs. Never synthesize a provider link.
- Capability-gate writes immediately before use. Discover the exact loaded Gmail or other provider draft/send/reply/forward tool. For Microsoft 365 mail, use only the matching loaded `outlook_create_draft`, `outlook_create_reply_draft`, `outlook_create_reply_all_draft`, `outlook_update_draft`, `outlook_send_draft`, `outlook_send_mail`, or `outlook_forward_mail`; for calendar, use only `outlook_create_event`, `outlook_update_event`, `outlook_delete_event`, or `outlook_respond_to_event`. Require connector/admin policy and user approval, and claim only the action confirmed by a successful tool result.

## Behavior

1. Explain that everything can be run on demand or scheduled.
2. Recommend a consolidated working-hours automation to conserve scheduled-task slots.
3. Ask for the user's preferred morning brief time and normal working hours.
4. Ask whether they want the recommended ongoing automations scheduled now.
   Then ask about follow-up autopilot as three separate questions: whether they want Claude to write follow-ups and replies to prospects, whether those should be Gmail drafts (recommended) or sent automatically, and how often it should run. Save their answers with `set_follow_up_automation` and schedule Task 5.
5. Create or walk through only the tasks they want running. Saved task prompts are independent copies: template updates do not rewrite them. If an existing task lacks the current `2026-08-20-provider-native-v1` marker, edit its saved instructions or recreate it from the current prompt.
6. Track anything left on demand so it can be scheduled later.
7. At the end, summarize what is scheduled and what remains on demand.

## Triggers

- "set up my scheduled tasks"
- "schedule CloseDeals tasks"
- "CloseDeals task walkthrough"
- "schedule tasks walkthrough"
- "automate my follow-ups", "have Claude draft or send my follow-ups" (Task 5)
- Triggered from company-hub-setup onboarding flow (Step 12)
- Triggered from morning brief when ingestion data is missing

## Before You Start

Say: "Everything CloseDeals does can be requested on demand or scheduled to run proactively. Claude schedules can run at most once an hour, and scheduled-task slots are limited, so I recommend batching the working-hours automations into one hourly task. Do you want the recommended ongoing schedule, or should we keep any of these on demand only?"

Then ask for:

- Morning brief time, default 7:00 AM
- Working hours for the hourly automation, default weekdays 8:00 AM to 6:00 PM

---

## Recommended Scheduled Tasks

### Task 1: Morning Brief

Say: "This gives you a daily sales brief with pipeline, verified meetings, tasks, follow-ups, emails, and anything that needs attention. You can also ask for it on demand any time."

**Prompt to paste:**
```
Generate my CloseDeals morning brief.

CloseDeals automation contract: 2026-08-20-provider-native-v1.

At the start, call get_company_hub and read connector_expectations. Treat every saved provider/account as expected even if its native tool is missing in this session. Then inspect loaded tools and build separate calendar and email capability lanes. Query every configured provider I use in each lane, not only the first provider that succeeds.

Calendar: query the half-open two-day local window from today at 00:00 through the day after tomorrow at 00:00 before generating Today and Tomorrow. For Google Calendar, discover and use gcal_list_calendars plus gcal_list_events when loaded, query every qualifying calendar, and exhaust pagination. For Microsoft 365, use outlook_calendar_search for overlapping events and read_resource for every selected event when its result exposes a readable resource. Use hydrated resources as authoritative for attendees and lifecycle; preserve iCalUId unchanged as calendar_event_uid plus provider occurrence identity. Treat attendees as complete only after authoritative full-resource hydration, and pass attendees_complete true only when the receiving schema supports it and hydration succeeded. Pass lifecycle fields only when the connector actually supplied them. Classify attendee is_internal from verified current-mailbox and organization-domain context, and set event is_internal_only only when authoritative. Never create prospect contacts, sales-prep content, or post-meeting sales automation for verified internal-only meetings, but keep their timed events in the agenda and meeting count. find_meeting_availability is availability-only and cannot replace event search. Do not use email, Teams, or meeting-summary results as calendar evidence. Use another connector only when its loaded tools prove bounded event reads. Before generating the brief, call sync_calendar_event for every returned active event and every supplied lifecycle row, then filter only cancelled, deleted, or current-user-declined events from calendar_events.

Email: capture email_query_as_of immediately before the first provider query and use it as the common upper bound. Query the preceding 24 hours from every configured provider with verified search and full-read tools. For Google Workspace, discover loaded Gmail search and full-message or full-thread readers such as gmail_search_messages, gmail_get_thread, get_thread, gmail_get_message, or get_message. For Microsoft 365, use outlook_email_search plus read_resource and query authoritative received/Inbox and Sent scopes separately when supported; otherwise use only connector-reported mailbox identity or direction and never guess direction. Preserve stable provider/account, raw opaque message_id, supplied RFC internetMessageId unchanged as internet_message_id, opaque conversation_id, and connector-supplied source_url. Map supplied boolean isRead or is_read to is_unread = !isRead; omit is_unread when unavailable. Treat search results as locators, exhaust pagination, and fully read selected messages used for categorization or recommendations.

Keep internal per-provider/account ledgers with exact range, complete/partial/unavailable/failed status, `pagination_complete`, `full_reads_complete`, and resource-enumeration completeness. Record raw items_found plus normalized items_supplied, and attribute each retained deduplicated payload item to one source so supplied counts sum to the payload length. Pass the ledgers to generate_morning_brief as calendar_sources and email_sources, using provider, optional opaque account_id, query_status, query_range_start, query_range_end, resources_queried, resource_enumeration_complete, pagination_complete, full_reads_complete, items_found, items_supplied, and optional error_code. Also pass email_query_as_of unchanged. `resources_queried` contains opaque calendar/mailbox IDs or scope identifiers. Set resource_enumeration_complete true only after every expected resource from connector_expectations was queried or the provider explicitly guarantees full-account scope; otherwise mark partial. The aggregate is complete only when every expected provider/account is complete. Keep source IDs opaque with separate provider metadata, and preserve connector-supplied source URLs only.

Call generate_morning_brief with calendar_events, calendar_query_status, calendar_sources, recent_emails, email_query_as_of, email_query_status, and email_sources. Calendar events use provider, account_id, calendar_id, event_id, and connector-supplied source_url. Recent emails use provider, account_id, raw message_id, supplied internet_message_id, conversation_id, is_unread, and connector-supplied source_url. Never say I have no meetings unless every expected calendar provider/account completed the full two-day range and the merged timed-event list for today, including verified internal-only timed meetings, is empty. Include pipeline, tasks, stale items, pending follow-ups, and email threads categorized as HOT, WARM, WAITING, or STALE. Present Today, Tomorrow, This Week, and Horizon. Filter billing notices, transactional emails, newsletters, automation, and excluded domains. Then call CloseDeals send_email with email_type 'morning_brief', semantic HTML, and the exact calendar_verification returned by generate_morning_brief for configured brief delivery. Name the day inside every empty-calendar sentence using the literal word today or tomorrow, never a weekday name or a date. It rejects an empty-calendar claim about today, or one that names no day, unless calendar_verification.empty_day_verified is true, and rejects one about tomorrow unless calendar_verification.is_complete is true. Suggest the highest-value next action.
```

**Recommended frequency:** Daily at the user's preferred morning brief time.

---

### Task 2: Working-Hours Sales Automation

Say: "This is the important bundled task. It runs once an hour during working hours and batches pre-meeting prep, post-meeting follow-up, webhook ingestion, and high-priority follow-up or email draft prep into one scheduled run so we do not waste scheduled-task slots. Each behavior can also be requested on demand."

**Prompt to paste:**
```
Run my CloseDeals working-hours sales automation in one pass.

CloseDeals automation contract: 2026-08-20-provider-native-v1.

1. Capability map: call get_company_hub and read connector_expectations for the minimum calendar/email provider-account inventories. Then call get_transcript_config and use its saved source list plus auto_process values as the transcript/file inventory. Enumerate every configured or explicitly expected provider/account, inspect loaded tools, and keep calendar, email, files, transcripts, chat, and writes as separate lanes. Add an unavailable ledger entry when an expected enabled source lacks the required read tool; never omit it. Skip auto_process false transcript/file sources without searching, reading, or logging items and report them as configured disabled.
2. Calendar and meeting sync: query now through the next 24 hours plus meetings that ended in the last 3 hours. Discover gcal_list_calendars plus gcal_list_events for Google Calendar. For Microsoft 365 use outlook_calendar_search plus read_resource for every selected event with a readable resource. Use hydrated resources as authoritative for attendees and lifecycle, preserve iCalUId unchanged as calendar_event_uid plus provider occurrence identity, and treat attendees as complete only after authoritative full-resource hydration. Classify attendee is_internal from verified current-mailbox and organization-domain context, and set event is_internal_only only when authoritative. Never create prospect contacts or prep briefs for verified internal-only meetings. Pass attendees_complete true only when the receiving schema supports it and hydration succeeded. find_meeting_availability cannot replace event search. Use another provider only when its loaded tools prove bounded event reads. For every expected provider/account, record exact scope, complete/partial/unavailable/failed status, `pagination_complete`, `full_reads_complete`, resource_enumeration_complete, opaque resources_queried, and items found. Preserve expected calendars from connector_expectations. Set resource_enumeration_complete true only when every expected calendar was queried or the tool guarantees full-account scope. A capped or unenumerable shared-calendar scope is partial. Exhaust pages; shard a capped range when supported, otherwise mark partial. Call sync_calendar_event for every lifecycle change before filtering, with opaque calendar_event_id, separate calendar_provider and account/calendar metadata, connector-supplied source_url, iCalUId mapped to calendar_event_uid, and occurrence_key. Pass calendar_status, user_response_status, is_cancelled, and other lifecycle fields only when actually supplied. Exclude cancelled, deleted, current-user-declined, internal-only, and all-day events from prep only after sync, and never infer an empty calendar from incomplete coverage. After syncing every event for one provider/account range, call reconcile_calendar_snapshot only when its source ledger is complete, resource-enumerated, fully paginated, and account-scoped. Pass every retained event identity and exact range. Never reconcile partial, capped, unavailable, failed, or accountless snapshots.
3. Pre-meeting prep: for external meetings starting in the next 60 to 120 minutes that have not been prepped, refresh each attendee across every configured email provider/account. Discover loaded Gmail search and full-message or full-thread readers for Google Workspace. For Microsoft 365, use outlook_email_search plus read_resource and query authoritative received/Inbox and Sent scopes separately when supported; otherwise rely only on connector-reported mailbox identity or direction and never guess direction. For every expected provider/account, record exact scope, complete/partial/unavailable/failed status, `pagination_complete`, `full_reads_complete`, opaque resources_queried, resource_enumeration_complete, and items found. Preserve expected mailboxes/scopes from connector_expectations. Set resource_enumeration_complete true only when every expected resource was queried or the tool guarantees full-account scope; capped or unenumerable shared-mailbox scopes are partial. Exhaust pages; shard a capped range when supported, otherwise mark partial. Call save_relationship_state with the distilled relationship_state plus source_providers, evidence_sources, and refreshed_at, pull relevant CloseDeals context and documents, call generate_meeting_brief, present it, and use CloseDeals send_email with email_type 'pre_meeting' for configured delivery.
4. Post-meeting follow-up: use only get_transcript_config sources whose saved auto_process is true; report false sources as configured disabled without searching, reading, or logging items. For external meetings that ended since the last run and have not been debriefed, search every enabled configured transcript or meeting-artifact source with verified search and full-read tools. For Microsoft 365, re-query the meeting with outlook_calendar_search and call read_resource when its event exposes a transcript, summary, recording, or artifact; also use sharepoint_search or sharepoint_folder_search plus read_resource for SharePoint or OneDrive artifacts. Use chat_message_search plus read_resource only for supplemental Teams context. Discover loaded Google Drive or recorder tools when configured. Keep a per-provider source ledger. Preserve stable drive/library/workspace/site source_namespace_id separately from movable folder source_container_id; stable file identity is provider plus account plus namespace plus opaque object ID, so a folder move cannot change identity. If no complete enabled source yields a transcript, ask me for notes. Then call process_meeting_notes (pass meeting_date, the date of the call, when you do not have the meeting id), create follow-up tasks and deal updates, and prepare follow-up copy.
5. Webhook ingestion: call get_pending_inbound with limit 20. Classify each item, update the appropriate CloseDeals records, and call resolve_inbound_item with records_created. Stay silent when there are no items.
6. Follow-up and draft prep: review due follow-up tasks, open loops, and high-priority email threads. Run targeted multi-provider search and full reads before relationship-specific drafting, then save distilled state. Discover the exact loaded Gmail or other provider draft/send/reply/forward tool immediately before a mailbox write. For Microsoft 365 mail use only the matching loaded outlook_create_draft, outlook_create_reply_draft, outlook_create_reply_all_draft, outlook_update_draft, outlook_send_draft, outlook_send_mail, or outlook_forward_mail; for calendar use only outlook_create_event, outlook_update_event, outlook_delete_event, or outlook_respond_to_event. Require connector/admin policy and my explicit authorization, and claim only the action confirmed by a successful tool result.

Preserve provider-qualified source identity, keep opaque IDs unchanged, and retain connector-supplied URLs only. Summarize only notable actions, incomplete provider coverage, skipped prerequisites, or items needing my input.
```

**Recommended frequency:** Hourly during the user's working hours. Do not schedule more frequently than hourly.

---

### Task 3: Data & Context Refresh

Say: "This keeps the underlying context fresh across email, transcripts, meeting artifacts, sales documents, and relationship history. You can also run any part on demand."

**Prompt to paste:**
```
Run a CloseDeals data and context refresh.

CloseDeals automation contract: 2026-08-20-provider-native-v1.

First call get_company_hub and read connector_expectations for the minimum calendar/email provider-account inventories. Then call get_transcript_config and use its saved source list plus auto_process values as the transcript/file inventory before enumerating any sources. Process only transcript/file sources with auto_process true; report false sources as configured disabled without searching, reading, or logging items.

Email: enumerate every configured or explicitly expected provider first and record missing read tools as unavailable. Query a safe 7-day rolling overlap from every capable expected provider. Discover loaded Gmail identity, search, and full-message or full-thread readers for Google Workspace. For Microsoft 365, use outlook_email_search plus read_resource and query authoritative received and Sent scopes separately when supported. After hydration preserve the raw opaque source message ID as message_id and preserve supplied RFC internetMessageId unchanged as internet_message_id; never parse or fabricate either ID. Set direction from the authoritative scope; if neither mailbox identity nor direction is authoritative, mark the provider partial and skip ambiguous rows. Use another connector only when its loaded tool descriptions prove bounded search and full reads. Exhaust pagination, filter newsletters, automation, transactions, and excluded domains, and keep a per-provider email ledger with opaque resources_queried and resource_enumeration_complete. Preserve expected mailboxes/scopes from connector_expectations. Set resource_enumeration_complete true only after every expected resource was queried or the tool guarantees full-account scope; a capped or unenumerable shared mailbox is partial. Call import_email_batch using exact fields: required from; optional from_name, to, to_name, body_preview, and thread_id; subject; ISO date; source_provider; opaque source_account_id; raw opaque message_id; supplied stable internet_message_id; opaque conversation_id; connector-supplied source_url; and either exact per-message mailbox_email or connector-authoritative direction. Prefer internet_message_id for duplicate detection while retaining message_id for source access. Use batch user_email only for a single-mailbox batch. Treat rolling import as discovery, not authoritative latest state.

Relationship refresh: select the top active, late-stage, recently touched, or ambiguous contacts, companies, and deals. Search every configured capable email provider by exact person, company, domain, and bounded date windows. Fully read the newest selected messages or conversations, then call save_relationship_state with distilled status, dates, open loops, promised follow-ups, next action, confidence, and evidence in relationship_state; per-provider coverage in source_providers; opaque source IDs and connector-supplied URLs in evidence_sources; and refreshed_at.

Transcripts and meeting artifacts: enumerate every enabled expected provider/account and record missing search or full-read tools as unavailable. For Microsoft 365, use outlook_calendar_search to locate matching meetings and read_resource when an event exposes a transcript, summary, recording, or artifact; also use sharepoint_search or sharepoint_folder_search plus read_resource for configured OneDrive or SharePoint content. Use chat_message_search plus read_resource only for supplemental Teams context. Discover loaded Google Drive or recorder search and read tools when configured. Use another provider only when its loaded tools prove the lane. Keep one source-ledger row per enabled provider/account. Preserve stable drive/library/workspace/site source_namespace_id separately from movable folder source_container_id; stable identity is provider plus account plus namespace plus opaque object ID, so a folder move cannot change identity. Before reading or processing, call check_processed_transcript with source_provider, source_account_id, source_namespace_id, source_container_id, and source_object_id; retry a prior failed record when it returns processed false and retryable true. After processing, call log_processed_transcript with the same identity plus source_name, connector-supplied source_url, matched_meeting_id when available, status, processing_notes, and records_created.

Sales context: enumerate every expected file provider/account and record missing search or full-read tools as unavailable. Search only confirmed sales folders or likely files across capable sources. Fully read selected decks, proposals, pricing, case studies, playbooks, documents, and spreadsheets before indexing them. Call upload_document with stable source_provider; raw opaque source_account_id; stable source_namespace_id; movable folder-provenance source_container_id; opaque source_object_id; connector-supplied source_url; source_modified_at; and source_version. Stable identity is provider plus account plus namespace plus object ID, so a folder move cannot create a duplicate. Never put a provider-qualified composite string in an opaque-ID field or synthesize a provider link.

Summarize meaningful changes and every partial, unavailable, failed, or permission-gated provider scope.
```

**Recommended frequency:** Every 4 hours during working hours, or daily if the user wants fewer scheduled runs.

---

### Task 4: Pipeline & Intel Refresh

Say: "This catches stale deals, cold contacts, and important company signals. It can run daily or be requested on demand."

**Prompt to paste:**
```
Run CloseDeals pipeline and sales-intel refresh. Call detect_stale_items to find stale deals and cold contacts. For each one, suggest the next best action. Then run enrichment for active deals and important companies to check for high-signal news, leadership changes, funding, product launches, hiring, or other relevant events. Summarize only actionable findings.
```

**Recommended frequency:** Daily on weekdays, usually after the morning brief.

---

### Task 5: Follow-Up Autopilot

Say: "This writes your prospect follow-ups and replies through Gmail. It can save them as drafts for you to review, or send them directly if you turn that on. You choose how many go out per run and per day, and we pick a schedule that fits the runs your Claude plan allows."

Before creating the task, call `set_follow_up_automation` and walk through the choices in the Follow-Up Autopilot skill. Default to drafts. Enable sending only on the user's explicit yes.

**Prompt to paste:**
```
Run my CloseDeals follow-up autopilot.

1. Call get_follow_up_queue. If mode is off or candidates is empty, stop quietly. Work only the candidates returned and never more than limits.this_run.
2. Call get_company_hub and read connector_expectations for the email provider/account inventory. Discover the exact loaded Gmail tools for searching, reading a full thread, saving a draft, and sending. Use only tools that are actually loaded.
3. For each candidate: call get_email_context with its contact_id and an intent of follow_up or reply, then read the full email thread with the loaded Gmail reader (use thread_id when present, otherwise search by the contact's address). If the prospect has already been answered, asked to stop, is out of office, or the thread changed since the queue was built, do not write anything and call record_follow_up_action with action skipped and a short reason.
4. Otherwise write the message in my voice using the voice profile and the thread: short, specific to this person and deal, one clear next step, no invented facts, no attachments, and no mention of AI or automation. For kind reply, answer what they wrote. For kind follow_up, add something new instead of asking if they saw the last one.
5. Deliver it as the queue instructions say. In draft mode save a Gmail draft threaded to the conversation and never send. In send mode send it through the loaded Gmail send action threaded to the conversation; if the send is refused or approval is not available in this run, save a draft instead and record drafted.
6. Right after each message, call record_follow_up_action with contact_id, deal_id, action drafted, sent, or skipped, kind, subject, body_preview, thread_id, and draft_id or message_id.

Report only what was drafted or sent, who it was for, and anything that needs my decision. Stay silent when there was nothing to do.
```

**Recommended frequency:** Evenly spaced runs across working hours (the `suggested_run_times` from `set_follow_up_automation`). Hourly at most. Every plan has a daily allowance of routine runs shared with the user's other tasks, so leave room for the morning brief and working-hours automation.

---

## If The User Wants Separate Tasks

Separate tasks are allowed, but each must run hourly or slower. Do not suggest 15-minute or 30-minute schedules. If they want separate tasks, split the Working-Hours Sales Automation prompt into hourly tasks for pre-meeting prep, post-meeting follow-up, webhook ingestion, and follow-up or email draft prep. Keep the connector rules in every split task.

## Wrap Up

After walking through selected tasks, summarize:

```
Scheduled:
[List each scheduled task and its cadence]

Left on demand:
[List behaviors the user chose not to schedule]

These can all be run manually any time by asking for them. Scheduled tasks run remotely at their configured times, so your computer and the Claude app do not need to stay open.
```

## Error Handling

- The simplest path is to create the scheduled task for the user with the prompt above, since they can just ask you to set it up. If they want to do it by hand, walk them through it step by step: "Go to Chat, then Scheduled. Click New task. Paste the prompt. Set the frequency. Save."
- If the user asks about a task they left on demand, re-present the relevant prompt and recommend hourly-or-slower scheduling.
- If the user wants to modify a task, help them adjust the prompt and explain how to edit it under Chat, then Scheduled.
- If an existing task lacks the `2026-08-20-provider-native-v1` marker, explain that updating the plugin template does not rewrite saved task instructions. Edit the task's saved prompt to the current version or recreate it, then run it once to verify permissions and provider coverage.
- If a provider is configured but its required tool is not loaded, record that provider as unavailable, continue with verified sources, and state the specific gap. Do not silently substitute another capability lane.
