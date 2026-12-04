import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { syncEmbeddingAsync } from "../services/embeddingSync";
import type { Company, InsertCompany } from "../schema";

// REQUIRED RPC FUNCTIONS:
// - merge_company_data(p_id text, p_user_id text, p_patch jsonb) returns companies
//   Performs: UPDATE companies SET data = data || p_patch, updated_at = NOW()
//   WHERE id = p_id AND user_id = p_user_id RETURNING *;
// - search_companies(p_user_id text, p_query text, p_limit int) returns setof companies
//   Performs ILIKE match on data->>'name', data->>'domain', data->>'industry'
//   WHERE user_id = p_user_id AND deleted_at IS NULL ORDER BY created_at DESC LIMIT p_limit;

export async function createCompany(data: InsertCompany): Promise<Company> {
  const { data: row, error } = await supabaseAdmin()
    .from("companies")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  const result = toCamel<Company>(row);
  syncEmbeddingAsync("companies", result.id, result.data as Record<string, unknown>);
  return result;
}

export async function getCompany(id: string, userId: string): Promise<Company | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("companies")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Company>(row) : undefined;
}

export async function updateCompany(
  id: string,
  userId: string,
  data: Partial<InsertCompany>,
): Promise<Company> {
  if (data.data && typeof data.data === "object") {
    const { data: row, error } = await supabaseAdmin().rpc("merge_company_data", {
      p_id: id,
      p_user_id: userId,
      p_patch: data.data,
    } as never);
    if (error) throw error;
    const record = Array.isArray(row) ? row[0] : row;
    const company = toCamel<Company>(record);
    syncEmbeddingAsync("companies", company.id, company.data as Record<string, unknown>);
    return company;
  }
  const patch = toSnake({ ...data, updatedAt: new Date() } as Record<string, unknown>);
  const { data: row, error } = await supabaseAdmin()
    .from("companies")
    .update(patch)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Company>(row);
}

/**
 * Soft-delete a company. Returns the deleted row, or undefined when the company
 * does not exist, belongs to another user, or was already deleted.
 *
 * Deliberately does NOT touch the deals and contacts pointing at it: deleting
 * an account should not silently delete its pipeline, and clearing their
 * company_id would destroy the link a restore needs. Callers should check
 * countCompanyDependents first -- see the delete_record tool.
 */
export async function deleteCompany(
  id: string,
  userId: string,
): Promise<Company | undefined> {
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin()
    .from("companies")
    .update({ deleted_at: now, updated_at: now })
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Company>(data) : undefined;
}

/**
 * Undo deleteCompany. Returns undefined when the company does not exist,
 * belongs to another user, or is not currently deleted.
 */
export async function restoreCompany(
  id: string,
  userId: string,
): Promise<Company | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("companies")
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .not("deleted_at", "is", null)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Company>(data) : undefined;
}

/** Soft-deleted companies, newest deletion first. Feeds the restore flow. */
export async function listDeletedCompanies(
  userId: string,
  limit = 25,
): Promise<Company[]> {
  const { data, error } = await supabaseAdmin()
    .from("companies")
    .select("*")
    .eq("user_id", userId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Company>(data ?? []);
}

/**
 * Count the live deals and contacts still attached to a company. Deleting a
 * company out from under an open pipeline leaves those records pointing at
 * something the user can no longer see, so the tool layer surfaces these counts
 * and asks for confirmation before going ahead.
 */
export async function countCompanyDependents(
  id: string,
  userId: string,
): Promise<{ deals: number; contacts: number }> {
  const [dealsResult, contactsResult] = await Promise.all([
    supabaseAdmin()
      .from("deals")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("company_id", id)
      .is("deleted_at", null),
    supabaseAdmin()
      .from("contacts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("company_id", id)
      .is("deleted_at", null),
  ]);
  if (dealsResult.error) throw dealsResult.error;
  if (contactsResult.error) throw contactsResult.error;
  return {
    deals: dealsResult.count ?? 0,
    contacts: contactsResult.count ?? 0,
  };
}

export async function searchCompanies(
  userId: string,
  query: string,
  limit = 20,
): Promise<Company[]> {
  const { data: rows, error } = await supabaseAdmin().rpc("search_companies", {
    p_user_id: userId,
    p_query: query,
    p_limit: limit,
  } as never);
  if (error) throw error;
  return toCamelArray<Company>((rows ?? []) as Record<string, unknown>[]);
}

export async function getCompanyByDomain(
  userId: string,
  domain: string,
): Promise<Company | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("companies")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .eq("data->>domain", domain)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Company>(row) : undefined;
}

export async function listCompanies(
  userId: string,
  limit = 50,
  offset = 0,
): Promise<Company[]> {
  const { data: rows, error } = await supabaseAdmin()
    .from("companies")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return toCamelArray<Company>((rows ?? []) as Record<string, unknown>[]);
}
