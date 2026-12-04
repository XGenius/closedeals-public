/**
 * MCP Tools: Record deletion + restore
 *
 * Deals, contacts and companies had no delete path at all. Every read path in
 * the product filters `deleted_at IS NULL`, but nothing ever set it, so a deal
 * created by mistake -- or a junk row from a bulk import -- was permanent.
 *
 * Deletion here is a SOFT delete. The row keeps its embedding and its activity
 * history while dropping out of every list, search, pipeline summary and brief.
 * That is what makes these tools safe to hand to a model: a wrong call is
 * recoverable with restore_record, not a data-loss incident.
 *
 * One generic trio rather than delete_deal / delete_contact / delete_company:
 * the semantics are identical across types, so a single pair of descriptions
 * explains the soft-delete contract once and keeps the tool surface small.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";

const RECORD_TYPES = ["deal", "contact", "company"] as const;
type RecordType = (typeof RECORD_TYPES)[number];

function toolError(message: string) {
  return {
    content: [{ type: "text" as const, text: `Error: ${message}` }],
    isError: true,
  };
}

function toolResult(payload: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
  };
}

/** Best-effort display name; every type keeps its name in the data JSONB. */
function displayName(record: { data?: unknown }): string {
  const data = record.data as Record<string, unknown> | undefined;
  const name = data?.name;
  return typeof name === "string" && name ? name : "(unnamed)";
}

/**
 * Record the deletion on the timeline so a later "what happened to that deal?"
 * has an answer, and the caller's reason is not silently dropped.
 *
 * Best-effort: the record is already deleted by the time this runs, and losing
 * the audit line is not worth failing the user's delete over. Companies have no
 * FK on activities, so their deletions are not logged.
 */
async function logDeletion(
  userId: string,
  type: RecordType,
  id: string,
  name: string,
  reason?: string,
): Promise<void> {
  if (type === "company") return;
  try {
    await storage.createActivity({
      userId,
      dealId: type === "deal" ? id : null,
      contactId: type === "contact" ? id : null,
      data: {
        type: "record_deleted",
        direction: "internal",
        subject: `Deleted ${type}: ${name}`,
        content: reason ?? null,
        record_type: type,
        record_id: id,
        reason: reason ?? null,
      },
      occurredAt: new Date(),
    });
  } catch (err) {
    console.warn(`[Records] Failed to log deletion of ${type} ${id}:`, err);
  }
}

export function registerRecordTools(server: McpServer, userId: string) {
  server.registerTool(
    "delete_record",
    {
      title: "Delete Record",
      annotations: { title: "Delete Record", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Delete a deal, contact, or company. This is the only way to remove a record " +
        "from CloseDeals. The record drops out of every list, search, pipeline summary " +
        "and brief immediately. " +
        "Deletes are reversible -- the record is retained internally and can be brought " +
        "back with restore_record, so tell the user it can be undone. " +
        "Deleting a deal also retires the tasks attached to it, so nothing keeps " +
        "chasing a deal that is gone. " +
        "Confirm which record the user means before calling this, and never delete " +
        "records the user did not ask you to delete.",
      inputSchema: z.object({
        type: z
          .enum(RECORD_TYPES)
          .describe("Which kind of record to delete"),
        id: z
          .string()
          .describe("The record's ID. Look it up first (e.g. via search) if you only have a name."),
        reason: z
          .string()
          .optional()
          .describe("Why it was deleted. Recorded on the activity timeline."),
        confirm_orphans: z
          .boolean()
          .optional()
          .describe(
            "Only for companies that still have live deals or contacts attached. " +
            "The first call reports what is attached and stops; pass true to go ahead " +
            "once the user has confirmed. Those deals and contacts are kept, not deleted.",
          ),
      }),
    },
    async (args) => {
      try {
        const { type, id, reason } = args;

        if (type === "deal") {
          const result = await storage.deleteDeal(id, userId);
          if (!result) {
            return toolError(`Deal ${id} not found (it may already be deleted)`);
          }
          const name = displayName(result.deal);
          await logDeletion(userId, type, id, name, reason);
          return toolResult({
            deleted: { type, id, name },
            tasks_retired: result.cascadedTaskIds.length,
            reversible: true,
            note: `Deleted. Restore with restore_record if this was a mistake.`,
          });
        }

        if (type === "contact") {
          const contact = await storage.deleteContact(id, userId);
          if (!contact) {
            return toolError(`Contact ${id} not found (it may already be deleted)`);
          }
          const name = displayName(contact);
          await logDeletion(userId, type, id, name, reason);
          return toolResult({
            deleted: { type, id, name },
            reversible: true,
            note: "Deleted. Restore with restore_record if this was a mistake.",
          });
        }

        // Companies: refuse the first attempt while live deals or contacts still
        // point at this company. Deleting the account should not quietly strand
        // an open pipeline, and the user is the one who should decide.
        const dependents = await storage.countCompanyDependents(id, userId);
        if (!args.confirm_orphans && (dependents.deals > 0 || dependents.contacts > 0)) {
          return toolError(
            `Company ${id} still has ${dependents.deals} live deal(s) and ` +
              `${dependents.contacts} live contact(s) attached. They will be kept, not ` +
              `deleted, but they will no longer belong to a visible company. Confirm with ` +
              `the user, then call again with confirm_orphans: true. To remove them too, ` +
              `delete them individually first.`,
          );
        }

        const company = await storage.deleteCompany(id, userId);
        if (!company) {
          return toolError(`Company ${id} not found (it may already be deleted)`);
        }
        return toolResult({
          deleted: { type, id, name: displayName(company) },
          kept: { deals: dependents.deals, contacts: dependents.contacts },
          reversible: true,
          note: "Deleted. Restore with restore_record if this was a mistake.",
        });
      } catch (err) {
        return toolError(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "restore_record",
    {
      title: "Restore Record",
      annotations: { title: "Restore Record", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Undo a delete_record call, bringing a deleted deal, contact, or company back " +
        "into the pipeline. Restoring a deal also brings back the tasks that were " +
        "retired with it (tasks the user had already deleted separately stay deleted). " +
        "Documents removed with delete_document cannot be restored; they must be uploaded again. " +
        "Use list_deleted_records first if you do not have the record's ID.",
      inputSchema: z.object({
        type: z.enum(RECORD_TYPES).describe("Which kind of record to restore"),
        id: z.string().describe("The deleted record's ID, from list_deleted_records"),
      }),
    },
    async (args) => {
      try {
        const { type, id } = args;

        if (type === "deal") {
          const result = await storage.restoreDeal(id, userId);
          if (!result) {
            return toolError(`Deal ${id} not found among deleted deals (it may not be deleted)`);
          }
          return toolResult({
            restored: { type, id, name: displayName(result.deal) },
            tasks_restored: result.restoredTaskIds.length,
          });
        }

        const record =
          type === "contact"
            ? await storage.restoreContact(id, userId)
            : await storage.restoreCompany(id, userId);
        if (!record) {
          return toolError(
            `${type === "contact" ? "Contact" : "Company"} ${id} not found among deleted ` +
              `records (it may not be deleted)`,
          );
        }
        return toolResult({ restored: { type, id, name: displayName(record) } });
      } catch (err) {
        return toolError(err instanceof Error ? err.message : String(err));
      }
    },
  );

  server.registerTool(
    "list_deleted_records",
    {
      title: "List Deleted Records",
      annotations: { title: "List Deleted Records", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "List records that have been deleted, newest first, so they can be reviewed or " +
        "restored. Deleted records are hidden from every other tool, so this is the only " +
        "way to find one again. Omit type to see all kinds.",
      inputSchema: z.object({
        type: z
          .enum(RECORD_TYPES)
          .optional()
          .describe("Limit to one kind of record. Omit for all."),
        limit: z
          .number()
          .int()
          .positive()
          .max(100)
          .optional()
          .describe("Max records per type (default 25)"),
      }),
    },
    async (args) => {
      try {
        const limit = args.limit ?? 25;
        const wanted = (t: RecordType) => !args.type || args.type === t;

        const [deals, contacts, companies] = await Promise.all([
          wanted("deal") ? storage.listDeletedDeals(userId, limit) : Promise.resolve([]),
          wanted("contact") ? storage.listDeletedContacts(userId, limit) : Promise.resolve([]),
          wanted("company") ? storage.listDeletedCompanies(userId, limit) : Promise.resolve([]),
        ]);

        const shape = (type: RecordType) => (r: Record<string, unknown>) => ({
          type,
          id: r.id,
          name: displayName(r as { data?: unknown }),
          deleted_at: r.deletedAt,
        });

        const records = [
          ...deals.map(shape("deal")),
          ...contacts.map(shape("contact")),
          ...companies.map(shape("company")),
        ].sort((a, b) => String(b.deleted_at ?? "").localeCompare(String(a.deleted_at ?? "")));

        return toolResult({
          count: records.length,
          records,
          ...(records.length === 0 ? { note: "Nothing has been deleted." } : {}),
        });
      } catch (err) {
        return toolError(err instanceof Error ? err.message : String(err));
      }
    },
  );
}
