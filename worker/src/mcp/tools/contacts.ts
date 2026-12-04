/**
 * MCP Tools: Contacts
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { stripRawData } from "./intelligence";

export function registerContactTools(server: McpServer, userId: string) {
  // get_contact
  server.registerTool(
    "get_contact",
    {
      title: "Get Contact",
      annotations: { title: "Get Contact", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "Get a contact by ID with full details, recent activities, and saved contact and company intelligence.",
      inputSchema: z.object({
        id: z.string().describe("Contact ID"),
      }),
    },
    async (args) => {
      try {
        const contact = await storage.getContact(args.id, userId);
        if (!contact) {
          return {
            content: [{ type: "text" as const, text: `Contact ${args.id} not found` }],
            isError: true,
          };
        }
        const [activities, contactIntel, companyIntel] = await Promise.all([
          storage.getActivityTimeline(userId, { contactId: args.id, limit: 10 }),
          storage.listIntelligence(userId, { entityType: "contact", entityId: args.id, limit: 10 }),
          contact.companyId
            ? storage.listIntelligence(userId, { entityType: "company", entityId: contact.companyId, limit: 10 })
            : Promise.resolve([]),
        ]);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                contact: { id: contact.id, companyId: contact.companyId, ...contact.data as Record<string, unknown>, lastActivityAt: contact.lastActivityAt, createdAt: contact.createdAt },
                recentActivities: activities,
                intelligence: { contact: contactIntel.map(stripRawData), company: companyIntel.map(stripRawData) },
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

  // upsert_contact
  server.registerTool(
    "upsert_contact",
    {
      title: "Create or Update Contact",
      annotations: { title: "Create or Update Contact", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Find a contact by email address or create a new one. If a contact with the " +
        "given email exists, updates it with the provided fields. If not, creates a new contact.",
      inputSchema: z.object({
        data: z.record(z.string(), z.unknown()).describe(
          "Contact data as key-value pairs. Common fields: name, email, phone, title, " +
          "linkedin_url, source, lifecycle_stage (prospect/lead/opportunity/customer/churned), " +
          "tags (array), notes. Any additional fields are accepted and stored."
        ),
        company_id: z.string().optional().describe("Link to a company"),
      }),
    },
    async (args) => {
      try {
        const contactData = args.data as Record<string, unknown>;
        const email = contactData.email as string | undefined;

        if (!email) {
          return {
            content: [{ type: "text" as const, text: "Error: data.email is required to upsert a contact" }],
            isError: true,
          };
        }

        const existing = await storage.findContactByEmail(email, userId);

        if (existing) {
          const updated = await storage.updateContact(existing.id, userId, {
            data: contactData,
            ...(args.company_id !== undefined ? { companyId: args.company_id } : {}),
          });
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({
                  action: "updated",
                  contact: { id: updated.id, companyId: updated.companyId, ...updated.data as Record<string, unknown>, lastActivityAt: updated.lastActivityAt, createdAt: updated.createdAt },
                }, null, 2),
              },
            ],
          };
        }

        const contact = await storage.createContact({
          userId,
          companyId: args.company_id ?? null,
          data: contactData,
        });
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                action: "created",
                contact: { id: contact.id, companyId: contact.companyId, ...contact.data as Record<string, unknown>, lastActivityAt: contact.lastActivityAt, createdAt: contact.createdAt },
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

  // merge_contacts
  server.registerTool(
    "merge_contacts",
    {
      title: "Merge Contacts",
      annotations: { title: "Merge Contacts", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description: "Merge two duplicate contacts, keeping the primary one",
      inputSchema: z.object({
        primary_id: z.string().describe("ID of the contact to keep"),
        secondary_id: z.string().describe("ID of the contact to merge into primary (will be soft-deleted)"),
        merge_notes: z.boolean().optional().default(true).describe("Whether to merge notes"),
      }),
    },
    async (args) => {
      try {
        const primary = await storage.getContact(args.primary_id, userId);
        const secondary = await storage.getContact(args.secondary_id, userId);
        if (!primary || !secondary) {
          return {
            content: [{ type: "text" as const, text: "One or both contacts not found" }],
            isError: true,
          };
        }

        const pData = primary.data as Record<string, unknown>;
        const sData = secondary.data as Record<string, unknown>;

        let mergedNotes = (pData.notes as string) ?? "";
        if (args.merge_notes && sData.notes) {
          mergedNotes = mergedNotes
            ? `${mergedNotes}\n\n[Merged from ${sData.name}]:\n${sData.notes}`
            : sData.notes as string;
        }

        const mergedTags = Array.from(new Set([
          ...((pData.tags as string[]) ?? []),
          ...((sData.tags as string[]) ?? []),
        ]));

        const mergedData: Record<string, unknown> = {
          email: pData.email ?? sData.email,
          phone: pData.phone ?? sData.phone,
          title: pData.title ?? sData.title,
          linkedin_url: pData.linkedin_url ?? sData.linkedin_url,
          notes: mergedNotes || null,
          tags: mergedTags,
        };

        const updated = await storage.updateContact(args.primary_id, userId, {
          data: mergedData,
        });

        await storage.deleteContact(args.secondary_id, userId);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                merged: { id: updated.id, companyId: updated.companyId, ...updated.data as Record<string, unknown> },
                deletedId: args.secondary_id,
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
}
