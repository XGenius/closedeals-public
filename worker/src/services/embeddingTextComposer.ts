/**
 * Embedding Text Composer (Worker port).
 *
 * Mirrors server/services/embeddingTextComposer.ts so the Worker and Node
 * server produce identical embedding input text. Field mappings match
 * the tsvector trigger fields in migrations 013/016 so vector search
 * and full-text search index the same content.
 */

export type EmbeddableEntityType =
  | "contact"
  | "company"
  | "deal"
  | "activity"
  | "document_chunk"
  | "intelligence";

const FIELD_MAPPINGS: Record<EmbeddableEntityType, string[]> = {
  contact: ["name", "email", "title", "notes"],
  company: ["name", "domain", "industry", "description"],
  deal: ["name", "notes", "stage"],
  activity: ["subject", "content", "summary"],
  document_chunk: ["content"],
  intelligence: ["title", "summary", "source_name", "entity_type", "intel_type"],
};

/**
 * Compose embedding text from entity data by concatenating relevant
 * fields. Returns empty string when no fields have content (caller
 * should skip embedding).
 */
export function composeEmbeddingText(
  entityType: EmbeddableEntityType,
  data: Record<string, unknown>,
): string {
  const fields = FIELD_MAPPINGS[entityType];
  const parts = fields
    .map((field) => {
      const value = data[field];
      return typeof value === "string" ? value.trim() : "";
    })
    .filter(Boolean);

  return parts.join(" ");
}
