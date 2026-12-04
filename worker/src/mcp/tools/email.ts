/**
 * MCP Tools: Email
 * The MCP server provides CONTEXT for email drafting - the Cowork plugin
 * handles connector drafting or sending only when that write capability and
 * permission are available.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { searchWithContext } from "../../services/hybridSearch";
import { normalizeConnectorProvider } from "../../services/connectorIdentity";

export function registerEmailTools(server: McpServer, userId: string) {
  server.registerTool(
    "get_email_context",
    {
      title: "Get Email Context",
      annotations: { title: "Get Email Context", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Get full context for drafting an email to a contact: voice profile, contact info, " +
        "company details, deal context, recent activities, and relevant document chunks via hybrid search. " +
        "Provide this context to the LLM when composing emails.",
      inputSchema: z.object({
        contact_id: z.string().describe("Contact ID to get email context for"),
        intent: z.string().optional().describe("Email intent to improve document retrieval relevance"),
      }),
    },
    async (args) => {
      try {
        const contact = await storage.getContact(args.contact_id, userId);
        if (!contact) {
          return {
            content: [{ type: "text" as const, text: `Contact ${args.contact_id} not found` }],
            isError: true,
          };
        }

        const contactData = contact.data as Record<string, unknown>;

        const profile = await storage.getUserProfile(userId);
        const companyOverview = profile?.companyOverview as Record<string, unknown> | null;

        let company = null;
        if (contact.companyId) {
          const companyEntity = await storage.getCompany(contact.companyId, userId);
          if (companyEntity) {
            company = { id: companyEntity.id, ...companyEntity.data as Record<string, unknown> };
          }
        }

        const allDeals = await storage.listDeals(userId, { limit: 100 });
        const contactDeals: Array<Record<string, unknown>> = [];
        for (const deal of allDeals) {
          const dealContacts = await storage.getDealContacts(deal.id, userId);
          if (dealContacts.some((dc) => dc.id === args.contact_id)) {
            const dData = deal.data as Record<string, unknown>;
            contactDeals.push({ id: deal.id, companyId: deal.companyId, ...dData });
          }
          if (contactDeals.length >= 5) break;
        }

        const recentActivities = await storage.getActivityTimeline(userId, {
          contactId: args.contact_id,
          limit: 15,
        });

        let relevantDocuments: Array<Record<string, unknown>> = [];
        try {
          const searchQuery = [
            contactData.name,
            (company as Record<string, unknown> | null)?.name,
            args.intent,
          ].filter(Boolean).join(" ").trim();

          if (searchQuery) {
            const searchResults = await searchWithContext(userId, searchQuery as string, ["document_chunks"]);
            const docResults = searchResults.find((r) => r.table === "document_chunks");
            if (docResults && docResults.results.length > 0) {
              relevantDocuments = docResults.results.slice(0, 5).map((chunk) => ({
                content: (chunk as Record<string, unknown>).content,
                documentId: (chunk as Record<string, unknown>).documentId ?? (chunk as Record<string, unknown>).document_id,
                score: (chunk as Record<string, unknown>)._rrfScore,
              }));
            }
          }
        } catch {
          // Non-fatal
        }

        const result = {
          contact: {
            id: contact.id,
            ...contactData,
            lastActivityAt: contact.lastActivityAt,
          },
          company,
          deals: contactDeals,
          recent_activities: recentActivities,
          voice_profile: profile?.voiceProfile ?? null,
          tone_preferences: profile?.tonePreferences ?? null,
          sender_company: companyOverview?.name ?? null,
          relevant_documents: relevantDocuments,
        };

        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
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
    "save_relationship_state",
    {
      title: "Save Relationship State",
      annotations: { title: "Save Relationship State", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Persist the latest relationship state after Claude has performed targeted connector searches " +
        "across every configured mail provider and read the most relevant full messages or conversations. " +
        "This tool does not access external mail itself. Do not call it from search snippets alone when a full-resource read tool is available. " +
        "Use it to save the distilled current status, evidence, open loops, promised follow-ups, and next action " +
        "onto the related contact, company, and/or deal.",
      inputSchema: z.object({
        contact_id: z.string().optional().describe("Contact ID to update, when the refresh is about a person"),
        company_id: z.string().optional().describe("Company ID to update, when the refresh is about a company"),
        deal_id: z.string().optional().describe("Deal ID to update, when the refresh is about a deal"),
        relationship_state: z.record(z.string(), z.unknown()).describe(
          "Distilled relationship state. Recommended fields: current_status, confidence, latest_message_dates, " +
          "latest_thread_ids, open_loops, promised_followups, next_action, evidence, and notes. Store summaries and evidence, not full private email bodies."
        ),
        source: z.string().optional().default("connector_relationship_refresh").describe(
          "Where this relationship state came from. Default: connector_relationship_refresh."
        ),
        source_providers: z.array(z.object({
          provider: z.string(),
          account_id: z.string().optional(),
          query_status: z.enum(["complete", "partial", "unavailable", "failed"]),
          query_range_start: z.string().optional(),
          query_range_end: z.string().optional(),
          messages_read: z.number().int().nonnegative().optional(),
        })).optional().describe("Per-provider query ledger. Complete means the full requested scope was searched and relevant resources were read."),
        evidence_sources: z.array(z.object({
          provider: z.string(),
          account_id: z.string().optional(),
          message_id: z.string().optional(),
          conversation_id: z.string().optional(),
          source_url: z.string().url().optional(),
        })).optional().describe("Provider-qualified opaque evidence IDs and connector-supplied URLs"),
        refreshed_at: z.string().optional().describe("ISO timestamp for when the connector refresh was performed"),
      }),
    },
    async (args) => {
      try {
        if (!args.contact_id && !args.company_id && !args.deal_id) {
          return {
            content: [
              {
                type: "text" as const,
                text: "Error: provide at least one of contact_id, company_id, or deal_id",
              },
            ],
            isError: true,
          };
        }

        const refreshedAt = args.refreshed_at ?? new Date().toISOString();
        const source = args.source ?? "connector_relationship_refresh";
        const sourceProviders = (args.source_providers ?? []).map((entry) => ({
          ...entry,
          provider: normalizeConnectorProvider(entry.provider),
        }));
        const evidenceSources = (args.evidence_sources ?? []).map((entry) => ({
          ...entry,
          provider: normalizeConnectorProvider(entry.provider),
        }));
        const relationshipState = {
          ...(args.relationship_state as Record<string, unknown>),
          source,
          source_providers: sourceProviders,
          evidence_sources: evidenceSources,
          last_refreshed_at: refreshedAt,
        };
        const patch = {
          relationship_state: relationshipState,
          relationship_state_source: source,
          relationship_state_refreshed_at: refreshedAt,
        };
        const savedTo: Array<{ entity_type: string; id: string }> = [];

        if (args.contact_id) {
          await storage.updateContact(args.contact_id, userId, { data: patch });
          savedTo.push({ entity_type: "contact", id: args.contact_id });
        }

        if (args.company_id) {
          await storage.updateCompany(args.company_id, userId, { data: patch });
          savedTo.push({ entity_type: "company", id: args.company_id });
        }

        if (args.deal_id) {
          await storage.updateDeal(args.deal_id, userId, { data: patch });
          savedTo.push({ entity_type: "deal", id: args.deal_id });
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  saved: true,
                  saved_to: savedTo,
                  relationship_state: relationshipState,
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
