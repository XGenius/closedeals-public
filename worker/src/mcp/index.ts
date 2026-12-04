/**
 * CloseDeals MCP Server (Worker)
 *
 * Builds a per-request `McpServer` instance scoped to a single userId.
 * Mounted at POST /mcp via `worker/src/routes/mcp.ts` using the
 * `createMcpHandler` (Request/Response-based).
 *
 * Authentication is handled by the worker auth middleware before this
 * factory is called, by the time we're building the server, the userId
 * has already been validated against `oauth_access_tokens`.
 */

import { McpServer } from "@modelcontextprotocol/server";
import type { SkillsExtension } from "@modelcontextprotocol/server/ext/skills";
import { SERVER_INSTRUCTIONS } from "./serverInstructions";
import { registerActivityTools } from "./tools/activities";
import { registerBriefingTools } from "./tools/briefings-intel";
import { registerBriefTools } from "./tools/briefs";
import { registerCompanyTools } from "./tools/companies";
import { registerContactTools } from "./tools/contacts";
import { registerContextTools } from "./tools/context";
import { registerDealTools } from "./tools/deals";
import { registerDocumentTools } from "./tools/documents";
import { registerEmailTools } from "./tools/email";
import { registerFollowUpTools } from "./tools/followUps";
import { registerImportTools } from "./tools/import";
import { registerInboundTools } from "./tools/inbound";
import { registerIntelligenceActionTools } from "./tools/intelligence-tools";
import { registerIntelligenceTools } from "./tools/intelligence";
import { registerMeetingTools } from "./tools/meetings";
import { registerRecordTools } from "./tools/records";
import { registerReportTools } from "./tools/reports";
import { registerSettingsTools } from "./tools/settings";
import { registerTaskTools } from "./tools/tasks";
import { registerTranscriptTools } from "./tools/transcripts";
import { registerResources } from "./resources";
import { registerPresentationTools } from "./tools/presentation";
import { registerPipelineDashboardApp } from "./apps/pipelineDashboard";
import {
  OPENAI_SERVER_INSTRUCTIONS,
  openaiRegistrationServer,
  type McpSurface,
} from "./openaiSurface";

/**
 * Build an MCP server instance for a specific user.
 *
 * This is called once per MCP request; the transport (stateless Streamable
 * HTTP) connects to this instance and serves the single JSON-RPC exchange.
 *
 * `teamId` and `role` come from `mcpAuthMiddleware` (which resolved the caller's
 * single active membership). They are reserved for the admin-only `team_*`
 * toolset a later block registers when `role === "admin"`; member tools stay
 * self-scoped and ignore them.
 */
export function createMcpServer(
  userId: string,
  teamId: string,
  role: string,
  skills?: SkillsExtension,
  surface: McpSurface = "default",
): McpServer {
  const official = surface === "openai";
  const server = new McpServer(
    {
      name: "closedeals",
      version: "1.1.0",
    },
    {
      instructions: official ? OPENAI_SERVER_INSTRUCTIONS : SERVER_INSTRUCTIONS,
      capabilities: official
        ? { tools: {} }
        : { tools: {}, resources: {}, prompts: {} },
    }
  );

  // The official directory profile is a fixed, request-local presentation.
  // Canonical registration functions and handlers stay the source of truth;
  // this proxy can only narrow what they register.
  const registrationServer = official ? openaiRegistrationServer(server) : server;

  // ---- Tool registration (20 modules) ----
  registerContactTools(registrationServer, userId);
  registerCompanyTools(registrationServer, userId);
  registerDealTools(registrationServer, userId);
  registerRecordTools(registrationServer, userId);
  registerTaskTools(registrationServer, userId);
  registerMeetingTools(registrationServer, userId);
  registerEmailTools(registrationServer, userId);
  registerFollowUpTools(registrationServer, userId);
  registerActivityTools(registrationServer, userId);
  registerContextTools(registrationServer, userId);
  registerImportTools(registrationServer, userId);
  registerDocumentTools(registrationServer, userId);
  registerSettingsTools(registrationServer, userId);
  registerIntelligenceTools(registrationServer, userId);
  registerIntelligenceActionTools(registrationServer, userId);
  registerReportTools(registrationServer, userId);
  registerInboundTools(registrationServer, userId);
  registerTranscriptTools(registrationServer, userId);
  registerBriefTools(registrationServer, userId);
  registerBriefingTools(registrationServer, userId);

  if (!official) {
    registerPresentationTools(server);
    registerPipelineDashboardApp(server, userId);

    // ---- Resources ----
    registerResources(server, userId);
    skills?.attach(server);

  }

  // ---- Prompts (invocable templates in Cowork) ----
  if (!official) server.registerPrompt(
    "setup",
    { description: "Set up CloseDeals - guided onboarding for new users" },
    async () => ({
      messages: [{
        role: "user" as const,
        content: {
          type: "text" as const,
          text: "I want to set up CloseDeals. If you have the CloseDeals setup skill, use it. Otherwise call the get_setup_guide tool first to see what needs to be configured, then follow its instructions step by step. Do not present menus or ask what I want - just start the guided setup.",
        },
      }],
    })
  );

  if (!official) server.registerPrompt(
    "morning_brief",
    { description: "Get your daily sales briefing" },
    async () => ({
      messages: [{
        role: "user" as const,
        content: {
          type: "text" as const,
          text: "Generate my morning sales brief. Call get_company_hub first and use connector_expectations as the minimum expected provider/account/resource set. Discover tools for this session. Query every expected calendar provider from today at 00:00 through the day after tomorrow at 00:00. For Microsoft 365 use outlook_calendar_search plus read_resource for every selected event when exposed; preserve iCalUId as calendar_event_uid plus occurrence identity. Classify internal attendees only from verified mailbox/domain context. Before filtering or generation, call sync_calendar_event for every returned active event and every supplied lifecycle row. Keep internal-only timed meetings in the agenda and meeting count while suppressing prospect-contact creation and sales prep for them. Capture email_query_as_of immediately before the first email query and use it as the common upper bound for the preceding 24 hours across every expected email provider. For Microsoft 365 use outlook_email_search plus read_resource, query authoritative received/Inbox and Sent scopes separately when supported, and never guess direction. Normalize provider, opaque account_id, raw opaque message_id, supplied RFC internetMessageId as internet_message_id, opaque conversation_id, and connector-supplied source_url. Map supplied boolean isRead or is_read to is_unread = !isRead. Use discovered tools for Google Workspace and other verified providers. Do not say there are no meetings unless every expected provider/resource completed successfully and the merged timed-event list, including internal-only meetings, is empty. Then call generate_morning_brief with normalized data, email_query_as_of, calendar_sources, and email_sources. Every source entry must include provider, account_id, query_status, query_range_start, query_range_end, opaque resources_queried, resource_enumeration_complete, pagination_complete, full_reads_complete, raw items_found, normalized items_supplied, and error_code when applicable. Resource enumeration is complete only after every expected resource was queried or the tool guarantees full-account scope; shared-resource or capped-query gaps are partial. Attribute every retained deduplicated item to one source so items_supplied sums to the normalized payload length. Cancelled, deleted, declined, and all-day events are dropped server-side and must NOT be counted in items_supplied.",
        },
      }],
    })
  );

  if (!official) server.registerPrompt(
    "meeting_prep",
    { description: "Prepare for an upcoming meeting" },
    async () => ({
      messages: [{
        role: "user" as const,
        content: {
          type: "text" as const,
          text: "Help me prepare for my next meeting. Call get_company_hub first and use connector_expectations as the minimum provider/account/resource inventory. Discover tools for this session and search every expected calendar provider using explicit local-time bounds. Microsoft 365 events use outlook_calendar_search plus read_resource for selected events; preserve iCalUId as calendar_event_uid plus occurrence identity, use supplied lifecycle only, and classify attendees from verified mailbox/domain context. find_meeting_availability is availability only. Record opaque resources_queried, resource_enumeration_complete, pagination_complete, full_reads_complete, and item counts for every expected calendar source. Sync every returned event and supplied lifecycle row before filtering, and never create prospect contacts or sales prep for verified internal-only meetings. Use discovered tools for Google Calendar and other verified providers. Preserve provider-qualified opaque IDs and connector-supplied URLs, report provider failures, and do not claim there is no meeting unless every expected provider/resource completed successfully. For each external attendee, query every expected email provider with search and full reads; Microsoft 365 uses outlook_email_search plus read_resource with authoritative Inbox/received and Sent scopes. Record the same resource, pagination, and full-read coverage per mail source, then call save_relationship_state and generate_meeting_brief with fully read relationship context.",
        },
      }],
    })
  );

  if (!official) server.registerPrompt(
    "follow_ups",
    { description: "Set up automated prospect follow-ups and replies as Gmail drafts or sent messages" },
    async () => ({
      messages: [{
        role: "user" as const,
        content: {
          type: "text" as const,
          text: "Set up automated follow-ups and replies for my prospects. Call set_follow_up_automation with no fields to see the current settings, recommend Gmail drafts for my review and turn on direct sending only if I clearly say so, propose per-run and per-day limits with a run schedule that fits my Claude plan, save them, then create the scheduled task with the scheduled_task_prompt that set_follow_up_automation returns (or the CloseDeals follow-ups skill when available).",
        },
      }],
    })
  );

  if (!official) server.registerPrompt(
    "scheduled_tasks",
    { description: "Set up CloseDeals scheduled or on-demand workflows with consolidated hourly automation" },
    async () => ({
      messages: [{
        role: "user" as const,
        content: {
          type: "text" as const,
          text: "Walk me through setting up CloseDeals scheduled tasks in Claude. Follow the scheduled tasks step of the CloseDeals setup skill, or of get_setup_guide when you don't have the skill, respect Claude's hourly minimum, and recommend consolidated hourly working-hours automation. Make every scheduled prompt discover tools on each run, query all configured providers in each required capability lane, retain per-provider status, and gate native writes on exact tool availability, connector/admin permission, and user approval. Ask what should be scheduled versus left on demand.",
        },
      }],
    })
  );

  return server;
}
