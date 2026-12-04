import { supabaseAdmin } from "../db";
import { toCamel, toSnake } from "../mapper";
import type {
  User,
  UpsertUser,
  UserProfile,
  InsertUserProfile,
} from "../schema";

export async function getUser(id: string): Promise<User | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("users")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<User>(data) : undefined;
}

export async function upsertUser(user: UpsertUser): Promise<User> {
  const payload = toSnake<Record<string, unknown>>({
    ...user,
    updatedAt: new Date().toISOString(),
  });
  const { data, error } = await supabaseAdmin()
    .from("users")
    .upsert(payload as never, { onConflict: "id" })
    .select()
    .single();
  if (error) throw error;
  return toCamel<User>(data);
}

export async function updateUser(
  id: string,
  data: Partial<UpsertUser>,
): Promise<User> {
  const payload = toSnake<Record<string, unknown>>({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  const { data: result, error } = await supabaseAdmin()
    .from("users")
    .update(payload as never)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return toCamel<User>(result);
}

export async function createUserProfile(
  data: InsertUserProfile,
): Promise<UserProfile> {
  const payload = toSnake<Record<string, unknown>>(data);
  const { data: result, error } = await supabaseAdmin()
    .from("user_profiles")
    .insert(payload as never)
    .select()
    .single();
  if (error) throw error;
  return toCamel<UserProfile>(result);
}

export async function getUserProfile(
  userId: string,
): Promise<UserProfile | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("user_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (data) return toCamel<UserProfile>(data);

  try {
    const { data: created, error: insertError } = await supabaseAdmin()
      .from("user_profiles")
      .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true })
      .select()
      .maybeSingle();
    if (insertError) return undefined;
    return created ? toCamel<UserProfile>(created) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Read a profile row without the legacy read-through creation side effect.
 *
 * Callers that are rendering or aggregating existing data should use this
 * variant so a missing profile remains missing and the request cannot create
 * a partially initialized row.
 */
export async function getExistingUserProfile(
  userId: string,
): Promise<UserProfile | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("user_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<UserProfile>(data) : undefined;
}

export async function updateUserProfile(
  userId: string,
  data: Partial<InsertUserProfile>,
): Promise<UserProfile> {
  const updatePayload = toSnake<Record<string, unknown>>({
    ...data,
    updatedAt: new Date().toISOString(),
  });

  const { data: existing, error: updateError } = await supabaseAdmin()
    .from("user_profiles")
    .update(updatePayload)
    .eq("user_id", userId)
    .select()
    .maybeSingle();
  if (updateError) throw updateError;
  if (existing) return toCamel<UserProfile>(existing);

  const upsertPayload = toSnake<Record<string, unknown>>({
    userId,
    ...data,
    updatedAt: new Date().toISOString(),
  });
  const { data: created, error: upsertError } = await supabaseAdmin()
    .from("user_profiles")
    .upsert(upsertPayload as never, { onConflict: "user_id" })
    .select()
    .single();
  if (upsertError) throw upsertError;
  return toCamel<UserProfile>(created);
}

function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Merge JSON preferences recursively so independently scheduled capability
 * lanes retain their provider inventories. Arrays intentionally replace, while
 * object leaves are merged. The compare-and-swap retry prevents concurrent
 * Cowork sessions from silently clobbering each other's full JSONB document.
 */
export function mergeScheduledTaskPreferencePatch(
  current: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...current };
  for (const [key, patchValue] of Object.entries(patch)) {
    const currentValue = merged[key];
    merged[key] = isJsonRecord(currentValue) && isJsonRecord(patchValue)
      ? mergeScheduledTaskPreferencePatch(currentValue, patchValue)
      : patchValue;
  }
  return merged;
}

export async function mergeScheduledTaskPreferences(
  userId: string,
  patch: Record<string, unknown>,
): Promise<UserProfile> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: rawCurrent, error: readError } = await supabaseAdmin()
      .from("user_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (readError) throw readError;

    if (!rawCurrent) {
      const { data: created, error: createError } = await supabaseAdmin()
        .from("user_profiles")
        .upsert({
          user_id: userId,
          scheduled_task_preferences: patch,
          updated_at: new Date().toISOString(),
        } as never, { onConflict: "user_id", ignoreDuplicates: true })
        .select()
        .maybeSingle();
      if (createError) throw createError;
      if (created) return toCamel<UserProfile>(created);
      continue;
    }

    const current = rawCurrent as Record<string, unknown>;
    const existing = isJsonRecord(current.scheduled_task_preferences)
      ? current.scheduled_task_preferences
      : {};
    const merged = mergeScheduledTaskPreferencePatch(existing, patch);
    const updatedAt = typeof current.updated_at === "string" ? current.updated_at : null;
    const now = new Date().toISOString();
    let updateQuery = supabaseAdmin()
      .from("user_profiles")
      .update({ scheduled_task_preferences: merged, updated_at: now } as never)
      .eq("user_id", userId);
    updateQuery = updatedAt
      ? updateQuery.eq("updated_at", updatedAt)
      : updateQuery.is("updated_at", null);
    const { data: updated, error: updateError } = await updateQuery.select().maybeSingle();
    if (updateError) throw updateError;
    if (updated) return toCamel<UserProfile>(updated);
  }
  throw new Error("Unable to merge scheduled task preferences after concurrent updates; retry the request");
}
