import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { updateEntityEmbedding } from "../services/entityEmbedding";
import type {
  Intelligence,
  InsertIntelligence,
  IntelligenceBriefing,
} from "../schema";

// REQUIRED RPC FUNCTIONS:
// - upsert_intelligence(p_data jsonb) returns table(record jsonb, was_updated boolean)
//   When p_data->>'source_url' IS NOT NULL:
//     INSERT INTO intelligence (...) VALUES (...)
//     ON CONFLICT (user_id, entity_id, entity_type, intel_type, source_url)
//       WHERE source_url IS NOT NULL AND deleted_at IS NULL
//     DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary,
//       source_name = EXCLUDED.source_name, relevance_score = EXCLUDED.relevance_score,
//       raw_data = EXCLUDED.raw_data, gathered_at = NOW(), updated_at = NOW()
//     RETURNING record, (created_at <> updated_at) AS was_updated.
//   When source_url IS NULL: 24-hour window application-level dedup by
//     (user_id, entity_id, entity_type, intel_type, title) with deleted_at IS NULL;
//     if existing row found within 24h, UPDATE summary/relevance_score/raw_data/gathered_at/updated_at
//     and return was_updated = true; otherwise INSERT and return was_updated = false.

export async function createIntelligence(
  data: InsertIntelligence,
): Promise<{ record: Intelligence; wasUpdated: boolean }> {
  const { data: row, error } = await supabaseAdmin().rpc("upsert_intelligence", {
    p_data: toSnake(data as Record<string, unknown>),
  } as never);
  if (error) throw error;
  const payload = Array.isArray(row) ? row[0] : row;
  const record = toCamel<Intelligence>(payload.record as Record<string, unknown>);
  const wasUpdated = Boolean(payload.was_updated);
  await updateEntityEmbedding("intelligence", record.id, "intelligence", {
    title: record.title,
    summary: record.summary,
    source_name: record.sourceName,
    entity_type: record.entityType,
    intel_type: record.intelType,
  });
  return { record, wasUpdated };
}

export async function getIntelligence(
  id: string,
  userId: string,
): Promise<Intelligence | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("intelligence")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Intelligence>(row) : undefined;
}

export async function listIntelligence(
  userId: string,
  filters?: {
    entityType?: string;
    entityId?: string;
    intelType?: string;
    limit?: number;
    offset?: number;
  },
): Promise<Intelligence[]> {
  const limit = filters?.limit ?? 50;
  const offset = filters?.offset ?? 0;
  let query = supabaseAdmin()
    .from("intelligence")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null);
  if (filters?.entityType) query = query.eq("entity_type", filters.entityType);
  if (filters?.entityId) query = query.eq("entity_id", filters.entityId);
  if (filters?.intelType) query = query.eq("intel_type", filters.intelType as never);
  const { data: rows, error } = await query
    .order("gathered_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return toCamelArray<Intelligence>((rows ?? []) as Record<string, unknown>[]);
}

export async function searchIntelligence(
  userId: string,
  query: string,
  limit = 20,
  filters?: { entityType?: string; entityId?: string; intelType?: string },
): Promise<Intelligence[]> {
  let q = supabaseAdmin()
    .from("intelligence")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .textSearch("search_vector", query);
  if (filters?.entityType) q = q.eq("entity_type", filters.entityType);
  if (filters?.entityId) q = q.eq("entity_id", filters.entityId);
  if (filters?.intelType) q = q.eq("intel_type", filters.intelType as never);
  const { data: rows, error } = await q
    .order("gathered_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Intelligence>((rows ?? []) as Record<string, unknown>[]);
}

export async function updateIntelligence(
  id: string,
  userId: string,
  data: Partial<InsertIntelligence>,
): Promise<Intelligence> {
  const patch = toSnake({ ...data, updatedAt: new Date() } as Record<string, unknown>);
  const { data: row, error } = await supabaseAdmin()
    .from("intelligence")
    .update(patch)
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select()
    .single();
  if (error) throw error;
  const result = toCamel<Intelligence>(row);
  await updateEntityEmbedding("intelligence", result.id, "intelligence", {
    title: result.title,
    summary: result.summary,
    source_name: result.sourceName,
    entity_type: result.entityType,
    intel_type: result.intelType,
  });
  return result;
}

export async function deleteIntelligence(id: string, userId: string): Promise<void> {
  const { error } = await supabaseAdmin()
    .from("intelligence")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function upsertBriefing(
  userId: string,
  entityType: string,
  entityId: string,
  briefing: Record<string, unknown>,
  expiresAt: Date | null,
): Promise<IntelligenceBriefing> {
  const now = new Date().toISOString();
  const expires = expiresAt ? expiresAt.toISOString() : null;
  const { data: row, error } = await supabaseAdmin()
    .from("intelligence_briefings")
    .upsert(
      {
        user_id: userId,
        entity_type: entityType,
        entity_id: entityId,
        briefing,
        expires_at: expires,
        generated_at: now,
        updated_at: now,
      } as never,
      { onConflict: "user_id,entity_type,entity_id" },
    )
    .select()
    .single();
  if (error) throw error;
  return toCamel<IntelligenceBriefing>(row);
}

export async function getBriefing(
  userId: string,
  entityType: string,
  entityId: string,
): Promise<IntelligenceBriefing | null> {
  const { data: row, error } = await supabaseAdmin()
    .from("intelligence_briefings")
    .select("*")
    .eq("user_id", userId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<IntelligenceBriefing>(row) : null;
}
