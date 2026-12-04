import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { updateEntityEmbedding } from "../services/entityEmbedding";
import type { Activity, InsertActivity } from "../schema";

// REQUIRED RPC FUNCTIONS:
// - find_activity_dedup(p_user_id text, p_contact_id text, p_type text, p_subject text, p_occurred_at timestamptz) returns setof activities
//   Performs:
//     SELECT * FROM activities
//     WHERE user_id = p_user_id
//       AND contact_id = p_contact_id
//       AND COALESCE(data->>'type','') = p_type
//       AND COALESCE(data->>'subject','') = p_subject
//       AND date_trunc('second', occurred_at) = date_trunc('second', p_occurred_at)
//     LIMIT 1;
// - merge_activity(p_id text, p_patch jsonb, p_deal_id text, p_meeting_id text) returns activities
//   Performs:
//     UPDATE activities
//     SET data = data || p_patch,
//         deal_id = COALESCE(p_deal_id, deal_id),
//         meeting_id = COALESCE(p_meeting_id, meeting_id)
//     WHERE id = p_id
//     RETURNING *;

export async function createActivity(data: InsertActivity): Promise<Activity> {
  const activityData = (data.data ?? {}) as Record<string, unknown>;
  const type = (activityData.type as string) ?? "";
  const subject = (activityData.subject as string) ?? "";
  const occurredAt =
    data.occurredAt instanceof Date
      ? data.occurredAt
      : new Date(data.occurredAt ?? Date.now());

  const mergeInto = async (existingId: string): Promise<Activity> => {
    const cleanData: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(activityData)) {
      if (value !== null && value !== undefined) {
        cleanData[key] = value;
      }
    }
    const { data: row, error } = await supabaseAdmin().rpc("merge_activity", {
      p_id: existingId,
      p_patch: cleanData,
      p_deal_id: data.dealId ?? null,
      p_meeting_id: data.meetingId ?? null,
    } as never);
    if (error) throw error;
    const record = Array.isArray(row) ? row[0] : row;
    const result = toCamel<Activity>(record);
    await updateEntityEmbedding(
      "activities",
      result.id,
      "activity",
      result.data as Record<string, unknown>,
    );
    return result;
  };

  if (data.contactId) {
    const { data: existingRows, error: existingErr } = await supabaseAdmin().rpc(
      "find_activity_dedup",
      {
        p_user_id: data.userId,
        p_contact_id: data.contactId,
        p_type: type,
        p_subject: subject,
        p_occurred_at: occurredAt.toISOString(),
      },
    );
    if (existingErr) throw existingErr;
    const existing = Array.isArray(existingRows) ? existingRows[0] : existingRows;
    if (existing?.id) {
      return mergeInto(existing.id as string);
    }
  }

  const { data: inserted, error } = await supabaseAdmin()
    .from("activities")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();

  if (error) {
    const pgError = error as { code?: string };
    if (pgError.code === "23505" && data.contactId) {
      const { data: winnerRows, error: winnerErr } = await supabaseAdmin().rpc(
        "find_activity_dedup",
        {
          p_user_id: data.userId,
          p_contact_id: data.contactId,
          p_type: type,
          p_subject: subject,
          p_occurred_at: occurredAt.toISOString(),
        },
      );
      if (winnerErr) throw winnerErr;
      const winner = Array.isArray(winnerRows) ? winnerRows[0] : winnerRows;
      if (winner?.id) {
        return mergeInto(winner.id as string);
      }
    }
    throw error;
  }

  const result = toCamel<Activity>(inserted);
  await updateEntityEmbedding(
    "activities",
    result.id,
    "activity",
    result.data as Record<string, unknown>,
  );
  return result;
}

/** An activity as returned to read paths: no embedding vector or tsvector. */
export type TimelineActivity = Omit<Activity, "embedding" | "searchVector">;

/**
 * Drop the embedding vector (~1,500 floats) and the tsvector. Neither is useful
 * to a caller and together they push tool responses past client token limits.
 */
export function stripActivityVectors(activity: Activity): TimelineActivity {
  const { embedding: _embedding, searchVector: _searchVector, ...rest } = activity;
  return rest;
}

/**
 * Call processing logs one identical activity per attendee. Collapse activities
 * that share a meetingId + type + subject into the first occurrence (order kept)
 * and list every distinct contact id on `contactIds` when more than one merged.
 * Activities without a meetingId are returned untouched.
 */
export function collapseDuplicateActivities<T extends TimelineActivity>(
  activities: T[],
): Array<T & { contactIds?: string[] }> {
  const firstByKey = new Map<string, T & { contactIds?: string[] }>();
  const contactsByKey = new Map<string, Set<string>>();
  const mergedCount = new Map<string, number>();
  const out: Array<T & { contactIds?: string[] }> = [];
  for (const activity of activities) {
    if (!activity.meetingId) {
      out.push(activity);
      continue;
    }
    const data = (activity.data ?? {}) as Record<string, unknown>;
    const key = JSON.stringify([activity.meetingId, data.type ?? null, data.subject ?? null]);
    const contactId = (activity.contactId as string | null | undefined) ?? null;
    const first = firstByKey.get(key);
    if (!first) {
      const copy = { ...activity } as T & { contactIds?: string[] };
      firstByKey.set(key, copy);
      contactsByKey.set(key, new Set<string>(contactId ? [contactId] : []));
      mergedCount.set(key, 1);
      out.push(copy);
      continue;
    }
    mergedCount.set(key, (mergedCount.get(key) ?? 1) + 1);
    if (contactId) contactsByKey.get(key)?.add(contactId);
  }
  for (const [key, copy] of firstByKey) {
    if ((mergedCount.get(key) ?? 1) > 1) copy.contactIds = Array.from(contactsByKey.get(key) ?? []);
  }
  return out;
}

export async function getActivityTimeline(
  userId: string,
  filters?: { contactId?: string; dealId?: string; limit?: number },
): Promise<TimelineActivity[]> {
  let query = supabaseAdmin()
    .from("activities")
    .select("*")
    .eq("user_id", userId);

  if (filters?.contactId) {
    query = query.eq("contact_id", filters.contactId);
  }
  if (filters?.dealId) {
    query = query.eq("deal_id", filters.dealId);
  }

  const { data: rows, error } = await query
    .order("occurred_at", { ascending: false })
    .limit(filters?.limit ?? 50);

  if (error) throw error;
  return toCamelArray<Activity>(rows ?? []).map(stripActivityVectors);
}

export async function findActivityBySourceMessageKey(
  userId: string,
  sourceMessageKey: string,
): Promise<Activity | undefined> {
  const { data: rows, error } = await supabaseAdmin()
    .from("activities")
    .select("*")
    .eq("user_id", userId)
    .eq("data->>source_message_key", sourceMessageKey)
    .limit(1);
  if (error) throw error;
  const row = rows?.[0];
  return row ? toCamel<Activity>(row) : undefined;
}

export async function getRecentActivities(
  userId: string,
  days = 7,
): Promise<Activity[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const { data: rows, error } = await supabaseAdmin()
    .from("activities")
    .select("*")
    .eq("user_id", userId)
    .gte("occurred_at", since.toISOString())
    .order("occurred_at", { ascending: false })
    .limit(100);

  if (error) throw error;
  return toCamelArray<Activity>(rows ?? []);
}

/**
 * Email activities plus follow-up automation ledger entries, newest first.
 * Feeds follow-up queue selection, which needs both the conversation state and
 * what the automation already drafted or sent.
 */
export async function listFollowUpSourceActivities(
  userId: string,
  sinceDays = 120,
  limit = 2000,
): Promise<TimelineActivity[]> {
  const since = new Date(Date.now() - sinceDays * 86_400_000);
  const { data: rows, error } = await supabaseAdmin()
    .from("activities")
    .select("id,user_id,contact_id,deal_id,meeting_id,data,occurred_at,created_at")
    .eq("user_id", userId)
    .in("data->>type", ["email", "follow_up_automation"])
    .gte("occurred_at", since.toISOString())
    .order("occurred_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Activity>(rows ?? []).map(stripActivityVectors);
}
