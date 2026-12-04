import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { syncEmbeddingAsync } from "../services/embeddingSync";
import type { Contact, InsertContact } from "../schema";

// REQUIRED RPC FUNCTIONS:
//   merge_contact_data(p_id text, p_user_id text, p_data jsonb, p_company_id text)
//     RETURNS SETOF contacts
//     Performs JSONB merge: data = data || p_data, updates company_id if non-null, sets updated_at = now().
//     Scoped to WHERE id = p_id AND user_id = p_user_id.

export async function createContact(data: InsertContact): Promise<Contact> {
  const payload = toSnake<Record<string, unknown>>(data as Record<string, unknown>);
  const { data: result, error } = await supabaseAdmin()
    .from("contacts")
    .insert(payload as never)
    .select()
    .single();
  if (error) throw error;
  const contact = toCamel<Contact>(result);
  syncEmbeddingAsync("contacts", contact.id, contact.data as Record<string, unknown>);
  return contact;
}

export async function getContact(id: string, userId: string): Promise<Contact | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("contacts")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Contact>(data) : undefined;
}

export async function updateContact(
  id: string,
  userId: string,
  data: Partial<InsertContact>,
): Promise<Contact> {
  if (data.data && typeof data.data === "object") {
    const { data: rpcResult, error: rpcError } = await supabaseAdmin().rpc("merge_contact_data", {
      p_id: id,
      p_user_id: userId,
      p_data: data.data,
      p_company_id: data.companyId ?? null,
    } as never);
    if (rpcError) throw rpcError;
    const row = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
    const contact = toCamel<Contact>(row as Record<string, unknown>);
    syncEmbeddingAsync("contacts", contact.id, contact.data as Record<string, unknown>);
    return contact;
  }

  const payload = toSnake<Record<string, unknown>>({
    ...(data as Record<string, unknown>),
    updatedAt: new Date().toISOString(),
  });
  const { data: result, error } = await supabaseAdmin()
    .from("contacts")
    .update(payload as never)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Contact>(result);
}

/** Move contact freshness forward atomically; historical imports cannot regress it. */
export async function advanceContactLastActivity(
  id: string,
  userId: string,
  occurredAt: Date,
): Promise<void> {
  const timestamp = occurredAt.toISOString();
  const update = { last_activity_at: timestamp, updated_at: new Date().toISOString() };

  // One conditional database update is monotonic under concurrent imports:
  // Postgres evaluates either a null field or an older value at write time.
  const { error } = await supabaseAdmin()
    .from("contacts")
    .update(update)
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .or(`last_activity_at.is.null,last_activity_at.lt.${timestamp}`);
  if (error) throw error;
}

/**
 * Soft-delete a contact. Every read path filters `deleted_at IS NULL`, and
 * getDealContacts drops deleted contacts from a deal's roster, so the contact
 * disappears from view while staying restorable.
 *
 * Returns the deleted row, or undefined when the contact does not exist,
 * belongs to another user, or was already deleted. mergeContacts calls this to
 * retire the duplicate it folded away and ignores the return value.
 */
export async function deleteContact(
  id: string,
  userId: string,
): Promise<Contact | undefined> {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin()
    .from("contacts")
    .update({ deleted_at: now, updated_at: now })
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Contact>(data) : undefined;
}

/**
 * Undo deleteContact. Returns undefined when the contact does not exist,
 * belongs to another user, or is not currently deleted.
 */
export async function restoreContact(
  id: string,
  userId: string,
): Promise<Contact | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("contacts")
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .not("deleted_at", "is", null)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Contact>(data) : undefined;
}

/** Soft-deleted contacts, newest deletion first. Feeds the restore flow. */
export async function listDeletedContacts(
  userId: string,
  limit = 25,
): Promise<Contact[]> {
  const { data, error } = await supabaseAdmin()
    .from("contacts")
    .select("*")
    .eq("user_id", userId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Contact>(data ?? []);
}

export async function searchContacts(
  userId: string,
  query: string,
  limit = 20,
): Promise<Contact[]> {
  const { data, error } = await supabaseAdmin()
    .from("contacts")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .textSearch("search_vector", query)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Contact>((data ?? []) as Record<string, unknown>[]);
}

export async function listContacts(
  userId: string,
  filters?: { companyId?: string; lifecycleStage?: string; limit?: number; offset?: number },
): Promise<Contact[]> {
  let builder = supabaseAdmin()
    .from("contacts")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null);

  if (filters?.companyId) {
    builder = builder.eq("company_id", filters.companyId);
  }
  if (filters?.lifecycleStage) {
    builder = builder.filter("data->>lifecycle_stage", "eq", filters.lifecycleStage);
  }

  const limit = filters?.limit ?? 50;
  const offset = filters?.offset ?? 0;

  const { data, error } = await builder
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return toCamelArray<Contact>((data ?? []) as Record<string, unknown>[]);
}

export async function findContactByEmail(
  email: string,
  userId: string,
): Promise<Contact | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("contacts")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .ilike("data->>email", email)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Contact>(data) : undefined;
}
