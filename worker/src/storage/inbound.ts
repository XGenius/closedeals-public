import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { hashToken, tokenLookupValues, TOKEN_HASH_PREFIX } from "../tokenHash";
import type {
  InboundWebhookToken,
  InsertInboundWebhookToken,
  InboundQueue,
  InsertInboundQueue,
  ProcessedDriveFile,
  InsertProcessedDriveFile,
} from "../schema";

// REQUIRED RPC FUNCTIONS:
// - claim_pending_inbound_items(p_user_id text, p_limit int) RETURNS SETOF inbound_queue
//   Atomically claims pending + retry-eligible failed items using FOR UPDATE SKIP LOCKED.
//   SQL body equivalent:
//     UPDATE inbound_queue
//     SET status = 'processing'
//     WHERE id IN (
//       SELECT id FROM inbound_queue
//       WHERE user_id = p_user_id
//         AND (status = 'pending' OR (status = 'failed' AND retry_count < 3))
//       ORDER BY created_at
//       LIMIT p_limit
//       FOR UPDATE SKIP LOCKED
//     )
//     RETURNING *;

export async function createInboundToken(
  data: InsertInboundWebhookToken
): Promise<InboundWebhookToken> {
  const { data: row, error } = await supabaseAdmin()
    .from("inbound_webhook_tokens")
    .insert(
      toSnake({
        ...data,
        token: await hashToken(data.token),
        tokenHint: data.token.slice(-8),
      } as Record<string, unknown>),
    )
    .select()
    .single();
  if (error) throw error;
  return toCamel<InboundWebhookToken>(row);
}

/**
 * Masked form of a webhook secret for lists. The secret is stored as a digest
 * and cannot be shown again, so only its last 8 characters are kept.
 */
export function maskedInboundToken(t: InboundWebhookToken): string {
  const hint =
    t.tokenHint ?? (t.token.startsWith(TOKEN_HASH_PREFIX) ? "" : t.token.slice(-8));
  return `***${hint}`;
}

export async function getInboundTokenByToken(
  token: string
): Promise<InboundWebhookToken | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("inbound_webhook_tokens")
    .select("*")
    .in("token", await tokenLookupValues(token))
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<InboundWebhookToken>(data) : undefined;
}

export async function listInboundTokens(
  userId: string
): Promise<InboundWebhookToken[]> {
  const { data: rows, error } = await supabaseAdmin()
    .from("inbound_webhook_tokens")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return toCamelArray<InboundWebhookToken>((rows as Record<string, unknown>[]) || []);
}

export async function updateInboundToken(
  id: string,
  userId: string,
  data: Partial<InsertInboundWebhookToken>
): Promise<InboundWebhookToken> {
  const { data: row, error } = await supabaseAdmin()
    .from("inbound_webhook_tokens")
    .update(toSnake(data as Record<string, unknown>))
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<InboundWebhookToken>(row);
}

export async function revokeInboundToken(
  id: string,
  userId: string
): Promise<InboundWebhookToken> {
  const { data: row, error } = await supabaseAdmin()
    .from("inbound_webhook_tokens")
    .update({ is_active: false })
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<InboundWebhookToken>(row);
}

export async function createInboundQueueItem(
  data: InsertInboundQueue
): Promise<InboundQueue> {
  const { data: row, error } = await supabaseAdmin()
    .from("inbound_queue")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<InboundQueue>(row);
}

export async function getPendingInboundItems(
  userId: string,
  limit: number = 10
): Promise<InboundQueue[]> {
  const { data: rows, error } = await supabaseAdmin().rpc("claim_pending_inbound_items", {
    p_user_id: userId,
    p_limit: limit,
  } as never);
  if (error) throw error;
  return toCamelArray<InboundQueue>((rows as Record<string, unknown>[]) || []);
}

export async function resolveInboundItem(
  id: string,
  userId: string,
  data: {
    status: string;
    processingNotes?: string;
    recordsCreated?: unknown;
    errorMessage?: string;
  }
): Promise<InboundQueue> {
  const updateData: Record<string, unknown> = {
    status: data.status,
    processed_at: new Date().toISOString(),
  };
  if (data.processingNotes !== undefined) updateData.processing_notes = data.processingNotes;
  if (data.recordsCreated !== undefined) updateData.records_created = data.recordsCreated;
  if (data.errorMessage !== undefined) updateData.error_message = data.errorMessage;

  if (data.status === "failed") {
    const { data: current, error: readErr } = await supabaseAdmin()
      .from("inbound_queue")
      .select("retry_count")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (readErr) throw readErr;
    const currentRetryCount = (current?.retry_count as number | undefined) ?? 0;
    updateData.retry_count = currentRetryCount + 1;
  }

  const { data: row, error } = await supabaseAdmin()
    .from("inbound_queue")
    .update(updateData)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<InboundQueue>(row);
}

export async function listRecentInboundItems(
  userId: string,
  limit: number = 50,
  statusFilter?: string
): Promise<InboundQueue[]> {
  let query = supabaseAdmin()
    .from("inbound_queue")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (statusFilter) {
    query = query.eq("status", statusFilter as never);
  }

  const { data: rows, error } = await query;
  if (error) throw error;
  return toCamelArray<InboundQueue>((rows as Record<string, unknown>[]) || []);
}

export async function retryFailedInboundItem(
  id: string,
  userId: string
): Promise<InboundQueue> {
  const { data: row, error } = await supabaseAdmin()
    .from("inbound_queue")
    .update({ status: "pending", error_message: null, processed_at: null })
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<InboundQueue>(row);
}

export async function checkProcessedTranscript(
  userId: string,
  driveFileId: string
): Promise<ProcessedDriveFile | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("processed_drive_files")
    .select("*")
    .eq("user_id", userId)
    .eq("drive_file_id", driveFileId)
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<ProcessedDriveFile>(data) : undefined;
}

/**
 * Resolve an older container-keyed transcript record from its persisted source
 * metadata only when the provider/account/object identity is unambiguous.
 */
export async function findUniqueProcessedTranscriptBySource(
  userId: string,
  provider: string,
  objectId: string,
  accountId?: string | null,
): Promise<ProcessedDriveFile | undefined> {
  let query = supabaseAdmin()
    .from("processed_drive_files")
    .select("*")
    .eq("user_id", userId)
    .eq("records_created->source->>provider", provider)
    .eq("records_created->source->>object_id", objectId);
  if (accountId) {
    query = query.eq("records_created->source->>account_id", accountId);
  }
  const { data: rows, error } = await query.limit(2);
  if (error) throw error;
  const candidates = (rows ?? []) as Record<string, unknown>[];
  return candidates.length === 1
    ? toCamel<ProcessedDriveFile>(candidates[0])
    : undefined;
}

export async function logProcessedTranscript(
  data: InsertProcessedDriveFile
): Promise<ProcessedDriveFile> {
  const { data: row, error } = await supabaseAdmin()
    .from("processed_drive_files")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<ProcessedDriveFile>(row);
}

export async function updateProcessedTranscript(
  id: string,
  userId: string,
  data: Partial<Omit<InsertProcessedDriveFile, "userId">>,
): Promise<ProcessedDriveFile> {
  const { data: row, error } = await supabaseAdmin()
    .from("processed_drive_files")
    .update(toSnake(data as Record<string, unknown>))
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<ProcessedDriveFile>(row);
}
