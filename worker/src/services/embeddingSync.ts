/**
 * Embedding Sync Service (Worker port).
 *
 * Generates and stores vector embeddings for contacts, companies, and
 * deals after each create/update operation. Mirrors the Node
 * implementation at server/services/embeddingSync.ts.
 *
 * Fire-and-forget semantics in Workers: `syncEmbeddingAsync` returns a
 * Promise so callers can `await` it when they want to guarantee
 * completion (e.g. batch jobs with `ctx.waitUntil`), or ignore the
 * return value for true fire-and-forget within a request's lifetime.
 *
 * REQUIRED RPC FUNCTIONS:
 *   (none) -- pgvector/halfvec columns accept their textual '[x,y,z]'
 *   literal form via a standard PostgREST UPDATE payload; Postgres
 *   coerces the string to the column's declared vector type.
 */
import { supabaseAdmin } from "../db";
import {
  EMBEDDING_DIMENSION,
  generateEmbedding,
  isEmbeddingEnabled,
} from "./embeddingAdapter";

export type EmbeddableTable = "contacts" | "companies" | "deals";

// ============================================================================
// Text builders -- convert JSONB data into embedding-friendly text
// ============================================================================

function str(val: unknown): string {
  return typeof val === "string" ? val : "";
}

function buildContactText(data: Record<string, unknown>): string {
  const parts: string[] = [];
  if (str(data.name)) parts.push(`Contact: ${str(data.name)}`);
  if (str(data.email)) parts.push(`Email: ${str(data.email)}`);
  if (str(data.title)) parts.push(`Title: ${str(data.title)}`);
  if (str(data.lifecycle_stage)) parts.push(`Stage: ${str(data.lifecycle_stage)}`);
  if (str(data.source)) parts.push(`Source: ${str(data.source)}`);
  if (Array.isArray(data.tags) && data.tags.length) parts.push(`Tags: ${data.tags.join(", ")}`);
  if (str(data.notes)) parts.push(`Notes: ${str(data.notes)}`);
  return parts.join(". ");
}

function buildCompanyText(data: Record<string, unknown>): string {
  const parts: string[] = [];
  if (str(data.name)) parts.push(`Company: ${str(data.name)}`);
  if (str(data.domain)) parts.push(`Domain: ${str(data.domain)}`);
  if (str(data.industry)) parts.push(`Industry: ${str(data.industry)}`);
  if (str(data.size)) parts.push(`Size: ${str(data.size)}`);
  if (str(data.description)) parts.push(str(data.description));
  if (str(data.status)) parts.push(`Status: ${str(data.status)}`);
  if (Array.isArray(data.tech_stack) && data.tech_stack.length) parts.push(`Tech: ${data.tech_stack.join(", ")}`);
  return parts.join(". ");
}

function buildDealText(data: Record<string, unknown>): string {
  const parts: string[] = [];
  if (str(data.name)) parts.push(`Deal: ${str(data.name)}`);
  if (str(data.stage)) parts.push(`Stage: ${str(data.stage)}`);
  if (data.value != null) parts.push(`Value: $${data.value}`);
  if (data.probability != null) parts.push(`Probability: ${data.probability}%`);
  if (str(data.notes)) parts.push(`Notes: ${str(data.notes)}`);
  return parts.join(". ");
}

const TEXT_BUILDERS: Record<EmbeddableTable, (data: Record<string, unknown>) => string> = {
  contacts: buildContactText,
  companies: buildCompanyText,
  deals: buildDealText,
};

// ============================================================================
// Storage -- write embedding vector to the database
// ============================================================================

async function storeEmbedding(
  table: EmbeddableTable,
  id: string,
  embedding: number[],
): Promise<void> {
  if (embedding.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSION}-dimension vector, got ${embedding.length}`,
    );
  }
  // pgvector accepts its textual '[x,y,z]' literal form in the UPDATE
  // payload; Postgres coerces the string to the vector/halfvec column
  // type automatically.
  const vectorLiteral = `[${embedding.join(",")}]`;
  const { error } = await supabaseAdmin()
    .from(table)
    .update({ embedding: vectorLiteral })
    .eq("id", id);
  if (error) {
    throw new Error(
      `[EmbeddingSync] Failed to update ${table}/${id}: ${error.message}`,
    );
  }
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Generate an embedding for an entity and store it.
 * Throws on failure -- use syncEmbeddingAsync for fire-and-forget.
 */
export async function syncEmbedding(
  table: EmbeddableTable,
  entityId: string,
  data: Record<string, unknown>,
): Promise<void> {
  if (!isEmbeddingEnabled() || !data) return;

  const text = TEXT_BUILDERS[table](data);
  if (!text || text.length < 5) return;

  const embedding = await generateEmbedding(text);
  await storeEmbedding(table, entityId, embedding);
}

/**
 * Fire-and-forget wrapper. Logs errors but never throws.
 *
 * Returns the underlying Promise so callers that need durability (e.g.
 * handlers wrapping work in `ctx.waitUntil`) can await it. Existing
 * storage callers ignore the return value -- behavior identical to the
 * Node version.
 */
export function syncEmbeddingAsync(
  table: EmbeddableTable,
  entityId: string,
  data: Record<string, unknown>,
): Promise<void> {
  return syncEmbedding(table, entityId, data).catch((err) => {
    console.warn(
      `[EmbeddingSync] Failed for ${table}/${entityId}:`,
      err instanceof Error ? err.message : err,
    );
  });
}
