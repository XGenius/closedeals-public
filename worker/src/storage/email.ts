// REQUIRED RPC FUNCTIONS:
//   claim_email_send_log_batch(claim_limit int) RETURNS SETOF email_send_log
//     Atomically claims a batch of queued/retryable email_send_log rows for a
//     worker, flipping their status to 'processing'. Must use SELECT ... FOR
//     UPDATE SKIP LOCKED to prevent concurrent workers from picking the same
//     rows. Equivalent SQL:
//       UPDATE email_send_log
//       SET status = 'processing'
//       WHERE id IN (
//         SELECT id FROM email_send_log
//         WHERE status = 'queued'
//            OR (status = 'failed' AND retry_count < 3)
//         ORDER BY created_at ASC
//         LIMIT claim_limit
//         FOR UPDATE SKIP LOCKED
//       )
//       RETURNING *;

import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import type {
  EmailExclusion,
  InsertEmailExclusion,
  EmailSendLog,
  InsertEmailSendLog,
} from "../schema";

export async function createEmailExclusion(
  data: InsertEmailExclusion
): Promise<EmailExclusion> {
  const { data: row, error } = await supabaseAdmin()
    .from("email_exclusions")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<EmailExclusion>(row);
}

export async function getEmailExclusions(userId: string): Promise<EmailExclusion[]> {
  const { data: rows, error } = await supabaseAdmin()
    .from("email_exclusions")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return toCamelArray<EmailExclusion>(rows || []);
}

export async function deleteEmailExclusion(id: string, userId: string): Promise<void> {
  const { error } = await supabaseAdmin()
    .from("email_exclusions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function createEmailSendLog(
  data: InsertEmailSendLog
): Promise<EmailSendLog> {
  const { data: row, error } = await supabaseAdmin()
    .from("email_send_log")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<EmailSendLog>(row);
}

export async function getEmailSendLog(
  userId: string,
  emailKey: string
): Promise<EmailSendLog | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("email_send_log")
    .select()
    .eq("user_id", userId)
    .eq("email_key", emailKey)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<EmailSendLog>(row) : undefined;
}

export async function claimEmailSendLogBatch(limit: number): Promise<EmailSendLog[]> {
  const { data: rows, error } = await supabaseAdmin().rpc("claim_email_send_log_batch", {
    claim_limit: limit,
  } as never);
  if (error) throw error;
  return toCamelArray<EmailSendLog>((rows as Record<string, unknown>[]) || []);
}

export async function updateEmailSendLogStatus(
  id: string,
  status: string,
  updates?: { error?: string; retryCount?: number; sentAt?: Date }
): Promise<EmailSendLog> {
  const setValues: Record<string, unknown> = { status };
  if (updates?.error !== undefined) setValues.error = updates.error;
  if (updates?.retryCount !== undefined) setValues.retryCount = updates.retryCount;
  if (updates?.sentAt !== undefined) setValues.sentAt = updates.sentAt;

  const { data: row, error } = await supabaseAdmin()
    .from("email_send_log")
    .update(toSnake(setValues))
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return toCamel<EmailSendLog>(row);
}
