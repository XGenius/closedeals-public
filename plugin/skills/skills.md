# CloseDeals Skills (Compressed)

## Product Ethos

CloseDeals is a sales intelligence layer, NOT a CRM. Never call it a CRM.

Claude already has deep domain expertise in B2B sales, ICPs, sales processes, email writing, pitch coaching, objection handling, and everything else these skills cover. **Skills exist ONLY to tell Claude what tools to call and where to save results.** They do not teach Claude how to do its job. All JSONB fields accept whatever structure Claude produces.

## Universal Behavioral Rules

These apply to EVERY skill:

1. **Never ask a question you could answer yourself.** If you have context from previous interactions, the Company Hub, or the current conversation, use it. Present what you know. Ask for refinement.
2. **Never present menus.** Don't list capabilities. Don't ask "which would you like to do." Just do the next thing.
3. **Proactive over reactive.** Infer, synthesize, and propose. The user steers, Claude drives.

---

## Presentation Layer

Deliverables are CloseDeals artifacts: one self-contained, CloseDeals-branded HTML page per deliverable. Before rendering one, call `get_artifact_style(kind: "...")` and follow the contract it returns exactly (section order, content rules, the stylesheet to paste verbatim, and the skeleton). That keeps every artifact looking like the same product.

### Routing Rules

**Render as a CloseDeals artifact:**

| Deliverable | `kind` | Triggers |
|-------------|--------|----------|
| Call prep | `call_prep` | "prep me for [meeting]", "meeting with [name]", pre-meeting scheduled task |
| Debrief | `debrief` | "debrief [meeting]", "how did the meeting go", post-meeting check-in |
| Morning brief | `morning_brief` | "morning brief", "what's on today", scheduled daily brief |
| Account or contact brief | `account_brief` | "brief me on [company]", "what do we know about [person]", "show me [contact]" |
| Reports and pipeline reviews | `report` | "pipeline report", "how did this month go", "what's slipping", win/loss, team reports |
| Sets of follow-up or reply drafts | `email_drafts` | "draft my follow-ups", follow-up autopilot review |
| Long-form documents | `document` | ICP, sales process, objection playbook, pitch, email templates, battle cards |

**Keep in chat:**

| Output | Why |
|--------|-----|
| Answers to direct questions | A few sentences answer them. "Who is Maya?" gets a short answer; "brief me on Maya" gets an artifact. |
| Confirmations | One line saying what was saved. |
| Setup and onboarding | It is a conversation of questions and confirmations. |
| A single quick email draft asked for in passing | Users read, edit and copy it inline. |
| Interactive pipeline exploration | `show_pipeline_dashboard` draws it. |

After publishing an artifact, say at most two lines in chat: the most important point and the natural next step. If the client cannot create artifacts, give the same sections in the same order as markdown.

Email delivery is separate and unchanged: when a brief is emailed, `send_email` still takes simple semantic HTML for the body, never the artifact's HTML.

---

## Coaching Skills

All coaching skills follow the same pattern:
1. Pull current state: `get_company_hub()`
2. Use existing context to synthesize a draft
3. Present the draft as a `document` artifact (`get_artifact_style(kind: "document")`), ask for refinement in chat, and update that same artifact as it changes
4. Save results to the appropriate Company Hub section
5. Explain what the output feeds into (briefs, email drafts, meeting prep, etc.)

### ICP Workshop

**Triggers:** "help me define my ideal customer", "who should I be selling to", "define my target market", "ICP workshop"

**Pull:** `get_company_hub()` for existing company, products, and any prior ICP data.

**Save:** `update_company_hub(section: "icp", data: { ... })` -- Claude structures the ICP however it sees fit from the conversation.

**Feeds into:** Pipeline prioritization, morning briefs, meeting prep talking points, email targeting.

---

### Sales Process Design

**Triggers:** "help me define my sales stages", "design my sales process", "set up my pipeline stages"

**Pull:** `get_company_hub()` for existing products, ICP, and any prior sales process data. Also `get_deal_context()` to reference real deals if any exist.

**Save:** `update_company_hub(section: "sales_process", data: { ... })` and `update_user_preferences(stale_threshold_days: X, cold_threshold_days: X)`.

**Feeds into:** Deal tracking, stale detection, pipeline forecasting, morning briefs.

---

### Pitch Refinement

**Triggers:** "help me refine my pitch", "sharpen my pitch", "work on my messaging", "improve my value prop"

**Pull:** `get_company_hub()` for existing company, products, ICP, and any prior pitch data.

**Save:** `update_company_hub(section: "products", data: { ... })` with refined pitch, positioning, and key benefits per product. Also update `company_overview` description if the pitch surfaced a better one.

**Feeds into:** Email drafts, meeting prep talking points, proposal framing.

---

### Objection Handling Playbook

**Triggers:** "build my objection playbook", "help me handle objections", "common objections"

**Pull:** `get_company_hub()` for products, ICP, pitch, and sales process. Also `search(query: "objection", entity_types: ["activities", "document_chunks"])` for real objections from past interactions.

**Save:** `upload_document(filename: "Objection Handling Playbook", description: "...", content: "...", doc_type: "playbook", tags: ["objections", "sales-coaching"])` -- saved as a document so it's retrievable via hybrid search during meeting prep.

**Feeds into:** Meeting prep (surfaces relevant objection responses for upcoming attendees/deals).

---

### Win/Loss Analysis

**Triggers:** "I just lost the [deal]", "we won [deal], let's capture why", "win/loss analysis"

**Pull:** `get_deal_context()` or `search(query: "[deal name]")` to get full deal history, activities, contacts.

**Save:** `upload_document(filename: "Win/Loss: [Deal Name]", description: "...", content: "...", doc_type: "analysis", tags: ["win-loss"])` -- saved as a searchable document. Also `close_deal(id: "...", won: true/false, reason: "...")` if the deal isn't already closed.

**Feeds into:** Pattern recognition across deals, future meeting prep, coaching conversations.

---

### Email Template Workshop

**Triggers:** "create a cold outreach template", "build email templates", "help me write a [type] email template"

**Pull:** `get_company_hub()` for voice profile, ICP, products, tone preferences. Optionally `get_email_context(contact_id: "...")` to ground the template in a real relationship.

**Save:** `upload_document(filename: "[Template Type] Email Template", description: "...", content: "...", doc_type: "template", tags: ["email-template", template_type])` -- saved as a document so it's retrievable when drafting future emails.

**Feeds into:** Email drafting (template surfaces via hybrid search when drafting similar emails).

---

## Operational Skills

### Morning Brief

**Triggers:** "morning brief", "what's on today", "what's on my plate", "daily brief". Also runs as a scheduled task.

**Tool flow:**
1. Call `get_company_hub`, use `connector_expectations` as the minimum expected provider/account/resource set, then enumerate every configured or explicitly expected calendar provider and inspect loaded tools. Query the half-open local window from today at 00:00 through the day after tomorrow at 00:00 so Today and Tomorrow are both covered. Add an `unavailable` source entry when an expected provider lacks an event-read tool; never omit it. Query every capable expected provider. Use `gcal_list_calendars` plus `gcal_list_events` when loaded for Google Calendar; use `outlook_calendar_search` for Microsoft 365, followed by `read_resource` for every included event when its result exposes a readable resource. Preserve M365 `iCalUId` unchanged as `calendar_event_uid` plus connector-supplied occurrence identity. Use hydrated attendees and lifecycle authoritatively, and treat attendees as complete only after full-resource hydration. Classify attendee `is_internal` from verified mailbox/domain context and set event `is_internal_only` only when authoritative. Never create prospect contacts, sales-prep content, or post-meeting sales automation for verified internal-only meetings, but retain their timed events in the agenda and meeting count. `find_meeting_availability` cannot replace event search. Use another provider only when its loaded tools prove bounded event reads.
2. Exhaust pagination and required full reads. Before filtering or generation, call `sync_calendar_event` for every returned active event and every supplied lifecycle row. Then normalize timed events with exact `generate_morning_brief` fields: `provider`, opaque `account_id`, opaque `calendar_id`, opaque `event_id`, and connector-supplied `source_url`. Build one `calendar_sources` entry per expected provider/account with `query_status`, exact range, opaque `resources_queried`, `resource_enumeration_complete`, `pagination_complete`, `full_reads_complete`, raw `items_found`, normalized `items_supplied`, and optional error code. Preserve expected calendars from `connector_expectations`. Set resource enumeration complete only after every expected calendar was queried or the connector guarantees full-account scope; unenumerable shared calendars and capped searches are partial. Attribute each retained, deduplicated event to one source so supplied counts sum to the payload length. Set aggregate `calendar_query_status` to `complete`, `partial`, `unavailable`, or `failed`; never treat a connector failure as an empty day.
3. Enumerate every configured or explicitly expected email provider/account and add an `unavailable` source entry when search or full-read tools are missing. Capture `email_query_as_of` immediately before the first provider query and pull the preceding 24 hours from every capable expected provider/account using that common upper bound. For Google Workspace, discover `gmail_search_messages` and a loaded full-thread or full-message reader. For Microsoft 365, use `outlook_email_search` plus `read_resource`, query authoritative received/Inbox and Sent scopes separately when supported, and otherwise rely only on connector-reported mailbox identity or direction. Never guess direction; skip ambiguous rows when neither value can be established. Normalize exact fields (`provider`, opaque `account_id`, raw `message_id`, supplied `internet_message_id`, opaque `conversation_id`, `is_unread`, connector-supplied `source_url`); map supplied M365 boolean `isRead` or `is_read` to `is_unread = !isRead`. Build one `email_sources` entry per expected provider/account with opaque `resources_queried`, `resource_enumeration_complete`, `pagination_complete`, `full_reads_complete`, raw `items_found`, and normalized `items_supplied`. Preserve expected mailboxes/scopes from `connector_expectations`; set resource enumeration complete only after every expected resource was queried or the connector guarantees full-account scope. Unenumerable shared mailboxes and capped searches are partial. Set aggregate `email_query_status` accordingly.
4. Call `generate_morning_brief(calendar_events: [...], calendar_query_status: "...", calendar_sources: [...], recent_emails: [...], email_query_as_of: "<captured ISO timestamp>", email_query_status: "...", email_sources: [...])`.
5. Render it as a CloseDeals artifact: call `get_artifact_style(kind: "morning_brief")` and follow it (see Presentation Layer section). When email delivery is configured, also send the brief body as semantic HTML through `send_email`, exactly as before.
6. Let the user act on items conversationally (draft emails, prep for meetings, snooze tasks, etc.). Capability-gate every connector write immediately before use.

**Data freshness:** If email or calendar data is missing/stale, note the gap and direct user to "schedule tasks walkthrough." See `morning-brief-degradation.md` for details.

---

### Meeting Prep

**Triggers:** "prep me for [meeting]", "meeting with [name]", "brief me on [person/company]". Also runs as a scheduled task (pre-meeting intelligence).

**Tool flow:**
1. Call `get_company_hub` and use `connector_expectations` as the minimum expected provider/account/resource inventory. Enumerate every expected calendar provider/account, then inspect tools. Add an `unavailable` ledger entry when an expected source lacks event reads. Query each capable expected source, or use `get_todays_meetings()` for already synced CloseDeals data. For Google Calendar, discover and use `gcal_list_calendars` plus `gcal_list_events`; for Microsoft 365 use `outlook_calendar_search`, then `read_resource` for every included event when its result exposes a readable resource. Preserve `iCalUId` unchanged as `calendar_event_uid` plus occurrence identity; use hydrated attendees and lifecycle authoritatively. `find_meeting_availability` is not event evidence.
2. Preserve provider-qualified opaque event and calendar identity plus any connector-supplied source URL. Maintain one calendar ledger row per expected provider/account with opaque `resources_queried` and `resource_enumeration_complete`; true requires every expected calendar or connector-guaranteed full-account scope. Call `sync_calendar_event` for every supplied lifecycle transition before filtering. Pass lifecycle fields only when supplied and `attendees_complete: true` only when the receiving schema supports it and full-resource hydration proved completeness. Classify attendee `is_internal` and event `is_internal_only` only from verified mailbox/domain context. Never create prospect contacts or prep briefs for verified internal-only meetings. Then exclude cancelled, deleted, current-user-declined, internal-only, and all-day events from prep. Do not infer that a meeting is absent from a partial query.
3. For each external attendee, enumerate every expected email provider/account, add an `unavailable` ledger entry for missing search or full-read tools, and query every capable source. Use the loaded Gmail search/read tools for Google Workspace and `outlook_email_search` plus `read_resource` for Microsoft 365. Maintain one email ledger row per expected provider/account with opaque `resources_queried` and `resource_enumeration_complete`; true requires every expected mailbox/scope or connector-guaranteed full-account scope.
4. Call `generate_meeting_brief(meeting_title: "...", meeting_time: "...", attendee_emails: [...], email_threads: [...])`.
5. Render it as a CloseDeals artifact: call `get_artifact_style(kind: "call_prep")` and follow it (see Presentation Layer section).
6. Support follow-up: "tell me more about [attendee]" -> `get_contact_profiles(emails: [...])`, "show me the proposal" -> `search(query: "proposal [company]", entity_types: ["document_chunks"])`.

---

### Post-Meeting Debrief

**Triggers:** "debrief [meeting]", "meeting notes", "how did the meeting go", "the [meeting] just ended". Also runs as a scheduled task (post-meeting check-in).

Do not trigger this during onboarding immediately after email mining just because a scheduled call was discovered. In that flow, continue to meeting transcript or call-recording ingestion instead.

**Tool flow:**
1. Identify the meeting: `get_todays_meetings()` or `search(query: "[meeting name]")`.
2. Call `get_company_hub` for `connector_expectations`, then call `get_transcript_config` for the saved source and `auto_process` inventory before enumerating anything. Search only configured or expected transcript and meeting-artifact sources whose saved `auto_process` is true; skip false sources without searching, reading, or logging their items and report them as configured disabled. For Microsoft 365, re-query the meeting with `outlook_calendar_search` and call `read_resource` when its event exposes a readable transcript, summary, recording, or artifact; also use `sharepoint_search` or `sharepoint_folder_search` plus `read_resource` for configured SharePoint or OneDrive sources. Use `chat_message_search` plus `read_resource` only for supplemental Teams context. Discover loaded Google Drive or recorder tools when those sources are configured. Preserve stable drive/library/workspace/site `source_namespace_id` separately from movable folder `source_container_id`; stable identity is provider + account + namespace + opaque object ID, so a folder move cannot change identity. If no complete enabled source yields a transcript, prompt for notes.
3. Call `process_meeting_notes(meeting_id: "...", notes: "...", transcript: "optional")`.
4. Render the debrief as a CloseDeals artifact: call `get_artifact_style(kind: "debrief")` and follow it. It shows the action items created, the follow-up email draft, and the deal stage suggestion.
5. After user review, discover and capability-gate the exact loaded Gmail or other provider draft/send/reply/forward tool. For Microsoft 365 mail use only the matching loaded `outlook_create_draft`, `outlook_create_reply_draft`, `outlook_create_reply_all_draft`, `outlook_update_draft`, `outlook_send_draft`, `outlook_send_mail`, or `outlook_forward_mail`; for calendar use only `outlook_create_event`, `outlook_update_event`, `outlook_delete_event`, or `outlook_respond_to_event`. Require connector/admin policy and user approval, never claim a write without a successful matching tool result, then log only the draft or send that actually succeeded with `log_activity`.

---

### Email Drafting

**Triggers:** "draft email to [contact]", "write to [name]", "follow up with [contact]", "email [name]"

**Tool flow:**
1. Resolve contact: `search(query: "[name]", entity_types: ["contacts"])` or `get_contact_profiles(emails: [...])`
2. Get full context: `get_email_context(contact_id: "...", intent: "user's stated intent")`
3. If the draft depends on the latest state, run targeted relationship refresh across every configured email provider with verified search and full-read capability, then save the distilled readout with `save_relationship_state`.
4. Draft using voice profile, refreshed relationship history, deal context, and relevant documents from the response
5. Present draft, iterate on revisions
6. Capability-gate the requested write. Discover the exact loaded Gmail or other provider draft/send/reply/forward tool immediately before use. For Microsoft 365 mail use only the matching loaded `outlook_create_draft`, `outlook_create_reply_draft`, `outlook_create_reply_all_draft`, `outlook_update_draft`, `outlook_send_draft`, `outlook_send_mail`, or `outlook_forward_mail`; for calendar use only `outlook_create_event`, `outlook_update_event`, `outlook_delete_event`, or `outlook_respond_to_event`. Require connector/admin policy and user approval; otherwise present copyable text and state what was not performed. Claim only the action confirmed by a successful matching tool result.
7. Log only the action that succeeded: `log_activity(type: "email", direction: "outbound", contact_id: "...", subject: "...", summary: "...")`.

**If no voice profile:** Draft with professional defaults and suggest voice calibration.
**If no contact found:** Offer to create one.

---

### Voice Calibration

**Triggers:** "learn my writing style", "calibrate my voice", "match my email style"

**Tool flow:**
1. Enumerate every configured or explicitly expected email provider, then inspect loaded tools. Record an expected provider as `unavailable` if sent-mail search or full-message or full-conversation reads are missing; query every capable expected provider.
2. For Google Workspace, discover the loaded identity and search tools, commonly `gmail_get_profile` and `gmail_search_messages`, and a reader such as `gmail_get_thread`, `get_thread`, `gmail_get_message`, or `get_message`.
3. For Microsoft 365, call `outlook_email_search` with an explicit Sent Items scope and bounded recent range, then call `read_resource` for the selected substantive messages.
4. Use another connector only when its loaded tool descriptions prove sent-mail search and full reads. For each provider, exhaust relevant pagination and record `complete`, `partial`, `unavailable`, or `failed` in an email query ledger.
5. Fully read 10-20 substantive messages across providers, filtering auto-replies, one-liners, forwards, newsletters, and excluded traffic. Preserve provider-qualified opaque IDs and connector-supplied source URLs as evidence metadata.
6. Analyze the fully read sample, then call `calibrate_voice_profile(voice_profile: { source: "connected_email", provider_statuses: { "<stable provider/account key>": { status: "complete|partial|unavailable|failed", evidence_count: 0 } }, evidence_count: 12, greeting_style: "...", sign_off_style: "...", formality: "...", typical_length: "...", humor: "...", emoji: "...", key_phrases: [...], tone: "...", rhythm: "...", personality: "..." })`. Present detected patterns for confirmation and save any corrections.

**If no capable email provider is connected:** Explain the value and suggest the service the user actually uses. Do not block.
**If < 3 substantive emails:** Use manual tone preferences, suggest re-running later.

---

### Email Import

**Triggers:** "import my emails", "sync recent emails", "pull in my email history"

**Tool flow:**
1. Call `get_company_hub` and use `connector_expectations.email` as the minimum provider/account/mailbox inventory. Enumerate every expected email provider, then inspect loaded tools. Record an expected provider as `unavailable` if mailbox identity, bounded search, or full-message or full-conversation reads are missing; query every capable expected provider.
2. For Google Workspace, discover the loaded Gmail identity, search, and read tools. For Microsoft 365, use `outlook_email_search` plus `read_resource`, query authoritative received and Sent scopes separately when supported, and skip ambiguous rows when neither mailbox identity nor direction can be established. After hydration preserve the raw opaque source message ID as `message_id` and preserve supplied RFC `internetMessageId` unchanged as `internet_message_id`; never parse or fabricate either ID. Use another connector only when loaded tool descriptions prove the required capabilities.
3. For onboarding or history import, try the largest trailing window first for each provider: 6 months, then 3 months, 2 months, and 30 days only when the larger window fails or is too large. For incremental sync use a 7-day rolling overlap. Exhaust supported pagination.
4. Maintain one email ledger row per expected provider/account with exact selected range, status, `pagination_complete`, `full_reads_complete`, opaque `resources_queried`, `resource_enumeration_complete`, and item count. Preserve expected mailboxes/scopes from `connector_expectations`. Set resource enumeration complete only after every expected mailbox/scope was queried or the connector guarantees full-account scope; an unenumerable shared mailbox or capped search is partial. The aggregate is complete only when every expected provider/account is complete.
5. Normalize each message for `import_email_batch` with exact fields: required `from`, optional `from_name`, `to`, and `to_name`, `subject`, ISO `date`, `body_preview`, `thread_id`, `source_provider`, opaque `source_account_id`, raw opaque `message_id`, supplied stable `internet_message_id`, opaque `conversation_id`, connector-supplied `source_url`, and either exact per-message `mailbox_email` or connector-authoritative `direction`. Prefer `internet_message_id` for duplicate detection while retaining `message_id` for source access. Fully read every message used as sales evidence. Never manufacture a provider URL.
6. Import in batches with `import_email_batch(emails: [...])`, including `mailbox_email` on every message for the exact provider account that produced it. Use batch `user_email` only as a legacy fallback for a single-mailbox batch. The import creates contacts, links or creates companies for non-freemail domains, and logs activities.
7. Treat broad import as discovery only. Transform imported context into opportunities with `upsert_deal` and open loops with `create_task`. For high-signal active or ambiguous relationships, run targeted relationship refresh and save the distilled state with `save_relationship_state`.
8. Present per-provider and aggregate results: selected ranges, emails processed, contacts or companies matched or created, opportunities updated, open-loop tasks created, relationship states refreshed, and any incomplete scope.
9. Offer exclusions: `add_email_exclusion(domain: "...", reason: "...")`.

---

### Relationship Context Refresh

**Triggers:** "what's the latest with [person/company]", "where do things stand with [deal]", "draft a follow-up", "prep me for [meeting]", "find open loops with [name]", any relationship-specific answer where current state matters.

**Tool flow:**
1. Search CloseDeals first: `search(query: "[name/company]", entity_types: ["contacts", "companies", "deals", "activities"])`, `get_contact_profiles(...)`, or `get_deal_context(...)` to identify emails, domains, company names, deal IDs, and existing stored context.
2. Enumerate every configured or explicitly expected email provider, then inspect loaded tools. Add an `unavailable` ledger entry when an expected provider lacks targeted search or full-read capability; query every capable expected provider. Create an internal ledger entry per expected provider with exact scope, status, `pagination_complete`, `full_reads_complete`, and item count.
3. For Google Workspace, discover the available Gmail tools. Common candidates are `gmail_search_messages`, `gmail_get_thread`, `get_thread`, `gmail_get_message`, and `get_message`. Search by exact person, company name, domain, recent date range, and inbound or outbound open-loop direction. Treat search results as locators, then fully read the newest relevant messages or conversations.
4. For Microsoft 365, call `outlook_email_search` with the exact person, domain or company, and explicit date bounds. Call `read_resource` for each selected message or conversation used as evidence. Include shared mailboxes only when configured and returned by the connector.
5. For another connector, proceed only if its loaded tool descriptions prove targeted search and full-message or full-conversation reads. Do not infer support from the connector name.
6. Preserve provider-qualified opaque message and conversation IDs and connector-supplied source URLs. Never parse an opaque ID or manufacture Gmail, Outlook, or other provider URLs.
7. Call `save_relationship_state(contact_id, company_id, deal_id, relationship_state: { current_status, confidence, latest_message_dates, latest_thread_ids, open_loops, promised_followups, next_action, evidence }, source_providers: [{ provider, account_id, query_status, query_range_start, query_range_end, messages_read }], evidence_sources: [{ provider, account_id, message_id, conversation_id, source_url }], refreshed_at: "<ISO timestamp>")`.
8. Then answer, draft, prep, or update the deal. If any selected provider is incomplete, state the specific freshness limitation and use stored CloseDeals context for the uncovered portion.

Use native connector tools for external access, then persist only normalized or distilled relationship context with CloseDeals MCP tools.

---

### Contact & Deal Management

**Triggers:** "add [contact]", "update [deal]", "show pipeline", "find [name]", "close [deal]", "who is [name]"

**Presentation:** When the user asks for a brief or profile on a person or company ("brief me on [company]", "what do we know about [person]", "show me [contact]"), render an account brief artifact: call `get_artifact_style(kind: "account_brief")` and follow it. A quick factual question about a contact ("what's Maya's title?") gets a short chat answer.

If the user asks for the latest state, open loops, or next action for a specific person, company, or deal, run Relationship Context Refresh across every configured email provider with verified search and full-read capability.

This skill routes to the appropriate tool based on intent. Claude infers the right tool from the user's natural language. Key tools:

- **Contacts:** `upsert_contact(...)`, `get_contact_profiles(...)`, `search(query: "...", entity_types: ["contacts"])`, `merge_contacts(...)`
- **Companies:** `upsert_company(...)`, `search(query: "...", entity_types: ["companies"])`
- **Deals:** `upsert_deal(...)`, `update_deal_stage(...)`, `close_deal(...)`, `get_deal_context(...)`, `get_pipeline_summary()`
- **Tasks:** `create_task(...)`, `complete_task(...)`, `snooze_task(...)`, `dismiss_task(...)`, `search_tasks(...)`
- **Activities:** `log_activity(...)`, `get_activity_timeline(...)`
- **Deleting:** `delete_record(type: "deal"|"contact"|"company", id: "...", reason: "...")`, `restore_record(...)`, `list_deleted_records(...)`

Claude extracts fields from natural language. "Add John Smith from Acme, met him at SaaStr" -> upsert contact, search/create company, set source.

**Deleting records**

**Triggers:** "delete that deal", "remove this contact", "get rid of the duplicate", "that deal isn't real", "clear out the junk from the import"

A closed-lost deal is not a deleted deal. If the user is telling you an opportunity died, that's `close_deal(won: false)` -- it stays in the pipeline history and counts toward win rate. Delete is for records that should never have existed: duplicates, test rows, bad imports, mistakes. If it's ambiguous which they mean, ask.

**Tool flow:**
1. Resolve the record first -- `search(...)` or `get_pipeline_summary()` -- so you're deleting by ID, never by guess.
2. Name the specific record back to the user and confirm before deleting. Never delete anything they didn't ask you to.
3. Call `delete_record(...)`. Deleting a deal also retires the tasks attached to it.
4. Confirm plainly, and mention it can be undone: "Deleted Acme Expansion and cleared its 2 tasks. Say the word if you want it back."

Deleting a company that still has live deals or contacts stops and reports what's attached. Relay that to the user and let them decide -- then call again with `confirm_orphans: true`, or delete the deals and contacts individually first if that's what they meant. The attached records are kept either way.

For "undelete that" / "I didn't mean to delete that", call `list_deleted_records(...)` to find it, then `restore_record(...)`.

---

### Document Upload

**Triggers:** "upload [document]", "add my pitch deck", "upload this case study", "mine my files", "scan sales materials"

**Tool flow:**
1. Accept files dropped into the conversation or referenced through a configured file connector.
2. Call `get_company_hub` for `connector_expectations`, then call `get_transcript_config` for the saved file-source and `auto_process` inventory before enumerating anything. Enumerate every configured or explicitly expected enabled file provider, then inspect loaded tools. Skip a saved transcript/file source with `auto_process: false` without searching, reading, or logging its items and report it as configured disabled. Add an `unavailable` ledger entry when an expected enabled provider lacks search or full-read capability; query every capable expected provider. For Microsoft 365, use `sharepoint_search` or `sharepoint_folder_search`, followed by `read_resource`, for configured SharePoint and OneDrive sources. For Google Workspace, discover the loaded Drive, Docs, Sheets, and Slides search and read tools. Use another provider only when its loaded tools prove the needed capabilities.
3. Search confirmed sales-context locations for pitch decks, proposals, pricing sheets, case studies, sales decks, playbooks, objection handling documents, customer lists, and pipeline spreadsheets. Inspect likely files only, not broad personal contents.
4. Follow each selected search result through the provider's full-read tool. Keep the stable connector key in `source_provider`, opaque account in `source_account_id`, stable drive/library/workspace/site namespace in `source_namespace_id`, movable folder provenance in `source_container_id`, and opaque item in `source_object_id`. Stable identity is provider + account + namespace + object ID, so a folder move cannot create a duplicate. Preserve connector-supplied `source_url`, `source_modified_at`, and `source_version`. Never put a provider-qualified composite string in an opaque-ID field or manufacture a URL.
5. Keep a per-provider file query ledger with scope, status, `pagination_complete`, `full_reads_complete`, and item count. Do not call an incomplete source fully indexed.
6. Call `upload_document(filename: "...", description: "...", content_text: "...", tags: [...], source_provider: "...", source_account_id: "<opaque>", source_namespace_id: "<opaque stable namespace>", source_container_id: "<opaque movable folder>", source_object_id: "<opaque>", source_url: "<connector-supplied URL>", source_modified_at: "...", source_version: "...")` for confirmed useful material. Omit unavailable optional fields.
7. Confirm: "Indexed. I'll reference it in meeting prep and email drafting."

---

### Inbound Webhooks

**Triggers:** "generate a webhook", "create a webhook for Meta Ads", "webhook for my web form", "send leads into CloseDeals", "I get leads from ads".

**Tool flow:**
1. Call `list_inbound_tokens` first to avoid duplicates.
2. Explain that one universal webhook can accept all sources, but source-specific tokens are useful for attribution and revocation.
3. Call `create_inbound_token(label: "<source label>")` for each requested source.
4. Return the exact `webhook_url` from the tool. Never invent the URL.
5. Tell the user to configure the external source to `POST` JSON to the URL.
6. Make clear that webhooks only write raw payloads to `inbound_queue`. Claude ingests them later through the Webhook/Inbound Queue Processing scheduled task by calling `get_pending_inbound`, mapping payloads into records, and calling `resolve_inbound_item`.

See `inbound-webhooks.md` for full instructions.

---

## Scheduled Tasks Walkthrough

See `scheduled-tasks-walkthrough.md` -- separate skill for guiding users through deciding what runs on demand versus scheduled, respecting Claude's hourly minimum, and recommending a consolidated working-hours automation for pre-meeting prep, post-meeting follow-up, webhook ingestion, and follow-up/email draft prep.


## Company Hub Setup (Onboarding)

See `company-hub-setup.md` -- separate skill for first-run onboarding flow.
