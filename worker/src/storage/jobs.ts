// REQUIRED RPC FUNCTIONS:
//   claim_queued_jobs(job_type text, claim_limit int) RETURNS SETOF jobs
//     Atomically claims queued jobs of the given type, flipping their status
//     from 'queued' to 'started' and stamping started_at / updated_at. Must use
//     SELECT ... FOR UPDATE SKIP LOCKED to prevent worker race conditions.
//     Equivalent SQL:
//       UPDATE jobs
//       SET status = 'started', started_at = NOW(), updated_at = NOW()
//       WHERE id IN (
//         SELECT id FROM jobs
//         WHERE status = 'queued' AND type = job_type
//         ORDER BY created_at
//         LIMIT claim_limit
//         FOR UPDATE SKIP LOCKED
//       )
//       RETURNING *;

import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import type { Job, InsertJob } from "../schema";

export async function createJob(data: InsertJob): Promise<Job> {
  const { data: row, error } = await supabaseAdmin()
    .from("jobs")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<Job>(row);
}

export async function getJob(id: string): Promise<Job | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("jobs")
    .select()
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Job>(row) : undefined;
}

export async function updateJob(id: string, data: Partial<InsertJob>): Promise<Job> {
  const payload = toSnake<Record<string, unknown>>({
    ...(data as Record<string, unknown>),
    updatedAt: new Date(),
  });
  const { data: row, error } = await supabaseAdmin()
    .from("jobs")
    .update(payload as never)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Job>(row);
}

export async function listJobs(
  userId: string,
  filters?: { type?: string; status?: string; limit?: number }
): Promise<Job[]> {
  let query = supabaseAdmin()
    .from("jobs")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(filters?.limit || 50);

  if (filters?.type) {
    query = query.eq("type", filters.type);
  }
  if (filters?.status) {
    query = query.eq("status", filters.status as never);
  }

  const { data: rows, error } = await query;
  if (error) throw error;
  return toCamelArray<Job>(rows || []);
}

export async function claimQueuedJobs(type: string, limit: number = 10): Promise<Job[]> {
  const { data: rows, error } = await supabaseAdmin().rpc("claim_queued_jobs", {
    job_type: type,
    claim_limit: limit,
  } as never);
  if (error) throw error;
  return toCamelArray<Job>((rows as Record<string, unknown>[]) || []);
}
