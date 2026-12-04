/**
 * MCP Tools: Context Retrieval
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import {
  degradedNote,
  searchWithContext,
  type SearchableTable,
} from "../../services/hybridSearch";
import { stripRawData } from "./intelligence";
import { getConnectorExpectations } from "../../services/connectorExpectations";
import { buildAuthenticatedUserIdentity } from "../../services/authenticatedUserIdentity";
import { buildSetupGuide, resolveSetupState } from "../setupGuide";
import { setupStepFile } from "../setupSkill";
import { isClosedStage } from "../../services/dealStage";
import { collapseDuplicateActivities } from "../../storage/activities";

const ACTIVITY_CONTENT_LIMIT = 1500;

/** Everything Claude needs to reason about one deal, in a single bounded response. */
async function buildSingleDealContext(userId: string, dealId: string) {
  const deal = await storage.getDeal(dealId, userId);
  if (!deal) return null;

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const [company, contacts, rawActivities, pendingTasks, upcoming] = await Promise.all([
    deal.companyId ? storage.getCompany(deal.companyId, userId) : Promise.resolve(undefined),
    storage.getDealContacts(dealId, userId),
    storage.getActivityTimeline(userId, { dealId, limit: 60 }),
    storage.listTasks(userId, { status: "pending", dealId, limit: 200 }),
    storage.getUpcomingMeetings(userId, 14),
  ]);

  const toTime = (v: unknown) => (v ? new Date(v as string).getTime() : NaN);
  const lastActivity = toTime(deal.lastActivityAt);
  const daysSinceLastActivity = Number.isFinite(lastActivity)
    ? Math.max(0, Math.floor((now.getTime() - lastActivity) / 86400000))
    : null;

  const stageChange = rawActivities.find(
    (a) => (a.data as Record<string, unknown> | null)?.type === "stage_change",
  );
  let lastStageChange: Record<string, unknown> | null = null;
  if (stageChange) {
    const d = (stageChange.data ?? {}) as Record<string, unknown>;
    const at = toTime(stageChange.occurredAt);
    lastStageChange = {
      from: d.old_stage ?? null,
      to: d.new_stage ?? null,
      occurred_at: Number.isFinite(at) ? new Date(at).toISOString() : null,
      days_in_stage: Number.isFinite(at) ? Math.max(0, Math.floor((now.getTime() - at) / 86400000)) : null,
    };
  }

  const taskDue = (t: { data: unknown }) => {
    const due = ((t.data ?? {}) as Record<string, unknown>).due_date;
    return typeof due === "string" ? due.slice(0, 10) : null;
  };
  const overdueTaskCount = pendingTasks.filter((t) => {
    const due = taskDue(t);
    return !!due && due < todayStr;
  }).length;
  const openTasks = pendingTasks.slice(0, 25).map((t) => {
    const d = (t.data ?? {}) as Record<string, unknown>;
    return {
      id: t.id,
      description: d.description ?? null,
      due_date: d.due_date ?? null,
      priority: d.priority ?? null,
      type: d.type ?? null,
      createdAt: t.createdAt,
    };
  });

  const recentActivity = collapseDuplicateActivities(rawActivities)
    .slice(0, 15)
    .map((a) => {
      const flat = flattenEntity(a, ["contactId", "contactIds", "meetingId", "occurredAt"]);
      if (typeof flat.content === "string" && flat.content.length > ACTIVITY_CONTENT_LIMIT) {
        flat.content = flat.content.slice(0, ACTIVITY_CONTENT_LIMIT);
        flat.content_truncated = true;
      }
      return flat;
    });

  return {
    deal: flattenEntity(deal, ["companyId", "lastActivityAt", "createdAt"]),
    company: company ? flattenEntity(company, ["lastActivityAt"]) : null,
    contacts: contacts.map((c) => flattenEntity(c, ["companyId"])),
    days_since_last_activity: daysSinceLastActivity,
    last_stage_change: lastStageChange,
    open_tasks: openTasks,
    overdue_task_count: overdueTaskCount,
    recent_activity: recentActivity,
    upcoming_meetings: upcoming
      .filter((m) => m.dealId === dealId)
      .map((m) => flattenEntity(m, ["dealId", "startsAt", "endsAt", "createdAt"])),
  };
}

function flattenEntity(entity: Record<string, unknown>, extraKeys: string[] = []) {
  const data = entity.data as Record<string, unknown> | undefined;
  const result: Record<string, unknown> = { id: entity.id };
  for (const key of extraKeys) {
    if (entity[key] !== undefined) result[key] = entity[key];
  }
  if (data) Object.assign(result, data);
  return result;
}

export function registerContextTools(server: McpServer, userId: string) {
  const getInboundTokens = () =>
    storage.listInboundTokens(userId).catch((err: unknown) => {
      console.error("[MCP] inbound token lookup failed:", err);
      return [];
    });

  server.registerTool(
    "get_deal_context",
    {
      title: "Get Deal Context",
      annotations: { title: "Get Deal Context", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Get deal context from CloseDeals sales intelligence: open deals, overdue tasks, upcoming meetings, " +
        "cold contacts, and a summary. Optionally filter by stage, company, or product_key. " +
        "Pass deal_id for one deal's full context: stage and time in stage, contacts, open tasks, recent activity and upcoming meetings.",
      inputSchema: z.object({
        deal_id: z.string().optional().describe("Return the full context for this one deal and ignore the other filters."),
        stage: z.string().optional().describe("Filter deals by pipeline stage. Valid stages depend on the product's sales_process in the company hub."),
        company_id: z.string().optional().describe("Filter deals by company"),
        product_key: z.string().optional().describe("Filter deals by product/business slug (e.g. 'outboundos', 'hello-exit'). Omit for all products."),
        limit: z.number().int().min(1).max(100).optional().default(50).describe("Max deals to return"),
      }),
    },
    async (args) => {
      try {
        if (args.deal_id) {
          const single = await buildSingleDealContext(userId, args.deal_id);
          if (!single) {
            return {
              content: [{ type: "text" as const, text: `Deal ${args.deal_id} not found` }],
              isError: true,
            };
          }
          return { content: [{ type: "text" as const, text: JSON.stringify(single, null, 2) }] };
        }

        const [deals, overdueTasks, upcomingMeetings, profile] =
          await Promise.all([
            storage.listDeals(userId, {
              stage: args.stage,
              companyId: args.company_id,
              limit: args.limit,
            }),
            storage.getOverdueTasks(userId),
            storage.getUpcomingMeetings(userId, 7),
            storage.getUserProfile(userId),
          ]);

        const coldThreshold = profile?.coldThresholdDays ?? 14;
        const coldCutoff = new Date();
        coldCutoff.setDate(coldCutoff.getDate() - coldThreshold);

        const contacts = await storage.listContacts(userId, { limit: 100 });
        const coldContacts = contacts.filter((c) => {
          if (!c.lastActivityAt) return false;
          const lastDate =
            c.lastActivityAt instanceof Date
              ? c.lastActivityAt
              : new Date(c.lastActivityAt as string);
          return lastDate < coldCutoff;
        });

        let flatDeals = deals.map((d) => flattenEntity(d, ["companyId", "lastActivityAt", "createdAt"]));
        if (args.product_key) {
          flatDeals = flatDeals.filter((d) => (d as Record<string, unknown>).product_key === args.product_key);
        }

        const openDeals = flatDeals.filter(
          (d) => !isClosedStage(d.stage)
        );
        const totalValue = openDeals.reduce(
          (sum, d) => sum + (d.value ? Number(d.value) : 0),
          0
        );

        const summary = {
          total_deals: flatDeals.length,
          open_deals: openDeals.length,
          total_pipeline_value: totalValue,
          overdue_tasks: overdueTasks.length,
          upcoming_meetings_7d: upcomingMeetings.length,
          cold_contacts: coldContacts.length,
        };

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  summary,
                  deals: flatDeals,
                  overdue_tasks: overdueTasks.slice(0, 10).map((t) => flattenEntity(t, ["contactId", "dealId", "meetingId", "createdAt"])),
                  upcoming_meetings: upcomingMeetings.slice(0, 10).map((m) => flattenEntity(m, ["dealId", "startsAt", "endsAt", "createdAt"])),
                  cold_contacts: coldContacts.slice(0, 10).map((c) => flattenEntity(c, ["companyId", "lastActivityAt", "createdAt"])),
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_contact_profiles",
    {
      title: "Get Contact Profiles",
      annotations: { title: "Get Contact Profiles", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Get rich contact profiles with company info, recent activities, associated deals, " +
        "and enrichment data. Look up by IDs, emails, or company name.",
      inputSchema: z.object({
        contact_ids: z.array(z.string()).optional().describe("Array of contact IDs to fetch"),
        emails: z.array(z.string()).optional().describe("Array of email addresses to look up contacts by"),
        company_name: z.string().optional().describe("Find all contacts at this company"),
      }),
    },
    async (args) => {
      try {
        const contactsToReturn: Array<Record<string, unknown>> = [];

        if (args.contact_ids?.length) {
          for (const id of args.contact_ids) {
            const contact = await storage.getContact(id, userId);
            if (contact) contactsToReturn.push(contact);
          }
        }

        if (args.emails?.length) {
          for (const email of args.emails) {
            const contact = await storage.findContactByEmail(email, userId);
            if (
              contact &&
              !contactsToReturn.some((c) => (c as { id: string }).id === contact.id)
            ) {
              contactsToReturn.push(contact);
            }
          }
        }

        if (args.company_name) {
          const companiesFound = await storage.searchCompanies(userId, args.company_name, 5);
          for (const company of companiesFound) {
            const companyContacts = await storage.listContacts(userId, {
              companyId: company.id,
              limit: 20,
            });
            for (const c of companyContacts) {
              if (!contactsToReturn.some((existing) => (existing as { id: string }).id === c.id)) {
                contactsToReturn.push(c);
              }
            }
          }
        }

        if (contactsToReturn.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(
                  { count: 0, profiles: [], message: "No contacts found matching the criteria" },
                  null,
                  2
                ),
              },
            ],
          };
        }

        const profiles = await Promise.all(
          contactsToReturn.map(async (contact) => {
            const c = contact as { id: string; companyId?: string | null; data?: Record<string, unknown> };
            const [company, activities, contactIntel, companyIntel] = await Promise.all([
              c.companyId ? storage.getCompany(c.companyId, userId) : Promise.resolve(null),
              storage.getActivityTimeline(userId, { contactId: c.id, limit: 10 }),
              storage.listIntelligence(userId, { entityType: "contact", entityId: c.id, limit: 5 }),
              c.companyId
                ? storage.listIntelligence(userId, { entityType: "company", entityId: c.companyId, limit: 5 })
                : Promise.resolve([]),
            ]);

            const allDeals = await storage.listDeals(userId, { limit: 50 });
            const contactDeals: Array<Record<string, unknown>> = [];
            for (const deal of allDeals) {
              const dc = await storage.getDealContacts(deal.id, userId);
              if (dc.some((d) => d.id === c.id)) {
                contactDeals.push(flattenEntity(deal, ["companyId", "lastActivityAt", "createdAt"]));
              }
              if (contactDeals.length >= 5) break;
            }

            return {
              contact: flattenEntity(contact, ["companyId", "lastActivityAt", "createdAt"]),
              company: company ? flattenEntity(company, ["lastActivityAt", "createdAt"]) : null,
              recent_activities: activities,
              deals: contactDeals,
              intelligence: { contact: contactIntel.map(stripRawData), company: companyIntel.map(stripRawData) },
            };
          })
        );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ count: profiles.length, profiles }, null, 2),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_company_hub",
    {
      title: "Get Company Hub",
      annotations: { title: "Get Company Hub", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Get the full Company Hub: your company overview, products/services, ideal customer profile (ICP), " +
        "sales process, tone preferences, voice profile, and profile completeness score. The returned " +
        "user_identity contains only the authenticated account email and verified non-freemail internal domains when available; never infer identity from company_overview. " +
        "connector_expectations contains the saved calendar, email, transcript, and document provider/account/resource inventories plus inventory verification statuses needed by native automation. " +
        "A lane whose inventory status is unverified has never been declared: declare it with set_connector_inventory(lane, sources), which is the tool that populates connector_expectations. " +
        "When the profile is mostly empty, get_setup_guide returns the next onboarding step. " +
        "MULTI-PRODUCT: If company_overview.businesses exists, ICP and sales_process are keyed by product_key " +
        "(e.g. icp['outboundos'] has that product's buyer profile). Use the product_key to look up the right context. " +
        "CONNECTORS: Calendar/email source ledgers include opaque resources_queried, resource_enumeration_complete, pagination_complete, full_reads_complete, items_found, and items_supplied. " +
        "Microsoft 365 reads use outlook_email_search, outlook_calendar_search, find_meeting_availability, sharepoint_search, sharepoint_folder_search, chat_message_search, and read_resource exactly as exposed. " +
        "Gmail can draft, send, reply, or forward only through the exact loaded action. " +
        "Microsoft 365 mail writes use only the matching loaded outlook_create_draft, outlook_create_reply_draft, outlook_create_reply_all_draft, outlook_update_draft, outlook_send_draft, outlook_send_mail, or outlook_forward_mail; calendar writes use only outlook_create_event, outlook_update_event, outlook_delete_event, or outlook_respond_to_event.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const profile = await storage.getUserProfile(userId);
        if (!profile) {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(
                  { error: "No profile found. Complete onboarding first.", completeness_pct: 0 },
                  null,
                  2
                ),
              },
            ],
          };
        }

        const companyOverview = profile.companyOverview as Record<string, unknown> | null;
        const connectorExpectations = getConnectorExpectations(profile.scheduledTaskPreferences);

        const completenessFields = [
          { key: "companyOverview", check: () => companyOverview && Object.keys(companyOverview).length > 0, weight: 25 },
          { key: "productsServices", check: () => profile.productsServices && Array.isArray(profile.productsServices) && (profile.productsServices as unknown[]).length > 0, weight: 15 },
          { key: "icp", check: () => profile.icp && typeof profile.icp === "object" && Object.keys(profile.icp as object).length > 0, weight: 15 },
          { key: "salesProcess", check: () => profile.salesProcess && typeof profile.salesProcess === "object" && Object.keys(profile.salesProcess as object).length > 0, weight: 10 },
          { key: "tonePreferences", check: () => profile.tonePreferences && typeof profile.tonePreferences === "object" && Object.keys(profile.tonePreferences as object).length > 0, weight: 10 },
          { key: "voiceProfile", check: () => profile.voiceProfile && typeof profile.voiceProfile === "object" && Object.keys(profile.voiceProfile as object).length > 0, weight: 15 },
          { key: "scheduledTaskPreferences", check: () => profile.scheduledTaskPreferences && typeof profile.scheduledTaskPreferences === "object" && Object.keys(profile.scheduledTaskPreferences as object).length > 0, weight: 10 },
        ] as const;

        let completenessScore = 0;
        const incompleteSections: string[] = [];

        for (const { key, check, weight } of completenessFields) {
          if (check()) completenessScore += weight;
          else incompleteSections.push(key);
        }

        const [documents, authenticatedUser] = await Promise.all([
          storage.listDocuments(userId),
          storage.getUser(userId),
        ]);
        const userIdentity = buildAuthenticatedUserIdentity(authenticatedUser?.email);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  company_overview: companyOverview,
                  products_services: profile.productsServices,
                  icp: profile.icp,
                  sales_process: profile.salesProcess,
                  tone_preferences: profile.tonePreferences,
                  voice_profile: profile.voiceProfile,
                  thresholds: {
                    cold_threshold_days: profile.coldThresholdDays,
                    stale_deal_threshold_days: profile.staleDealThresholdDays,
                  },
                  brief_settings: {
                    brief_time: profile.briefTime,
                    timezone: profile.timezone,
                    email_enabled: profile.briefEmailEnabled,
                  },
                  connector_expectations: connectorExpectations,
                  ...(userIdentity ? { user_identity: userIdentity } : {}),
                  completeness_pct: completenessScore,
                  incomplete_sections: incompleteSections,
                  documents_count: documents.length,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_setup_guide",
    {
      title: "Get Setup Guide",
      annotations: { title: "Get Setup Guide", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Returns the next setup step for the user's CloseDeals account, based on how complete their profile is. Use it when the user asks to set up CloseDeals or their profile is empty.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const profile = await storage.getUserProfile(userId);
        const inboundTokens = await getInboundTokens();
        const guide = buildSetupGuide(profile, inboundTokens);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(guide, null, 2) }],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: JSON.stringify({ error: "Failed to get setup guide", message: err instanceof Error ? err.message : "Unknown error" }) }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_setup_status",
    {
      title: "Get Setup Status",
      annotations: { title: "Get Setup Status", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Returns where the user is in CloseDeals setup: the next step, the setup skill file that covers it, progress, and the profile saved so far. It does not return the step instructions. Use it with the CloseDeals setup skill; without the skill, call get_setup_guide instead.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const profile = await storage.getUserProfile(userId);
        const inboundTokens = await getInboundTokens();
        const guide = buildSetupGuide(profile, inboundTokens);
        const { conditions } = resolveSetupState(profile, inboundTokens);
        const status = {
          product_name: guide.product_name,
          product_type: guide.product_type,
          is_new_user: guide.is_new_user,
          completed_steps: guide.completed_steps,
          total_steps: guide.total_steps,
          progress: guide.progress,
          next_step: guide.next_step,
          step_file: setupStepFile(guide.next_step),
          conditions,
          current_context: guide.current_context,
        };
        return { content: [{ type: "text" as const, text: JSON.stringify(status, null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: JSON.stringify({ error: "Failed to get setup status", message: err instanceof Error ? err.message : "Unknown error" }) }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "search",
    {
      title: "Search Sales Memory",
      annotations: { title: "Search Sales Memory", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Unified hybrid search (vector + full-text) across CloseDeals data: contacts, companies, " +
        "deals, activities, document_chunks, and intelligence. Returns ranked results from all " +
        "specified entity types.",
      inputSchema: z.object({
        query: z.string().describe("Natural language search query"),
        entity_types: z
          .array(
            z.enum([
              "contacts",
              "companies",
              "deals",
              "activities",
              "document_chunks",
              "intelligence",
            ])
          )
          .optional()
          .describe("Entity types to search (default: contacts, companies, deals, intelligence)"),
        limit: z.number().int().min(1).max(50).optional().default(10).describe("Max results per entity type"),
      }),
    },
    async (args) => {
      try {
        const tables: SearchableTable[] =
          (args.entity_types as SearchableTable[]) ?? [
            "contacts",
            "companies",
            "deals",
            "intelligence",
          ];

        const results = await searchWithContext(userId, args.query, tables);

        const formatted = results.map((r) => ({
          entity_type: r.table,
          count: r.results.length,
          results: r.results.slice(0, args.limit),
        }));

        const totalCount = formatted.reduce((sum, r) => sum + r.count, 0);
        // Any table falling back means the whole answer is reduced-recall.
        const degraded = results.some((r) => r.degraded);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  query: args.query,
                  total_results: totalCount,
                  by_type: formatted,
                  ...degradedNote(degraded),
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );
}
