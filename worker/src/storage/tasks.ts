// REQUIRED RPC FUNCTIONS:
//   merge_task_data(task_id text, task_user_id text, merge_data jsonb,
//                   contact_id_val text, deal_id_val text, meeting_id_val text)
//     RETURNS SETOF tasks
//     Performs JSONB merge on tasks.data using `||` and updates scoped FK columns
//     via COALESCE. Required for updateTask (when data is a partial JSONB patch),
//     completeTask, snoozeTask, and dismissTask. Scoped by user_id.
//     Equivalent SQL:
//       UPDATE tasks
//       SET data = data || merge_data,
//           contact_id = COALESCE(contact_id_val, contact_id),
//           deal_id = COALESCE(deal_id_val, deal_id),
//           meeting_id = COALESCE(meeting_id_val, meeting_id),
//           updated_at = NOW()
//       WHERE id = task_id AND user_id = task_user_id
//       RETURNING *;

import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { ilikeContainsValue } from "./postgrestFilter";
import type { Task, InsertTask } from "../schema";

export async function createTask(data: InsertTask): Promise<Task> {
  const { data: row, error } = await supabaseAdmin()
    .from("tasks")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<Task>(row);
}

export async function getTask(id: string, userId: string): Promise<Task | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("tasks")
    .select()
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Task>(row) : undefined;
}

export async function updateTask(
  id: string,
  userId: string,
  data: Partial<InsertTask>
): Promise<Task> {
  if (data.data && typeof data.data === "object") {
    const { data: rows, error } = await supabaseAdmin().rpc("merge_task_data", {
      task_id: id,
      task_user_id: userId,
      merge_data: data.data,
      contact_id_val: data.contactId ?? null,
      deal_id_val: data.dealId ?? null,
      meeting_id_val: data.meetingId ?? null,
    } as never);
    if (error) throw error;
    const list = (rows as Record<string, unknown>[]) || [];
    return toCamel<Task>(list[0]);
  }

  const payload = toSnake<Record<string, unknown>>({
    ...(data as Record<string, unknown>),
    updatedAt: new Date(),
  });
  const { data: row, error } = await supabaseAdmin()
    .from("tasks")
    .update(payload as never)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Task>(row);
}

export async function completeTask(id: string, userId: string): Promise<Task> {
  const mergeData = {
    status: "completed",
    completed_at: new Date().toISOString(),
  };
  const { data: rows, error } = await supabaseAdmin().rpc("merge_task_data", {
    task_id: id,
    task_user_id: userId,
    merge_data: mergeData,
    contact_id_val: null,
    deal_id_val: null,
    meeting_id_val: null,
  } as never);
  if (error) throw error;
  const list = (rows as Record<string, unknown>[]) || [];
  return toCamel<Task>(list[0]);
}

export async function snoozeTask(id: string, userId: string, until: string): Promise<Task> {
  const mergeData = {
    status: "snoozed",
    snoozed_until: until,
  };
  const { data: rows, error } = await supabaseAdmin().rpc("merge_task_data", {
    task_id: id,
    task_user_id: userId,
    merge_data: mergeData,
    contact_id_val: null,
    deal_id_val: null,
    meeting_id_val: null,
  } as never);
  if (error) throw error;
  const list = (rows as Record<string, unknown>[]) || [];
  return toCamel<Task>(list[0]);
}

export async function dismissTask(id: string, userId: string): Promise<Task> {
  const mergeData = { status: "dismissed" };
  const { data: rows, error } = await supabaseAdmin().rpc("merge_task_data", {
    task_id: id,
    task_user_id: userId,
    merge_data: mergeData,
    contact_id_val: null,
    deal_id_val: null,
    meeting_id_val: null,
  } as never);
  if (error) throw error;
  const list = (rows as Record<string, unknown>[]) || [];
  return toCamel<Task>(list[0]);
}

export async function searchTasks(
  userId: string,
  query: string,
  limit: number = 20
): Promise<Task[]> {
  const pattern = ilikeContainsValue(query);
  const { data: rows, error } = await supabaseAdmin()
    .from("tasks")
    .select()
    .eq("user_id", userId)
    .is("deleted_at", null)
    .or(`data->>description.ilike.${pattern},data->>title.ilike.${pattern}`)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Task>((rows as Record<string, unknown>[]) || []);
}

export async function listTasks(
  userId: string,
  filters?: { status?: string; contactId?: string; dealId?: string; meetingId?: string; limit?: number }
): Promise<Task[]> {
  let query = supabaseAdmin()
    .from("tasks")
    .select()
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("data->>due_date", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(filters?.limit ?? 50);

  if (filters?.status) {
    query = query.eq("data->>status", filters.status);
  }
  if (filters?.contactId) {
    query = query.eq("contact_id", filters.contactId);
  }
  if (filters?.dealId) {
    query = query.eq("deal_id", filters.dealId);
  }
  if (filters?.meetingId) {
    query = query.eq("meeting_id", filters.meetingId);
  }

  const { data: rows, error } = await query;
  if (error) throw error;
  return toCamelArray<Task>((rows as Record<string, unknown>[]) || []);
}

export async function getOverdueTasks(userId: string): Promise<Task[]> {
  const today = new Date().toISOString().split("T")[0];
  const { data: rows, error } = await supabaseAdmin()
    .from("tasks")
    .select()
    .eq("user_id", userId)
    .is("deleted_at", null)
    .eq("data->>status", "pending")
    .lt("data->>due_date", today)
    .order("data->>due_date", { ascending: true });
  if (error) throw error;
  return toCamelArray<Task>((rows as Record<string, unknown>[]) || []);
}
