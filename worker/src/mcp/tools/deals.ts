/**
 * MCP Tools: Deals
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { collapseDuplicateActivities } from "../../storage/activities";
import { isClosedStage, stageWarning } from "../../services/dealStage";

function flattenDeal(deal: Record<string, unknown>) {
  const data = deal.data as Record<string, unknown> | undefined;
  return {
    id: deal.id,
    companyId: deal.companyId,
    ...data,
    lastActivityAt: deal.lastActivityAt,
    createdAt: deal.createdAt,
  };
}

interface StageChange {
  from: string | null;
  to: string;
  reason: string | null;
}

/**
 * Normalise a deal patch before it is merged into the stored data:
 *  - notes_append becomes a dated entry appended to notes (the key itself is never stored);
 *  - stage_change_reason is consumed (it is recorded on the stage_change activity);
 *  - a string stage that differs from the existing stage is reported as a stage change.
 */
export function prepareDealPatch(
  rawPatch: Record<string, unknown>,
  existing: Record<string, unknown> | null,
  now: Date = new Date(),
): { patch: Record<string, unknown>; stageChange: StageChange | null } {
  const patch: Record<string, unknown> = { ...rawPatch };

  const append = patch.notes_append;
  delete patch.notes_append;
  if (typeof append === "string" && append.trim()) {
    const entry = `[${now.toISOString().slice(0, 10)}] ${append.trim()}`;
    const sent = typeof patch.notes === "string" && patch.notes.trim() ? patch.notes : null;
    const stored = typeof existing?.notes === "string" && existing.notes.trim() ? existing.notes : null;
    const base = sent ?? stored;
    patch.notes = base ? `${base}\n\n${entry}` : entry;
  }

  const reason = typeof patch.stage_change_reason === "string" ? patch.stage_change_reason : null;
  delete patch.stage_change_reason;

  let stageChange: StageChange | null = null;
  if (existing && typeof patch.stage === "string" && patch.stage !== existing.stage) {
    stageChange = {
      from: typeof existing.stage === "string" ? existing.stage : null,
      to: patch.stage,
      reason,
    };
  }
  return { patch, stageChange };
}

/** Advisory stage check against the user's sales_process. Never throws, never blocks. */
async function stageWarningFor(
  userId: string,
  stage: unknown,
  productKey: unknown,
): Promise<string | null> {
  if (typeof stage !== "string") return null;
  try {
    const profile = await storage.getUserProfile(userId);
    return stageWarning(
      profile?.salesProcess,
      typeof productKey === "string" ? productKey : null,
      stage,
    );
  } catch (err) {
    console.error("[Deals] stage warning lookup failed:", err);
    return null;
  }
}

async function logStageChange(userId: string, dealId: string, change: StageChange): Promise<void> {
  try {
    await storage.createActivity({
      userId,
      dealId,
      contactId: null,
      data: {
        type: "stage_change",
        direction: "internal",
        subject: `Deal stage: ${change.from} -> ${change.to}`,
        content: change.reason,
        old_stage: change.from,
        new_stage: change.to,
        reason: change.reason,
      },
      occurredAt: new Date(),
    });
  } catch (err) {
    console.error(`[Deals] Failed to log stage change for deal ${dealId}:`, err);
  }
}

export function registerDealTools(server: McpServer, userId: string) {
  server.registerTool(
    "close_deal",
    {
      title: "Close Deal",
      annotations: { title: "Close Deal", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description: "Close a deal as won or lost",
      inputSchema: z.object({
        id: z.string(),
        won: z.boolean().describe("true = closed_won, false = closed_lost"),
        reason: z.string().optional().describe("Reason for closing"),
      }),
    },
    async (args) => {
      try {
        const deal = await storage.closeDeal(args.id, userId, args.won, args.reason);
        return { content: [{ type: "text" as const, text: JSON.stringify(flattenDeal(deal), null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "upsert_deal",
    {
      title: "Create or Update Deal",
      annotations: { title: "Create or Update Deal", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Find an existing deal by name (and optionally company) or create a new one. " +
        "If deal_id is provided, updates that deal directly. " +
        "If a matching open deal exists by name, updates it. Otherwise creates a new deal. " +
        "A stage change is recorded on the deal's timeline automatically, so no separate log is needed.",
      inputSchema: z.object({
        deal_id: z.string().optional().describe(
          "Explicit deal ID for updates. If provided, updates this deal directly instead of searching by name."
        ),
        data: z.record(z.string(), z.unknown()).describe(
          "Deal data as key-value pairs. Common fields: name (required for new deals), " +
          "product_key (required - slug identifying which business this deal belongs to, e.g. 'outboundos', 'hello-exit'), " +
          "value, recurring (boolean), stage (must match a valid stage from the product's sales_process in the company hub), " +
          "probability (0-100), expected_close_date, notes, next_step, next_step_date (YYYY-MM-DD), " +
          "notes_append (text to add to the deal's notes as a dated entry; use it instead of resending or replacing notes), " +
          "stage_change_reason (why the stage changed, recorded on the timeline). Any additional fields are accepted."
        ),
        company_id: z.string().optional().describe("Link to a company"),
        contact_ids: z.array(z.string()).optional().describe("Contact IDs to associate with this deal"),
      }),
    },
    async (args) => {
      try {
        const dealData = args.data as Record<string, unknown>;

        if (args.deal_id) {
          const existingDeal = await storage.getDeal(args.deal_id, userId);
          if (!existingDeal) {
            return {
              content: [{ type: "text" as const, text: `Error: Deal ${args.deal_id} not found` }],
              isError: true,
            };
          }

          const existingData = (existingDeal.data ?? {}) as Record<string, unknown>;
          const { patch, stageChange } = prepareDealPatch(dealData, existingData);
          const updated = await storage.updateDeal(args.deal_id, userId, {
            data: patch,
            ...(args.company_id !== undefined ? { companyId: args.company_id } : {}),
          });
          if (stageChange) await logStageChange(userId, args.deal_id, stageChange);
          const warning = await stageWarningFor(userId, patch.stage, patch.product_key ?? existingData.product_key);

          if (args.contact_ids?.length) {
            await Promise.all(
              args.contact_ids.map((contactId) =>
                storage.addContactToDeal({ dealId: args.deal_id!, contactId }, userId).catch((err) =>
                  console.warn(`[Deals] Failed to add contact ${contactId} to deal ${args.deal_id}:`, err)
                )
              )
            );
          }

          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(
                  {
                    action: "updated",
                    deal: flattenDeal(updated),
                    ...(stageChange ? { stage_change: { from: stageChange.from, to: stageChange.to } } : {}),
                    ...(warning ? { stage_warning: warning } : {}),
                  },
                  null,
                  2,
                ),
              },
            ],
          };
        }

        const dealName = dealData.name as string | undefined;

        if (!dealName) {
          return {
            content: [{ type: "text" as const, text: "Error: data.name is required to upsert a deal (or provide deal_id for direct updates)" }],
            isError: true,
          };
        }

        const existingDeals = await storage.searchDeals(userId, dealName, 5);
        const matchingDeal = existingDeals.find((d) => {
          const dData = d.data as Record<string, unknown>;
          const nameMatch = (dData.name as string)?.toLowerCase() === dealName.toLowerCase();
          const notClosed = !isClosedStage(dData.stage);
          const companyMatch = !args.company_id || d.companyId === args.company_id;
          return nameMatch && notClosed && companyMatch;
        });

        if (matchingDeal) {
          const existingData = (matchingDeal.data ?? {}) as Record<string, unknown>;
          const { patch, stageChange } = prepareDealPatch(dealData, existingData);
          const updated = await storage.updateDeal(matchingDeal.id, userId, {
            data: patch,
            ...(args.company_id !== undefined ? { companyId: args.company_id } : {}),
          });
          if (stageChange) await logStageChange(userId, matchingDeal.id, stageChange);
          const warning = await stageWarningFor(userId, patch.stage, patch.product_key ?? existingData.product_key);

          if (args.contact_ids?.length) {
            await Promise.all(
              args.contact_ids.map((contactId) =>
                storage.addContactToDeal({ dealId: matchingDeal.id, contactId }, userId).catch((err) =>
                  console.warn(`[Deals] Failed to add contact ${contactId} to deal ${matchingDeal.id}:`, err)
                )
              )
            );
          }

          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(
                  {
                    action: "updated",
                    deal: flattenDeal(updated),
                    ...(stageChange ? { stage_change: { from: stageChange.from, to: stageChange.to } } : {}),
                    ...(warning ? { stage_warning: warning } : {}),
                  },
                  null,
                  2,
                ),
              },
            ],
          };
        }

        const { patch: createData } = prepareDealPatch(dealData, null);
        const deal = await storage.createDeal({
          userId,
          companyId: args.company_id ?? null,
          data: createData,
        });
        const createWarning = await stageWarningFor(userId, createData.stage, createData.product_key);

        if (args.contact_ids?.length) {
          await Promise.all(
            args.contact_ids.map((contactId) =>
              storage.addContactToDeal({ dealId: deal.id, contactId }, userId)
            )
          );
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  action: "created",
                  deal: flattenDeal(deal),
                  ...(createWarning ? { stage_warning: createWarning } : {}),
                },
                null,
                2,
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
    "update_deal_stage",
    {
      title: "Update Deal Stage",
      annotations: { title: "Update Deal Stage", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Update a deal's pipeline stage with an optional reason. Logs a stage_change " +
        "activity for audit trail.",
      inputSchema: z.object({
        deal_id: z.string().describe("Deal ID"),
        stage: z
          .string()
          .describe(
            "New stage for the deal. Use the exact stage name from this deal's product sales_process in the " +
            "company hub (get_company_hub). Closing a deal uses closed_won or closed_lost."
          ),
        reason: z.string().optional().describe("Reason for the stage change"),
      }),
    },
    async (args) => {
      try {
        const deal = await storage.getDeal(args.deal_id, userId);
        if (!deal) {
          return {
            content: [{ type: "text" as const, text: `Deal ${args.deal_id} not found` }],
            isError: true,
          };
        }

        const dealData = deal.data as Record<string, unknown>;
        const oldStage = dealData.stage as string;
        if (oldStage === args.stage) {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({ message: `Deal is already at stage '${args.stage}'`, deal: flattenDeal(deal) }, null, 2),
              },
            ],
          };
        }

        const updated = await storage.updateDeal(args.deal_id, userId, {
          data: { stage: args.stage },
        });

        await storage.createActivity({
          userId,
          dealId: args.deal_id,
          contactId: null,
          data: {
            type: "stage_change",
            direction: "internal",
            subject: `Deal stage: ${oldStage} -> ${args.stage}`,
            content: args.reason ?? null,
            old_stage: oldStage,
            new_stage: args.stage,
            reason: args.reason ?? null,
          },
          occurredAt: new Date(),
        });

        const warning = await stageWarningFor(userId, args.stage, dealData.product_key);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  deal: flattenDeal(updated),
                  stage_change: { from: oldStage, to: args.stage, reason: args.reason ?? null },
                  ...(warning ? { stage_warning: warning } : {}),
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
    "get_deal",
    {
      title: "Get Deal",
      annotations: { title: "Get Deal", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Get full deal details including contacts and activities",
      inputSchema: z.object({
        id: z.string(),
      }),
    },
    async (args) => {
      try {
        const deal = await storage.getDeal(args.id, userId);
        if (!deal) {
          return { content: [{ type: "text" as const, text: `Deal ${args.id} not found` }], isError: true };
        }
        const contacts = await storage.getDealContacts(args.id, userId);
        // Fetch extra rows: call processing logs one identical activity per attendee,
        // so collapse them and still return ten distinct entries.
        const rawActivities = await storage.getActivityTimeline(userId, { dealId: args.id, limit: 25 });
        const activities = collapseDuplicateActivities(rawActivities).slice(0, 10);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                deal: flattenDeal(deal),
                contacts: contacts.map((c) => ({ id: c.id, companyId: c.companyId, ...c.data as Record<string, unknown> })),
                activities,
              }, null, 2),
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
    "get_pipeline_summary",
    {
      title: "Get Pipeline Summary",
      annotations: { title: "Get Pipeline Summary", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Get a summary of the deal pipeline grouped by stage. " +
        "Optionally filter by product_key to see one business's pipeline.",
      inputSchema: z.object({
        product_key: z
          .string()
          .optional()
          .describe("Filter by product/business slug (e.g. 'outboundos', 'hello-exit'). Omit for all products."),
      }),
    },
    async (args) => {
      try {
        const summary = await storage.getPipelineSummary(userId, args.product_key);
        return { content: [{ type: "text" as const, text: JSON.stringify(summary, null, 2) }] };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );
}
