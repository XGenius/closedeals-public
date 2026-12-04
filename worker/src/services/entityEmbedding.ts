/**
 * Entity Embedding Service (Worker port).
 *
 * Generates vector embeddings for entity records and writes them to the
 * database. Mirrors server/services/entityEmbedding.ts.
 *
 * Error isolation: all failures are caught and logged as warnings --
 * a failed embedding call never blocks the parent upsert.
 *
 * REQUIRED RPC FUNCTIONS:
 *   (none) -- pgvector/halfvec columns accept the textual '[x,y,z]'
 *   literal form in the UPDATE payload.
 */
import { supabaseAdmin } from "../db";
import { generateEmbedding, isEmbeddingEnabled } from "./embeddingAdapter";
import {
  composeEmbeddingText,
  type EmbeddableEntityType,
} from "./embeddingTextComposer";

const VALID_TABLES = [
  "contacts",
  "companies",
  "deals",
  "activities",
  "document_chunks",
  "intelligence",
] as const;
export type EmbeddableTable = (typeof VALID_TABLES)[number];

/**
 * Generate an embedding for an entity and store it in the database.
 *
 * @param tableName   - Database table name (must be one of the embeddable tables)
 * @param entityId    - Record ID
 * @param entityType  - Entity type for field mapping
 * @param entityData  - Key-value data to extract embedding text from
 */
export async function updateEntityEmbedding(
  tableName: EmbeddableTable,
  entityId: string,
  entityType: EmbeddableEntityType,
  entityData: Record<string, unknown>,
): Promise<void> {
  if (!isEmbeddingEnabled()) return;

  const text = composeEmbeddingText(entityType, entityData);
  if (!text) return;

  try {
    const embedding = await generateEmbedding(text);

    // Pass the embedding as a pgvector textual literal. Postgres casts
    // the string to the column's declared vector/halfvec type.
    const vectorLiteral = `[${embedding.join(",")}]`;

    const { error } = await supabaseAdmin()
      .from(tableName)
      .update({ embedding: vectorLiteral })
      .eq("id", entityId);

    if (error) {
      throw new Error(error.message);
    }
  } catch (err) {
    console.warn(
      `[EntityEmbedding] Failed to generate embedding for ${tableName}/${entityId}:`,
      err instanceof Error ? err.message : err,
    );
  }
}
