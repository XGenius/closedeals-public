/**
 * MCP Tools: Intelligence
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { degradedNote, hybridSearch } from "../../services/hybridSearch";

/** Project only the structured fields from an intelligence record. */
export function stripRawData(record: Record<string, unknown>) {
  return {
    id: record.id,
    entityType: record.entityType,
    entityId: record.entityId,
    intelType: record.intelType,
    sourceUrl: record.sourceUrl,
    sourceName: record.sourceName,
    title: record.title,
    summary: record.summary,
    relevanceScore: record.relevanceScore,
    gatheredAt: record.gatheredAt,
    createdAt: record.createdAt,
  };
}

export function registerIntelligenceTools(server: McpServer, userId: string) {
  server.registerTool(
    "search_intelligence",
    {
      title: "Search Intelligence",
      annotations: { title: "Search Intelligence", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Search intelligence records using hybrid search (vector + full-text). " +
        "Returns enrichment signals like company news, job changes, funding events, etc.",
      inputSchema: z.object({
        query: z.string().describe("Search query (natural language)"),
        entity_type: z.enum(["contact", "company"]).optional().describe("Filter by entity type"),
        entity_id: z.string().optional().describe("Filter by specific entity ID"),
        intel_type: z
          .enum([
            "company_news",
            "job_change",
            "funding",
            "product_launch",
            "leadership_change",
            "website_update",
            "linkedin_update",
            "tech_stack",
            "job_openings",
          ])
          .optional()
          .describe("Filter by intelligence type"),
        limit: z.number().int().min(1).max(50).optional().default(20),
      }),
    },
    async (args) => {
      try {
        const hasFilters = args.entity_type || args.entity_id || args.intel_type;

        if (hasFilters) {
          const results = await storage.searchIntelligence(userId, args.query, args.limit, {
            entityType: args.entity_type,
            entityId: args.entity_id,
            intelType: args.intel_type,
          });
          const cleaned = results.map(stripRawData);
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({ count: cleaned.length, results: cleaned }, null, 2),
              },
            ],
          };
        }

        const { hits: searchResults, degraded } = await hybridSearch(
          userId,
          "intelligence",
          args.query,
          { matchCount: args.limit },
        );

        if (searchResults.length === 0) {
          // Surface `degraded` on the empty case especially: without it a caller
          // cannot tell "nothing matches" from "vector recall is offline".
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({ count: 0, results: [], ...degradedNote(degraded) }, null, 2),
              },
            ],
          };
        }

        const ids = searchResults.map((sr) => sr.id);
        const records = await storage.listIntelligence(userId, { limit: ids.length });
        const recordMap = new Map(records.map((r) => [r.id, r]));
        const hydrated = searchResults
          .map((sr) => {
            const record = recordMap.get(sr.id);
            return record ? { ...stripRawData(record), _rrfScore: sr.rrfScore } : null;
          })
          .filter(Boolean);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ count: hydrated.length, results: hydrated, ...degradedNote(degraded) }, null, 2),
            },
          ],
        };
      } catch (err) {
        return {
          content: [
            { type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` },
          ],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "get_contact_intelligence",
    {
      title: "Get Contact Intelligence",
      annotations: { title: "Get Contact Intelligence", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Retrieve all existing intelligence records for a specific contact. " +
        "Returns previously gathered signals (job changes, news, etc.). " +
        "Enrichment is performed by you (the agent) using your own research tools; " +
        "save the resulting signals with store_intelligence.",
      inputSchema: z.object({
        contact_id: z.string().describe("Contact ID to retrieve intelligence for"),
        intel_type: z
          .enum([
            "company_news",
            "job_change",
            "funding",
            "product_launch",
            "leadership_change",
            "website_update",
            "linkedin_update",
            "tech_stack",
            "job_openings",
          ])
          .optional()
          .describe("Filter by intelligence type"),
        limit: z.number().int().min(1).max(100).optional().default(20),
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

        const cData = contact.data as Record<string, unknown>;

        const [contactIntel, companyIntel] = await Promise.all([
          storage.listIntelligence(userId, {
            entityType: "contact",
            entityId: args.contact_id,
            intelType: args.intel_type,
            limit: args.limit,
          }),
          contact.companyId
            ? storage.listIntelligence(userId, {
                entityType: "company",
                entityId: contact.companyId,
                intelType: args.intel_type,
                limit: args.limit,
              })
            : Promise.resolve([]),
        ]);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  contact: { id: contact.id, name: cData.name, email: cData.email, companyId: contact.companyId ?? null },
                  contactIntelligence: contactIntel.map(stripRawData),
                  companyIntelligence: companyIntel.map(stripRawData),
                  totalCount: contactIntel.length + companyIntel.length,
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
    "enrich_company",
    {
      title: "Get Company Intelligence",
      annotations: { title: "Get Company Intelligence", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Get all intelligence records for a specific company. " +
        "Returns enrichment signals gathered about this company (funding, news, tech stack, etc.).",
      inputSchema: z.object({
        company_id: z.string().describe("Company ID to retrieve intelligence for"),
        intel_type: z
          .enum([
            "company_news",
            "job_change",
            "funding",
            "product_launch",
            "leadership_change",
            "website_update",
            "linkedin_update",
            "tech_stack",
            "job_openings",
          ])
          .optional()
          .describe("Filter by intelligence type"),
        limit: z.number().int().min(1).max(100).optional().default(20),
      }),
    },
    async (args) => {
      try {
        const company = await storage.getCompany(args.company_id, userId);
        if (!company) {
          return {
            content: [{ type: "text" as const, text: `Company ${args.company_id} not found` }],
            isError: true,
          };
        }

        const coData = company.data as Record<string, unknown>;

        const results = await storage.listIntelligence(userId, {
          entityType: "company",
          entityId: args.company_id,
          intelType: args.intel_type,
          limit: args.limit,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  company: { id: company.id, name: coData.name, domain: coData.domain },
                  intelligenceCount: results.length,
                  intelligence: results.map(stripRawData),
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
    "store_intelligence",
    {
      title: "Store Intelligence",
      annotations: { title: "Store Intelligence", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Store intelligence signals you (the agent) extracted from your own research. " +
        "Creates intelligence records and notifications for high-relevance items (score >= 0.8).",
      inputSchema: z.object({
        entity_type: z.enum(["contact", "company"]).describe("Type of entity this intelligence is about"),
        entity_id: z.string().describe("ID of the contact or company"),
        signals: z
          .array(
            z.object({
              type: z
                .enum([
                  "company_news",
                  "job_change",
                  "funding",
                  "product_launch",
                  "leadership_change",
                  "website_update",
                  "linkedin_update",
                  "tech_stack",
                  "job_openings",
                ])
                .describe("Signal category"),
              title: z.string().describe("Short signal title"),
              summary: z.string().describe("2-3 sentence summary"),
              relevance_score: z.number().min(0).max(1).describe("Relevance score 0.0-1.0"),
              source_url: z.string().optional().describe("URL where this intelligence was found"),
              source_name: z.string().optional().describe("Name of the source (e.g. domain name)"),
              metadata: z.record(z.string(), z.unknown()).optional().describe("Additional metadata"),
            })
          )
          .describe("Array of intelligence signals to store"),
      }),
    },
    async (args) => {
      try {
        let created = 0;
        let updated = 0;
        let notifications = 0;

        const entityRecord = args.entity_type === "company"
          ? (await storage.getCompany(args.entity_id, userId))?.data
          : (await storage.getContact(args.entity_id, userId))?.data;
        const entityName = (entityRecord as Record<string, unknown>)?.name ?? args.entity_id;

        for (const signal of args.signals) {
          const { record, wasUpdated } = await storage.createIntelligence({
            userId,
            entityType: args.entity_type,
            entityId: args.entity_id,
            intelType: signal.type,
            sourceUrl: signal.source_url ?? null,
            sourceName: signal.source_name ?? null,
            title: signal.title,
            summary: signal.summary,
            relevanceScore: signal.relevance_score,
            rawData: signal.metadata ?? {},
          });

          if (wasUpdated) updated++;
          else created++;

          if (!wasUpdated && signal.relevance_score >= 0.8) {
            await storage.createNotification({
              userId,
              type: "expansion_alert",
              title: `Intel: ${entityName} - ${signal.title}`,
              summary: signal.summary,
              data: {
                entity_type: args.entity_type,
                entity_id: args.entity_id,
                intel_type: signal.type,
                relevance_score: signal.relevance_score,
              },
            });
            notifications++;
          }
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  stored: true,
                  intelligence_created: created,
                  intelligence_updated: updated,
                  notifications_created: notifications,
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
