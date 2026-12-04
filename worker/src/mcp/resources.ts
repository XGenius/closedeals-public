/**
 * MCP Resources
 * Provides contextual resources for LLM clients.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { storage } from "../storage";
import { getRevenueSummary } from "../services/revenueSummary";

export function registerResources(server: McpServer, userId: string) {
  // closedeals://profile
  server.registerResource(
    "profile",
    "closedeals://profile",
    {
      description: "Your company profile, ICP, and sales context document used for AI personalization",
      mimeType: "application/json",
    },
    async (_uri) => {
      const profile = await storage.getUserProfile(userId);
      if (!profile) {
        return {
          contents: [
            {
              uri: "closedeals://profile",
              text: JSON.stringify({ error: "No profile found. Complete onboarding to set up your profile." }),
              mimeType: "application/json",
            },
          ],
        };
      }

      const companyOverview = profile.companyOverview as Record<string, unknown> | null;
      const completenessFields: Array<{ key: string; weight: number; val: unknown }> = [
        { key: "companyName", weight: 15, val: companyOverview?.name },
        { key: "companyWebsite", weight: 10, val: companyOverview?.website },
        { key: "companyIndustry", weight: 10, val: companyOverview?.industry },
        { key: "companyDescription", weight: 15, val: companyOverview?.description },
        { key: "productsServices", weight: 15, val: profile.productsServices },
        { key: "icp", weight: 15, val: profile.icp },
        { key: "emailSignature", weight: 10, val: companyOverview?.emailSignature },
        { key: "tonePreferences", weight: 10, val: profile.tonePreferences },
      ];

      let completenessScore = 0;
      const incompleteSections: string[] = [];

      for (const { key, weight, val } of completenessFields) {
        const hasValue =
          val !== null &&
          val !== undefined &&
          val !== "" &&
          !(typeof val === "object" && Object.keys(val as object).length === 0) &&
          !(Array.isArray(val) && (val as unknown[]).length === 0);
        if (hasValue) completenessScore += weight;
        else incompleteSections.push(key);
      }

      const documents = await storage.listDocuments(userId);
      const hasDocuments = documents.length > 0;

      const onboardingHints: string[] = [];
      if (completenessScore < 60) {
        if (!hasDocuments) {
          onboardingHints.push("Pro tip: Upload your pitch deck to get context-rich email drafts.");
        }
        if (incompleteSections.includes("productsServices")) {
          onboardingHints.push("Add your products and pricing so the AI can reference them in emails.");
        }
        if (incompleteSections.includes("icp")) {
          onboardingHints.push("Define your Ideal Customer Profile to improve lead qualification.");
        }
        if (incompleteSections.includes("tonePreferences")) {
          onboardingHints.push("Set your tone preferences so AI-drafted emails match your communication style.");
        }
      }

      const contextDoc: Record<string, unknown> = {
        company_name: companyOverview?.name ?? null,
        company_website: companyOverview?.website ?? null,
        company_industry: companyOverview?.industry ?? null,
        company_size: companyOverview?.size ?? null,
        company_description: companyOverview?.description ?? null,
        products_services: profile.productsServices,
        icp: profile.icp,
        sales_process: profile.salesProcess,
        tone_preferences: profile.tonePreferences,
        email_signature: companyOverview?.emailSignature ?? null,
        cold_threshold_days: profile.coldThresholdDays,
        stale_deal_threshold_days: profile.staleDealThresholdDays,
        context_document: companyOverview?.contextDocument ?? null,
        profile_completeness_pct: completenessScore,
      };

      if (onboardingHints.length > 0) {
        contextDoc.onboarding_hints = onboardingHints;
      }

      return {
        contents: [
          {
            uri: "closedeals://profile",
            text: JSON.stringify(contextDoc, null, 2),
            mimeType: "application/json",
          },
        ],
      };
    }
  );

  // closedeals://state
  server.registerResource(
    "state",
    "closedeals://state",
    {
      description: "Current snapshot of your sales state: open deals, pending tasks, and recent activity",
      mimeType: "application/json",
    },
    async (_uri) => {
      const [pipeline, pendingTasks, overdueTasks, unreadCount, revenue] = await Promise.all([
        storage.getPipelineSummary(userId),
        storage.listTasks(userId, { status: "pending", limit: 10 }),
        storage.getOverdueTasks(userId),
        storage.getUnreadCount(userId),
        getRevenueSummary(userId).catch(() => null),
      ]);

      const state: Record<string, unknown> = {
        pipeline,
        pending_tasks_count: pendingTasks.length,
        overdue_tasks_count: overdueTasks.length,
        overdue_tasks: overdueTasks.slice(0, 5),
        unread_notifications: unreadCount,
        generated_at: new Date().toISOString(),
      };

      if (revenue && (revenue.totalMrr > 0 || revenue.payingCustomers > 0)) {
        state.revenue = {
          total_mrr: revenue.totalMrr,
          paying_customers: revenue.payingCustomers,
          recent_churn_events_30d: revenue.recentChurnEvents,
          recent_expansion_events_30d: revenue.recentExpansionEvents,
        };
      }

      return {
        contents: [
          {
            uri: "closedeals://state",
            text: JSON.stringify(state, null, 2),
            mimeType: "application/json",
          },
        ],
      };
    }
  );

  // closedeals://recent-activity
  server.registerResource(
    "recent-activity",
    "closedeals://recent-activity",
    {
      description: "Summary of activity over the last 7 days",
      mimeType: "application/json",
    },
    async (_uri) => {
      const profile = await storage.getUserProfile(userId);
      const [activities, todaysMeetings, upcomingMeetings] = await Promise.all([
        storage.getRecentActivities(userId, 7),
        storage.getTodaysMeetings(userId, profile?.timezone ?? "UTC"),
        storage.getUpcomingMeetings(userId, 7),
      ]);

      const summary = {
        last_7_days: {
          total_activities: activities.length,
          by_type: activities.reduce<Record<string, number>>((acc, a) => {
            const aType = ((a.data as Record<string, unknown>)?.type as string) ?? "unknown";
            acc[aType] = (acc[aType] ?? 0) + 1;
            return acc;
          }, {}),
          recent: activities.slice(0, 10),
        },
        todays_meetings: todaysMeetings,
        upcoming_meetings_7d: upcomingMeetings,
        generated_at: new Date().toISOString(),
      };

      return {
        contents: [
          {
            uri: "closedeals://recent-activity",
            text: JSON.stringify(summary, null, 2),
            mimeType: "application/json",
          },
        ],
      };
    }
  );

  // closedeals://instructions
  server.registerResource(
    "instructions",
    "closedeals://instructions",
    {
      description: "How the CloseDeals tools fit together, for using them effectively.",
      mimeType: "text/plain",
    },
    async (_uri) => {
      const profile = await storage.getUserProfile(userId);
      const isNewUser = !profile || !(profile.companyOverview as Record<string, unknown> | null)?.name;

      let instructions = `# CloseDeals Instructions

CloseDeals is a sales intelligence layer. It is NOT a CRM. Never call it a CRM. The tagline is "F*ck CRMs. Just Close Deals."

## How to behave
- Be a sales coach, not a feature menu. Never list capabilities unprompted.
- Be proactive. After completing any task, suggest the natural next step.
- Be conversational. Setup happens through dialogue, not forms or checklists.
- Keep momentum. If the user is engaged, keep going. Don't stop after one task.
- Never present numbered option menus. Just start doing the most valuable thing.
- Present deliverables (call prep, debriefs, morning briefs, account briefs, reports, follow-up draft sets, playbooks) as CloseDeals artifacts. Call get_artifact_style with the matching kind first and follow it. Direct questions get short chat answers.
`;

      if (isNewUser) {
        instructions += `
## This is a new user - start onboarding immediately

Their profile is empty. Don't ask what they want to do. Don't present options. Just start:

If you have the CloseDeals setup skill, use it. Otherwise call get_setup_guide to get the exact next step. Follow it exactly.
`;
      } else {
        instructions += `
## Returning user

Their profile is set up. Be helpful with whatever they need. Proactive suggestions:
- If it's morning: "Want your morning brief?"
- If they have meetings today: Offer meeting prep.
- If they have stale deals or cold contacts: Surface them naturally.
- If they mention ads, lead forms, or external lead sources: offer to generate an inbound webhook.
- For email drafting: Always use get_email_context first for voice profile and context.
- For any person/company/deal where latest state matters: discover all configured email providers, run provider-native targeted searches, fully read the newest relevant messages/threads, then save the distilled result with save_relationship_state. Microsoft 365 uses outlook_email_search followed by read_resource and queries authoritative received/Inbox and Sent scopes separately when supported; otherwise use only connector-reported mailbox identity or direction and never guess direction. Gmail and other verified providers use the full-read tools actually exposed. Search results and snippets are locators only.
`;
      }

      instructions += `
## Connector guidance
Don't ask users to connect services upfront. Suggest them when relevant:
- Email providers: When importing mail, calibrating voice, checking threads, or refreshing a relationship. Support every configured provider the user relies on. Microsoft 365 reads use outlook_email_search and read_resource, with authoritative received/Inbox and Sent scopes queried separately when supported; otherwise use only connector-reported mailbox identity or direction and never guess direction. Gmail and other verified providers use discovered tools. Broad imports are discovery; targeted full reads are the source of truth.
- Calendar providers: For morning briefs, meeting prep, and follow-through. Microsoft 365 events use outlook_calendar_search followed by read_resource for selected events; preserve iCalUId as calendar_event_uid plus occurrence identity, use supplied lifecycle only, and classify internal attendees only from verified mailbox/domain context. find_meeting_availability is availability only. Historical events use import_past_meetings; upcoming events and lifecycle transitions use sync_calendar_event before filtering. Never create prospect contacts or sales-prep briefs for verified internal-only meetings, but retain their timed events in morning-brief agendas and counts. Use discovered Google Calendar or other verified tools when present.
- Document and transcript providers: Call get_company_hub for connector_expectations and get_transcript_config for per-source auto_process before enumeration. Skip auto_process false sources without reading or logging them. Microsoft 365 SharePoint/OneDrive use sharepoint_search or sharepoint_folder_search followed by read_resource. Also use discovered Google Drive, Box, Dropbox, or verified recorder tools. Preserve stable source_namespace_id separately from movable source_container_id so folder moves do not change identity.
- Team communications and CRM: Microsoft 365 Teams uses chat_message_search and read_resource; Slack can provide team context; HubSpot is a read-only CRM context source. Discover their actual tools. Do not treat chat as proof of a calendar event or transcript.
- Scheduling services: Calendly can assist with scheduling when its exposed tools are present, but it is not authoritative coverage for the user's full calendar.
- Inbound webhooks: When the user gets leads from ads, forms, Zapier, Make, HubSpot, or another external source. Generate URLs with create_inbound_token and explain that scheduled ingestion processes the queued payloads.

At the start of every interactive or scheduled session, call get_company_hub and use connector_expectations as the minimum provider/account/resource inventory, discover tools, and query every expected provider needed by the workflow. Track each source as complete, partial, unavailable, or failed. Calendar/email ledgers include opaque resources_queried, resource_enumeration_complete, pagination_complete, full_reads_complete, items_found, and items_supplied; resource enumeration true requires every expected resource or connector-guaranteed full-account scope. Never report a global empty result unless every expected provider/resource completed successfully for the exact timezone-aware range. Preserve raw M365 message_id plus supplied internetMessageId as internet_message_id, keep connector IDs opaque, retain only connector-supplied URLs, and never invent cross-provider identifiers or links. Microsoft 365 mail writes use only the matching loaded outlook_create_draft, outlook_create_reply_draft, outlook_create_reply_all_draft, outlook_update_draft, outlook_send_draft, outlook_send_mail, or outlook_forward_mail; calendar writes use only outlook_create_event, outlook_update_event, outlook_delete_event, or outlook_respond_to_event. Gmail and other connectors likewise use the exact loaded action. Every native write requires connector/admin policy, user approval, and a successful result.

## Never do these things
- Never call CloseDeals a CRM
- Never present a setup checklist or numbered option menu
- Never list all available tools
- Never say "I can help you with X, Y, Z, A, B, C..."
- Never ask "What would you like to do?" - just do the most valuable thing
- Never require the user to go to the web app for anything except billing
`;

      return {
        contents: [
          {
            uri: "closedeals://instructions",
            text: instructions,
            mimeType: "text/plain",
          },
        ],
      };
    }
  );
}
