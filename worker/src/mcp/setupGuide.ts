/** Shared, storage-free source for CloseDeals setup instructions and status. */
import type { InboundWebhookToken, UserProfile } from "../schema";

export type SetupCondition = "new_user" | "tone_prefs_missing";
export type SetupStepKey = "company_profile" | "products_services" | "ideal_customer_profile" |
  "sales_process" | "voice_calibration" | "email_mining" | "transcript_setup" |
  "sales_context_docs" | "calendar_setup" | "inbound_sources" |
  "scheduled_tasks" | "complete";
export type SetupProfile = UserProfile | null | undefined;
export type SetupInboundToken = Pick<InboundWebhookToken, "isActive">;

export const SETUP_STEP_NAMES: Record<string, string> = {
          company_profile: "Company Profile",
          products_services: "Products & Services",
          ideal_customer_profile: "Ideal Customer Profile",
          sales_process: "Sales Process",
          communication_preferences: "Communication Preferences",
          voice_calibration: "Voice Calibration",
          email_mining: "Email Mining",
          transcript_setup: "Meeting Transcripts",
          sales_context_docs: "Sales Context Docs",
          calendar_setup: "Calendar Providers",
          inbound_sources: "Lead Sources & Webhooks",
          scheduled_tasks: "Scheduled Tasks",
          complete: "Setup Complete",
        };

export const SETUP_CONNECTOR_CHECKS = {
            discovery_policy: "Discover tools at the start of every interactive or scheduled session and use all configured providers that satisfy a capability lane.",
            provider_status_values: ["complete", "partial", "unavailable", "failed"],
            identity_policy: "Treat connector IDs as opaque provider-qualified values and keep only connector-supplied URLs.",
            write_policy: "Call a native connector write only when its exact tool is present, connector/admin policy allows it, and the user approves it. Inside CloseDeals, a lane inventory is declared with set_connector_inventory(lane, sources) and completion flags and provider status maps are saved with update_company_hub(section: 'scheduled_tasks').",
            email: { capability: ["email_search", "email_full_read"], microsoft_365: ["outlook_email_search", "read_resource"], google_workspace: "Discover Gmail tools", inventory_write_policy: "Inventory is declared with set_connector_inventory(lane: 'email', sources), completion flags are saved with update_company_hub(section: 'scheduled_tasks')." },
            calendar: { capability: ["calendar_search"], microsoft_365: ["outlook_calendar_search"], availability_only: ["find_meeting_availability"], google_workspace: "Discover Google Calendar tools", inventory_write_policy: "Inventory is declared with set_connector_inventory(lane: 'calendar', sources), completion flags are saved with update_company_hub(section: 'scheduled_tasks')." },
            documents: { capability: ["document_search", "document_read"], microsoft_365: ["sharepoint_search", "sharepoint_folder_search", "read_resource"], other_verified_providers: ["Google Drive", "Box", "Dropbox"], inventory_write_policy: "Inventory is declared with set_connector_inventory(lane: 'documents', sources), completion flags are saved with update_company_hub(section: 'scheduled_tasks')." },
            transcripts: { capability: ["meeting_transcript_search", "meeting_transcript_read"], verified_recorders: ["Fathom", "Fireflies", "Granola", "Grain", "Read AI", "tl;dv", "Zoom"], inventory_write_policy: "Source configuration uses set_transcript_config and the inventory is also declarable with set_connector_inventory(lane: 'transcripts', sources), completion flags are saved with update_company_hub(section: 'scheduled_tasks')." },
            team_comms: { capability: ["team_comms_search"], microsoft_365: ["chat_message_search", "read_resource"], other_verified_providers: ["Slack"] },
            crm_read: { capability: ["crm_read"], other_verified_providers: ["HubSpot (read-only)"] },
            scheduling_services: { other_verified_providers: ["Calendly"], caution: "Scheduling-service events do not replace authoritative calendar-provider coverage." },
          };

export const SETUP_RULES = [
            "NEVER call CloseDeals a CRM. It is a sales intelligence layer.",
            "NEVER ask a question you could answer yourself. Infer, present, refine, save.",
            "Complete each step before moving to the next.",
            "Discover connector tools at the start of every session, including scheduled tasks, and use every configured provider in each required capability lane.",
            "Microsoft 365 reads use outlook_email_search, outlook_calendar_search, find_meeting_availability, sharepoint_search, sharepoint_folder_search, chat_message_search, and read_resource exactly as exposed.",
            "Verified optional lanes include Slack team communications, read-only HubSpot CRM context, Box/Dropbox documents, and native recorder connectors. Calendly scheduling does not replace full calendar-provider coverage.",
            "Track each expected provider as complete, partial, unavailable, or failed. Never report a global empty result unless all expected providers completed successfully for the exact range.",
            "Treat connector IDs as opaque provider-qualified values, retain connector-supplied URLs only, and use full-read tools before deciding current state.",
            "Email mining targets the largest successful trailing history window per provider: 6 months, 3 months, 2 months, then 30 days.",
            "After email mining, transform context into companies, opportunities, and open-loop tasks before transcripts, sales context docs, calendar, or morning brief setup.",
            "Native connector writes require the exact tool, connector/admin permission, and user approval. Never claim a write happened if a gate is missing.",
            "Before scheduled tasks, ask whether the user receives external leads or runs ads. If yes, create inbound webhook tokens with create_inbound_token. One universal webhook is enough, but separate tokens per source are allowed for attribution and easy revocation.",
            "Inbound webhooks only store raw payloads in the database. Claude ingests them later through the automated Webhook/Inbound Queue Processing scheduled task, which calls get_pending_inbound, maps the payload into CloseDeals records, and resolves each item.",
            "Be conversational. Claude drives, the user steers.",
          ];

export const SETUP_STEPS: Array<{ key: SetupStepKey; name: string; parts: Array<{ when?: SetupCondition; text: string }> }> = [
  { key: "company_profile", name: SETUP_STEP_NAMES.company_profile, parts: [
      { when: "new_user", text: "NEW USER INTRO (say this first, then roll directly into setup with no pause): " +
              "'Here\\'s how this works: I\\'m going to learn your business, how you sell, and how you write. " +
              "Once I know that, I handle the daily grind for you: morning briefs with your pipeline and meetings, " +
              "pre-meeting intel on everyone in the room, follow-up drafts in your voice, and nudges when deals go cold. " +
              "Setup takes one conversation. I\\'ll pull what I can from your website and email, draft everything, " +
              "and you just tell me what to fix. Ready? Let\\'s go.' " +
              "Then immediately: " },
      { text: "Say: 'What's your company website?' " +
            "When they give a URL: 1) Use `WebFetch` to pull the website content. 2) Extract whatever you find. 3) Save via `update_company_hub(section: 'company_overview', data: {...})`." }
    ] },
  { key: "products_services", name: SETUP_STEP_NAMES.products_services, parts: [
      { text: "INFER FIRST. Present products inferred from company_overview, confirm, save via update_company_hub(section: 'products')." }
    ] },
  { key: "ideal_customer_profile", name: SETUP_STEP_NAMES.ideal_customer_profile, parts: [
      { text: "INFER FIRST. Synthesize a COMPLETE draft ICP from context. Save via update_company_hub(section: 'icp')." }
    ] },
  { key: "sales_process", name: SETUP_STEP_NAMES.sales_process, parts: [
      { text: "INFER FIRST. Propose a COMPLETE sales process. Save via update_company_hub(section: 'sales_process'). Then move directly into provider-native email voice calibration and pipeline bootstrap. Do not switch into an inquiry-style voice interview." }
    ] },
  { key: "voice_calibration", name: SETUP_STEP_NAMES.voice_calibration, parts: [
      { when: "tone_prefs_missing", text: "First infer a lightweight tone seed from current_context.products_services, current_context.icp, current_context.sales_process, and the conversation so far, then immediately save it with update_company_hub(section: 'tone_prefs', data: {...}). This is an internal seed only. Avoid inquiry-style onboarding. Do not make the user describe their writing style from scratch. Connected sent email is the source of truth when available. " },
      { text: "Voice calibration is email-provider-first. Discover tools at the start of this session and identify every configured provider that can search sent email and fully read a selected message or thread. For Microsoft 365 use outlook_email_search with an explicit Sent Items scope and read_resource; never infer sent direction from address position or snippets. For Gmail use discovered Gmail search/profile/full-read tools; fixed Gmail names apply only when present. For any other verified provider, use only its exposed search and full-read schema. " +
            "If email providers are available, do not ask whether to use them. Search all configured providers the user relies on. Read 10-20 substantive sent messages across providers, skipping auto-replies, one-liners, forwards, legal/dispute mail, and newsletters. Search results and snippets are locators only; hydrate them with the provider full-read tool. Analyze writing patterns and call calibrate_voice_profile with source: 'connected_email' and per-provider complete, partial, unavailable, or failed statuses. Present the result briefly and ask only for corrections. " +
            "If no email read lane is available, offer the service the user uses, such as Google Workspace or a Microsoft 365 work account, through suggest_connectors. Microsoft 365 personal Outlook accounts are not supported. Connector search approval, propagation delay, or a Connected-but-not-Used card is not a decline; re-check tools after each action. " +
            "Only after the user explicitly declines all email connectors may you infer a provisional voice profile and save status: 'email_connectors_declined' plus email_mining_skipped: true. If fewer than 3 substantive messages exist, save a provisional tone-seed profile with status: 'needs_more_sent_email'." }
    ] },
  { key: "email_mining", name: SETUP_STEP_NAMES.email_mining, parts: [
      { text: "Call get_company_hub first and use connector_expectations.email as the minimum provider/account/mailbox inventory. Discover every expected email provider/account. For Microsoft 365 use outlook_email_search with explicit date bounds, query authoritative received/Inbox and Sent scopes separately when supported, and then use read_resource for selected messages. Preserve the raw opaque message ID as message_id and connector-supplied RFC internetMessageId unchanged as internet_message_id; prefer the stable Internet Message ID for duplicate detection while retaining the raw ID for source access. Never parse or fabricate either ID. Otherwise use only connector-reported mailbox identity or direction; never guess direction or import an ambiguous row. For Gmail use discovered Gmail tools and Gmail query syntax only on Gmail. Other verified providers must follow their exposed schemas. Track each provider as complete, partial, unavailable, or failed. " +
            "For each provider attempt 6 months, 3 months, 2 months, then 30 days, with timezone-aware bounds when supported. Paginate the largest successful range until exhausted or capped. A fully exhausted zero-result provider is complete. Never report no email or no activity unless every expected provider completed successfully and returned zero. " +
            "Filter list_email_exclusions, preserve available names/addresses/subject/timestamp/provider/account, use opaque provider-qualified IDs, and retain only connector-supplied URLs. Record opaque mailboxes/scopes in resources_queried and set resource_enumeration_complete true only when every expected resource was queried or the connector guarantees full-account scope; unenumerable shared mailboxes and capped searches are partial. Pass exact per-message mailbox_email or connector-authoritative direction plus raw message_id and supplied internet_message_id to import_email_batch; use batch user_email only for a single-mailbox batch. Import batches of 25-50. Group by thread, contact, company, provider, and account. Use source: 'email_mining' for deals and tasks. Broad search is discovery only; targeted relationship refresh must use full reads. For Microsoft 365 use outlook_email_search then read_resource. For Gmail use discovered search plus full-thread/message tools. Save provider-qualified evidence with save_relationship_state. " +
            "After all providers reach a terminal status, save email_mining_complete: true with email_provider_statuses, email_history_window_days, email_messages_imported, opportunities, tasks, and relationship refresh counts. " +
            "Two different tools are involved and they are not interchangeable: declare the expected inventory with set_connector_inventory(lane: 'email', sources: [{ provider, account_id, resources_queried }]), and save the completion flags and provider status maps with update_company_hub(section: 'scheduled_tasks', data: {...}). Until the email lane is declared, every brief reports expected_source_inventory_unverified for email. " +
            "State partial or failed providers plainly; a completed setup step is not proof of complete coverage. If no provider is available, suggest Google Workspace or Microsoft 365. Only explicit decline of every applicable provider may set email_mining_skipped: true." }
    ] },
  { key: "transcript_setup", name: SETUP_STEP_NAMES.transcript_setup, parts: [
      { text: "Call get_company_hub for connector_expectations, then call get_transcript_config for the saved source and auto_process inventory before enumerating anything. Discover every configured or explicitly expected transcript or meeting-note provider. Process only auto_process true sources; skip false sources without searching, reading, or logging their items and report configured disabled. Native verified recorder examples include Fathom, Fireflies, Granola, Grain, Read AI, tl;dv, and Zoom. For file-backed transcripts, use Microsoft 365 sharepoint_search/sharepoint_folder_search plus read_resource, discovered Google Drive tools, or verified Box/Dropbox tools. chat_message_search is team communications, not proof of a transcript. " +
            "Pull up to 6 months where supported, keep connector-supplied URLs only, process useful content, and track provider statuses. Preserve stable drive/library/workspace/site source_namespace_id separately from movable folder source_container_id; stable identity is provider + account + namespace + opaque object ID, so a folder move cannot change identity. Save every stable source with set_transcript_config(sources: [{ provider, account_id, source_namespace_id, container_id, container_name, container_type, auto_process }]); use legacy drive_folder_id only for confirmed Google Drive and never fabricate cross-provider IDs. If no source is available, suggest the named recorder or file provider. Explicit decline of all sources may set transcript_ingestion_skipped; otherwise save transcript_setup_complete with transcript_provider_statuses and report partial coverage. " +
            "set_transcript_config remains the tool for transcript source configuration; the same expected inventory is also reachable as set_connector_inventory(lane: 'transcripts', sources: [{ provider, account_id, resources_queried }]), while completion flags and provider status maps are saved with update_company_hub(section: 'scheduled_tasks', data: {...})." }
    ] },
  { key: "sales_context_docs", name: SETUP_STEP_NAMES.sales_context_docs, parts: [
      { text: "Call get_company_hub for connector_expectations, then call get_transcript_config for the saved file-source and auto_process inventory before enumerating anything. Discover every configured or explicitly expected document search/read provider. Skip auto_process false transcript/file sources without searching, reading, or logging their items and report configured disabled. Microsoft 365 uses sharepoint_search/sharepoint_folder_search followed by read_resource for SharePoint and OneDrive. Use discovered Google Drive, Box, Dropbox, or other verified document tools according to their schemas. Search all enabled applicable providers for sales assets, index confirmed material, preserve stable drive/library/workspace/site source_namespace_id separately from movable folder source_container_id, keep opaque provider-qualified object IDs and connector-supplied URLs, and track complete, partial, unavailable, or failed status. Stable identity is provider + account + namespace + object ID, so a folder move cannot create a duplicate. Only explicit decline of all applicable document sources may set sales_context_docs_skipped; otherwise save sales_context_docs_complete with sales_context_provider_statuses and report gaps. " +
            "Two different tools are involved and they are not interchangeable: declare the expected inventory with set_connector_inventory(lane: 'documents', sources: [{ provider, account_id, resources_queried }]), and save the completion flags and provider status maps with update_company_hub(section: 'scheduled_tasks', data: {...})." }
    ] },
  { key: "calendar_setup", name: SETUP_STEP_NAMES.calendar_setup, parts: [
      { text: "Call get_company_hub first and use connector_expectations.calendar as the minimum provider/account/calendar inventory. Discover every expected calendar provider/account. Microsoft 365 events use outlook_calendar_search; find_meeting_availability is availability only. Google Calendar and other verified providers use their discovered event tools. Query past 90 days and next 30 days with explicit timezone-aware bounds, enumerate relevant calendars, and paginate. Record opaque resources_queried and set resource_enumeration_complete true only after every expected calendar was queried or the tool guarantees full-account scope; unenumerable shared calendars and capped searches are partial. For Microsoft 365 call read_resource for each selected event when exposed, preserve iCalUId unchanged as calendar_event_uid plus occurrence_key, and use hydrated attendees and lifecycle authoritatively. Pass lifecycle fields only when supplied and attendees_complete true only when sync_calendar_event exposes it and full hydration proved completeness. Classify attendee is_internal and event is_internal_only only from verified mailbox/domain context; never create prospect contacts or prep briefs for verified internal-only meetings. Call import_past_meetings for historical events. Call sync_calendar_event for upcoming events and every supplied cancellation, deletion, decline, or attendee removal before filtering. Preserve opaque provider-qualified IDs and connector-supplied URLs. Never say there are no meetings unless every expected provider/resource completed successfully and returned zero. Only explicit decline of all applicable calendars may set calendar_setup_skipped; otherwise save calendar_setup_complete with calendar_provider_statuses and report gaps. " +
            "Two different tools are involved and they are not interchangeable: declare the expected inventory with set_connector_inventory(lane: 'calendar', sources: [{ provider, account_id, resources_queried }]), and save the completion flags and provider status maps with update_company_hub(section: 'scheduled_tasks', data: {...}). Until the calendar lane is declared, every brief reports expected_source_inventory_unverified for calendar." }
    ] },
  { key: "inbound_sources", name: SETUP_STEP_NAMES.inbound_sources, parts: [
      { text: "Do not move to scheduled tasks or morning brief timing yet. First ask whether leads arrive from external sources or ads. " +
            "Say: 'Do you get leads from external sources or run ads, like Meta Ads, Google Ads, LinkedIn Lead Gen, website forms, Typeform, Webflow, Calendly, Zapier, Make, HubSpot, or another system?' " +
            "If the user says yes or names a source, call list_inbound_tokens first so you do not duplicate existing webhook tokens. Explain: 'One universal CloseDeals webhook can accept all lead payloads, but if you want cleaner source tracking and easier revocation I can create separate webhook URLs for each source.' " +
            "For each requested source, call create_inbound_token(label: '<source label>'). Give the returned webhook_url exactly as returned by the tool, plus the source query string shown in the tool response when available. Never invent a webhook URL. Tell the user to configure the external system to POST JSON to the URL. " +
            "Explain the ingestion model clearly: the webhook itself only authenticates the token and writes the raw payload to the inbound_queue database table with status pending. Claude processes those rows later through the automated Webhook/Inbound Queue Processing scheduled task by calling get_pending_inbound, deciding what the payload represents, creating or updating contacts, companies, deals, activities, and tasks with the appropriate tools, then calling resolve_inbound_item. " +
            "If the user has no external lead sources or explicitly declines webhooks, mark update_company_hub(section: 'scheduled_tasks', data: { inbound_sources_skipped: true }) and call get_setup_guide again. Otherwise, after creating or confirming the needed webhook tokens, mark update_company_hub(section: 'scheduled_tasks', data: { inbound_sources_complete: true, inbound_sources_completed_at: '<ISO timestamp>', inbound_webhook_labels: ['<labels>'], inbound_webhook_processing_required: true }) and call get_setup_guide again." }
    ] },
  { key: "scheduled_tasks", name: SETUP_STEP_NAMES.scheduled_tasks, parts: [
      { text: "Only now configure scheduled tasks and morning brief timing. Do not ask for timing until email mining, transcripts, document context, calendar setup, and inbound sources are complete or explicitly skipped. " +
            "Say: 'Everything we just set up can run two ways: you can ask for it on demand, or we can schedule it to run proactively. Claude schedules can run at most once an hour, and scheduled-task slots are limited, so I recommend a consolidated hourly working-hours automation that batches pre-meeting prep, post-meeting follow-up, webhook ingestion, and follow-up/email draft prep. Do you want the recommended ongoing schedule, or should we leave anything on demand only?' Ask for morning brief time and normal working hours. Never recommend 15-minute or 30-minute schedules. " +
            "Recommended tasks: Morning Brief daily; Working-Hours Sales Automation hourly; Data & Context Refresh every 4h or daily across all configured email, transcript, and document providers; Pipeline & Intel Refresh daily or on demand; Follow-Up Autopilot if the user wants it. For the autopilot ask three separate questions, one at a time: whether they want Claude to write follow-ups and replies to their prospects, whether those should be saved as Gmail drafts for review (recommend this) or sent automatically, and how often it should run (suggest about 3 evenly spaced runs across working hours, remind them each Claude plan has a daily allowance of routine runs shared with their other tasks, and that runs cannot be more frequent than hourly). Then call set_follow_up_automation (confirm_send true only after a clear yes to sending) and create the scheduled task with the scheduled_task_prompt it returns, using the suggested run times. Every scheduled run is a new remote session, so its prompt must discover tools again, query every configured provider in each capability lane, record per-provider complete, partial, unavailable, or failed status, and never infer a global empty result from one provider. Microsoft 365 reads use outlook_email_search, outlook_calendar_search, find_meeting_availability, sharepoint_search, sharepoint_folder_search, chat_message_search, and read_resource exactly as exposed. Microsoft 365 mail writes use only the matching loaded outlook_create_draft, outlook_create_reply_draft, outlook_create_reply_all_draft, outlook_update_draft, outlook_send_draft, outlook_send_mail, or outlook_forward_mail; calendar writes use only the matching loaded outlook_create_event, outlook_update_event, outlook_delete_event, or outlook_respond_to_event. Gmail and other connector writes likewise require the exact loaded draft/send/reply/forward action. Every write requires connector/admin policy, user approval, and a successful result before claiming it occurred. Saved task prompts are independent copies, so template updates do not rewrite existing tasks. Use the 2026-08-20-provider-native-v1 marker, edit or recreate any saved task that lacks it, and run each task once to verify permissions and provider coverage. Save the task configuration after creation or update." }
    ] },
  { key: "complete", name: SETUP_STEP_NAMES.complete, parts: [
      { text: "Summarize setup, including per-provider email, calendar, transcript, and document status, then transition into the first real task. If no email or calendar source is connected, suggest the services the user actually uses, such as Google Workspace or a Microsoft 365 work account." }
    ] },
];

export function resolveSetupState(profile: SetupProfile, inboundTokens: readonly SetupInboundToken[]) {
  const companyOverview = profile?.companyOverview as Record<string, unknown> | null;

        const hasCompany = !!(companyOverview && (companyOverview.name || companyOverview.website) && Object.keys(companyOverview).length > 0);
        const hasProducts = !!(profile?.productsServices && Array.isArray(profile.productsServices) && (profile.productsServices as unknown[]).length > 0);
        const hasIcp = !!(profile?.icp && typeof profile.icp === 'object' && Object.keys(profile.icp as object).length > 0);
        const hasSalesProcess = !!(profile?.salesProcess && typeof profile.salesProcess === 'object' && Object.keys(profile.salesProcess as object).length > 0);
        const hasTonePrefs = !!(profile?.tonePreferences && typeof profile.tonePreferences === 'object' && Object.keys(profile.tonePreferences as object).length > 0);
        const scheduledTaskPrefs = profile?.scheduledTaskPreferences as Record<string, unknown> | null;
        const hasVoiceProfile = !!(profile?.voiceProfile && typeof profile.voiceProfile === 'object' && Object.keys(profile.voiceProfile as object).length > 0);
        const hasVoiceCalibrationDone = hasVoiceProfile || scheduledTaskPrefs?.voice_calibration_skipped === true;
        const hasEmailMining = scheduledTaskPrefs?.email_mining_complete === true || scheduledTaskPrefs?.email_mining_skipped === true;
        const hasTranscriptSetup = scheduledTaskPrefs?.transcript_setup_complete === true || scheduledTaskPrefs?.transcript_ingestion_skipped === true;
        const hasSalesContextDocs = scheduledTaskPrefs?.sales_context_docs_complete === true || scheduledTaskPrefs?.sales_context_docs_skipped === true;
        const hasCalendarSetup = scheduledTaskPrefs?.calendar_setup_complete === true || scheduledTaskPrefs?.calendar_setup_skipped === true;
        const hasActiveInboundToken = inboundTokens.some((token) => token.isActive);
        const hasInboundSources =
          scheduledTaskPrefs?.inbound_sources_complete === true ||
          scheduledTaskPrefs?.inbound_sources_skipped === true ||
          hasActiveInboundToken;
        const hasScheduledTasks = !!(
          scheduledTaskPrefs &&
          typeof scheduledTaskPrefs === 'object' &&
          scheduledTaskPrefs.configured === true &&
          hasEmailMining &&
          hasTranscriptSetup &&
          hasSalesContextDocs &&
          hasCalendarSetup &&
          hasInboundSources
        );
  const completedSteps: string[] = [];
        if (hasCompany) completedSteps.push("company_profile");
        if (hasProducts) completedSteps.push("products_services");
        if (hasIcp) completedSteps.push("ideal_customer_profile");
        if (hasSalesProcess) completedSteps.push("sales_process");
        if (hasTonePrefs) completedSteps.push("communication_preferences");
        if (hasVoiceCalibrationDone) completedSteps.push("voice_calibration");
        if (hasEmailMining) completedSteps.push("email_mining");
        if (hasTranscriptSetup) completedSteps.push("transcript_setup");
        if (hasSalesContextDocs) completedSteps.push("sales_context_docs");
        if (hasCalendarSetup) completedSteps.push("calendar_setup");
        if (hasInboundSources) completedSteps.push("inbound_sources");
        if (hasScheduledTasks) completedSteps.push("scheduled_tasks");
  let nextStep: SetupStepKey;
  if (!hasCompany) nextStep = "company_profile";
  else if (!hasProducts) nextStep = "products_services";
  else if (!hasIcp) nextStep = "ideal_customer_profile";
  else if (!hasSalesProcess) nextStep = "sales_process";
  else if (!hasTonePrefs || !hasVoiceCalibrationDone) nextStep = "voice_calibration";
  else if (!hasEmailMining) nextStep = "email_mining";
  else if (!hasTranscriptSetup) nextStep = "transcript_setup";
  else if (!hasSalesContextDocs) nextStep = "sales_context_docs";
  else if (!hasCalendarSetup) nextStep = "calendar_setup";
  else if (!hasInboundSources) nextStep = "inbound_sources";
  else if (!hasScheduledTasks) nextStep = "scheduled_tasks";
  else nextStep = "complete";
  const conditions: SetupCondition[] = [];
  if (completedSteps.length === 0) conditions.push("new_user");
  if (!hasTonePrefs) conditions.push("tone_prefs_missing");
  return {
    flags: { hasCompany, hasProducts, hasIcp, hasSalesProcess, hasTonePrefs, hasVoiceProfile,
      hasVoiceCalibrationDone, hasEmailMining, hasTranscriptSetup, hasSalesContextDocs,
      hasCalendarSetup, hasActiveInboundToken, hasInboundSources, hasScheduledTasks },
    completedSteps, nextStep, conditions,
  };
}

export function buildSetupGuide(profile: SetupProfile, inboundTokens: readonly SetupInboundToken[]) {
  const companyOverview = profile?.companyOverview as Record<string, unknown> | null;
  const { completedSteps, nextStep, conditions } = resolveSetupState(profile, inboundTokens);
  const step = SETUP_STEPS.find((entry) => entry.key === nextStep);
  if (!step) throw new Error(`Unknown setup step: ${nextStep}`);
  const instructions = step.parts.filter((part) => !part.when || conditions.includes(part.when))
    .map((part) => part.text).join("");
  const totalSteps = Object.keys(SETUP_STEP_NAMES).length - 1;
  return {
    product_name: "CloseDeals",
    product_type: "sales intelligence layer (NOT a CRM - never call it that)",
    is_new_user: completedSteps.length === 0,
    completed_steps: completedSteps,
    total_steps: totalSteps,
    progress: `Step ${completedSteps.length + 1} of ${totalSteps} - ${SETUP_STEP_NAMES[nextStep] || nextStep}`,
    next_step: nextStep,
    instructions: instructions,
    current_context: {
      company_overview: companyOverview || {},
      products_services: profile?.productsServices || [],
      icp: profile?.icp || {},
      sales_process: profile?.salesProcess || {},
      tone_preferences: profile?.tonePreferences || {},
    },
    connector_checks: SETUP_CONNECTOR_CHECKS,
    rules: SETUP_RULES,
  };
}
