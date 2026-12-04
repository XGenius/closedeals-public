/**
 * MCP Tools: Settings & Configuration
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { getConnectorExpectations } from "../../services/connectorExpectations";
import {
  normalizeConnectorProviderForLane,
  type ConnectorCapabilityLane,
} from "../../services/connectorIdentity";
import type { ConnectorExpectedSource } from "../../services/connectorQueryVerification";

type ConnectorInventoryLane = "calendar" | "email" | "transcripts" | "documents";

function jsonRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function capabilityLaneFor(lane: ConnectorInventoryLane): ConnectorCapabilityLane {
  return lane === "documents" ? "files" : lane;
}

function declaredLaneSources(
  scheduledTaskPreferences: unknown,
  lane: ConnectorInventoryLane,
): Array<Record<string, unknown>> {
  const container = jsonRecord(jsonRecord(scheduledTaskPreferences).connector_expectations);
  const saved = container[lane];
  return Array.isArray(saved) ? saved.map(jsonRecord) : [];
}

export function registerSettingsTools(server: McpServer, userId: string) {
  server.registerTool(
    "update_company_hub",
    {
      title: "Update Company Hub",
      annotations: { title: "Update Company Hub", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Update a specific section of the Company Hub (user profile). " +
        "Sections: company_overview, products, icp, sales_process, tone_prefs, scheduled_tasks. " +
        "MULTI-PRODUCT: If the user runs multiple businesses, company_overview should include a 'businesses' array " +
        "with {product_key, name, website, description, positioning} per business. " +
        "For icp and sales_process, use a keyed object: {'product_key_1': {...}, 'product_key_2': {...}} " +
        "where each key is a product_key from the businesses array. " +
        "tone_prefs and voice_profile remain shared (not keyed). " +
        "CONNECTOR INVENTORY: the expected provider/account inventory for the calendar, email, transcripts, and documents " +
        "lanes is declared with set_connector_inventory. Completion flags and per-provider status maps " +
        "(calendar_setup_complete, calendar_provider_statuses, email_mining_complete, email_provider_statuses, and the rest) " +
        "are still saved here with section: 'scheduled_tasks'.",
      inputSchema: z.object({
        section: z
          .enum([
            "company_overview",
            "products",
            "icp",
            "sales_process",
            "tone_prefs",
            "scheduled_tasks",
          ])
          .describe("Which section to update"),
        data: z
          .record(z.string(), z.unknown())
          .describe(
            "Data to set for the section (key-value pairs). Any fields accepted. " +
            "For multi-product users: icp and sales_process should be keyed by product_key " +
            "(e.g. { 'outboundos': { target_buyer: '...' }, 'hello-exit': { target_buyer: '...' } }). " +
            "For section: 'scheduled_tasks', save completion flags and provider status maps here, and declare the " +
            "expected provider/account inventory for a connector lane with set_connector_inventory instead."
          ),
      }),
    },
    async (args) => {
      try {
        const updateData: Record<string, unknown> = {};

        switch (args.section) {
          case "company_overview":
            updateData.companyOverview = args.data;
            break;
          case "products":
            updateData.productsServices = args.data.products ?? args.data;
            break;
          case "icp":
            updateData.icp = args.data;
            break;
          case "sales_process":
            updateData.salesProcess = args.data;
            break;
          case "tone_prefs":
            updateData.tonePreferences = args.data;
            break;
          case "scheduled_tasks":
            break;
        }

        const updated = args.section === "scheduled_tasks"
          ? await storage.mergeScheduledTaskPreferences(userId, args.data)
          : await storage.updateUserProfile(
              userId,
              updateData as Parameters<typeof storage.updateUserProfile>[1],
            );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  section: args.section,
                  updated: true,
                  profile: {
                    company_overview: updated.companyOverview,
                    products_services: updated.productsServices,
                    icp: updated.icp,
                    sales_process: updated.salesProcess,
                    tone_preferences: updated.tonePreferences,
                    scheduled_task_preferences: updated.scheduledTaskPreferences,
                  },
                },
                null,
                2
              ),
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
    "set_connector_inventory",
    {
      title: "Save Connector Inventory",
      annotations: { title: "Save Connector Inventory", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Declare the expected connector provider/account inventory for one capability lane " +
        "(calendar, email, transcripts, or documents). This is the tool that populates " +
        "connector_expectations, the saved inventory that every run is verified against. " +
        "Until a lane is declared, generate_morning_brief reports " +
        "validation_errors ['expected_source_inventory_unverified'] and is_complete false for that lane, " +
        "however clean the per-run source ledger is, because an empty day can only be certified against a " +
        "known set of expected sources. " +
        "A declaration is a saved statement of what should exist for this account, not a report of what " +
        "answered on a given run, so declare the providers and accounts the user actually has. " +
        "Completion flags and per-provider status maps are still saved with " +
        "update_company_hub(section: 'scheduled_tasks'), and transcript source configuration still has its " +
        "own set_transcript_config tool. " +
        "MERGE GUARANTEE: by default a later declaration preserves the sources already declared for that lane, " +
        "so a partial declaration cannot silently drop one; two concurrent declarations for the same lane are " +
        "last writer wins for that lane, and other lanes and other preferences are never touched. The response " +
        "echoes the inventory that actually persisted, so re-declare anything missing from it.",
      inputSchema: z.object({
        lane: z
          .enum(["calendar", "email", "transcripts", "documents"])
          .describe("Which capability lane this inventory belongs to"),
        sources: z
          .array(
            z.object({
              provider: z
                .string()
                .describe(
                  "Connector provider namespace, for example microsoft_365, google_calendar, gmail, or google_drive. " +
                  "Common aliases are accepted and canonicalized (outlook and m365 become microsoft_365). " +
                  "'unknown' and 'all' are not providers and are rejected."
                ),
              account_id: z
                .string()
                .optional()
                .describe(
                  "Opaque connector account ID this source belongs to. Omit when the account has a single " +
                  "unqualified account for the provider; the source is then verified at provider granularity."
                ),
              resources_queried: z
                .array(z.string())
                .optional()
                .describe(
                  "Opaque resource IDs (calendars, mailboxes, drives, or libraries) that a complete read of this " +
                  "source must cover. Declared resource IDs are compared against the resources a run reports " +
                  "querying, so listing them narrows what counts as a complete read of the source. Omit the field " +
                  "to leave the source verified at account granularity."
                ),
            })
          )
          .min(1)
          .describe("The providers and accounts this lane is expected to cover. At least one is required."),
        replace_sources: z
          .boolean()
          .optional()
          .default(false)
          .describe(
            "False (the default) merges the supplied sources into the lane by provider and account_id. " +
            "True replaces the lane outright, which is how an over-declared or mistyped source is corrected: " +
            "a provider that does not exist pins the lane to partial until it is removed."
          ),
      }),
    },
    async (args) => {
      try {
        const lane = args.lane as ConnectorInventoryLane;
        const capabilityLane = capabilityLaneFor(lane);

        const supplied: ConnectorExpectedSource[] = [];
        for (const source of args.sources ?? []) {
          const provider = normalizeConnectorProviderForLane(source.provider, capabilityLane);
          if (provider === "unknown" || provider === "all") {
            return {
              content: [
                {
                  type: "text" as const,
                  text:
                    `Error: '${source.provider}' is not a recognized ${lane} provider. ` +
                    "Provider is part of source identity and is never defaulted, so pass the provider the account " +
                    "actually uses, for example microsoft_365, google_calendar, gmail, or google_drive. " +
                    "Nothing was saved.",
                },
              ],
              isError: true,
            };
          }
          const accountId = source.account_id?.trim() ? source.account_id.trim() : undefined;
          const resources = Array.from(new Set(
            (source.resources_queried ?? [])
              .map((resource) => resource.trim())
              .filter(Boolean),
          ));
          supplied.push({
            provider,
            ...(accountId ? { account_id: accountId } : {}),
            ...(resources.length > 0 ? { resources_queried: resources } : {}),
          });
        }

        if (supplied.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text:
                  `Error: sources must contain at least one expected ${lane} provider. ` +
                  "A lane declared with no providers would certify an empty result against an empty expectation. " +
                  "Nothing was saved.",
              },
            ],
            isError: true,
          };
        }

        const profile = await storage.getUserProfile(userId);
        const existing = declaredLaneSources(profile?.scheduledTaskPreferences, lane);
        const nextSources: Array<Record<string, unknown>> = args.replace_sources ? [] : [...existing];

        for (const source of supplied) {
          const index = nextSources.findIndex((candidate) => {
            const candidateProvider = typeof candidate.provider === "string"
              ? normalizeConnectorProviderForLane(candidate.provider, capabilityLane)
              : "";
            const candidateAccount = typeof candidate.account_id === "string"
              ? candidate.account_id.trim()
              : "";
            return candidateProvider === source.provider
              && candidateAccount === (source.account_id ?? "");
          });
          if (index >= 0) nextSources[index] = source as unknown as Record<string, unknown>;
          else nextSources.push(source as unknown as Record<string, unknown>);
        }

        // The confirmation is computed from the row the write resolved with, never
        // from a second read: a re-read would observe writes that landed after this
        // one and would stop being a statement about this call.
        const updated = await storage.mergeScheduledTaskPreferences(userId, {
          connector_expectations: { [lane]: nextSources },
        });
        const expectations = getConnectorExpectations(updated.scheduledTaskPreferences);
        const declared = declaredLaneSources(updated.scheduledTaskPreferences, lane);
        const inventory = expectations.inventory[lane];

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  success: true,
                  lane,
                  declared_sources: declared,
                  inventory,
                  message: inventory.complete
                    ? `Declared ${declared.length} expected ${lane} source${declared.length === 1 ? "" : "s"}. ` +
                      `The ${lane} inventory is now ${inventory.status} and runs can be verified against it.`
                    : `Declared ${declared.length} expected ${lane} source${declared.length === 1 ? "" : "s"}. ` +
                      `The ${lane} inventory is still ${inventory.status}.`,
                },
                null,
                2
              ),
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
    "update_user_preferences",
    {
      title: "Update User Preferences",
      annotations: { title: "Update User Preferences", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Update user preferences: timezone, cold/stale thresholds, brief time and delivery.",
      inputSchema: z.object({
        timezone: z.string().optional().describe("IANA timezone (e.g. America/Los_Angeles)"),
        cold_threshold_days: z.number().int().min(1).max(365).optional(),
        stale_threshold_days: z.number().int().min(1).max(365).optional(),
        brief_time: z.string().optional().describe("Morning brief delivery time in HH:MM format (24h)"),
        brief_email_enabled: z.boolean().optional(),
        auto_email_filter_enabled: z.boolean().optional(),
      }),
    },
    async (args) => {
      try {
        const updateData: Record<string, unknown> = {};
        if (args.timezone !== undefined) updateData.timezone = args.timezone;
        if (args.cold_threshold_days !== undefined)
          updateData.coldThresholdDays = args.cold_threshold_days;
        if (args.stale_threshold_days !== undefined)
          updateData.staleDealThresholdDays = args.stale_threshold_days;
        if (args.brief_time !== undefined) updateData.briefTime = args.brief_time;
        if (args.brief_email_enabled !== undefined)
          updateData.briefEmailEnabled = args.brief_email_enabled;
        if (args.auto_email_filter_enabled !== undefined)
          updateData.autoEmailFilterEnabled = args.auto_email_filter_enabled;

        const updated = await storage.updateUserProfile(
          userId,
          updateData as Parameters<typeof storage.updateUserProfile>[1]
        );

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  timezone: updated.timezone,
                  cold_threshold_days: updated.coldThresholdDays,
                  stale_deal_threshold_days: updated.staleDealThresholdDays,
                  brief_time: updated.briefTime,
                  brief_email_enabled: updated.briefEmailEnabled,
                  auto_email_filter_enabled: updated.autoEmailFilterEnabled,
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
    "add_email_exclusion",
    {
      title: "Add Email Exclusion",
      annotations: { title: "Add Email Exclusion", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Add an email exclusion rule. Excluded domains or email addresses will be " +
        "skipped during email import (e.g. internal domains, noreply addresses).",
      inputSchema: z.object({
        domain: z.string().optional().describe("Domain to exclude (e.g. mycompany.com)"),
        email: z.string().email().optional().describe("Specific email address to exclude"),
        reason: z.string().optional().describe("Reason for exclusion"),
      }),
    },
    async (args) => {
      try {
        if (!args.domain && !args.email) {
          return {
            content: [{ type: "text" as const, text: "Error: Either domain or email must be provided" }],
            isError: true,
          };
        }

        const exclusion = await storage.createEmailExclusion({
          userId,
          domain: args.domain ?? null,
          email: args.email ?? null,
          reason: args.reason ?? null,
        });

        return {
          content: [
            { type: "text" as const, text: JSON.stringify({ created: true, exclusion }, null, 2) },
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
    "remove_email_exclusion",
    {
      title: "Remove Email Exclusion",
      annotations: { title: "Remove Email Exclusion", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description: "Remove an email exclusion rule by ID",
      inputSchema: z.object({ exclusion_id: z.string().describe("Exclusion ID to remove") }),
    },
    async (args) => {
      try {
        await storage.deleteEmailExclusion(args.exclusion_id, userId);
        return {
          content: [
            { type: "text" as const, text: JSON.stringify({ removed: true, exclusion_id: args.exclusion_id }, null, 2) },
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
    "list_email_exclusions",
    {
      title: "List Email Exclusions",
      annotations: { title: "List Email Exclusions", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "List all email exclusion rules (excluded domains and addresses)",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const exclusions = await storage.getEmailExclusions(userId);
        return {
          content: [
            { type: "text" as const, text: JSON.stringify({ count: exclusions.length, exclusions }, null, 2) },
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
