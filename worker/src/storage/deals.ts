// REQUIRED RPC FUNCTIONS:
//   get_pipeline_summary(p_user_id uuid, p_product_key text DEFAULT NULL)
//     RETURNS TABLE(stage text, count bigint, total_value numeric)
//     - Aggregates data->>'stage', COUNT(*), SUM((data->>'value')::numeric)
//       FROM deals WHERE user_id = p_user_id AND deleted_at IS NULL
//         AND data->>'stage' NOT IN ('closed_won','closed_lost')
//         AND (p_product_key IS NULL OR data->>'product_key' = p_product_key)
//       GROUP BY data->>'stage' ORDER BY data->>'stage';
//   update_deal_jsonb_merge(p_id uuid, p_user_id uuid, p_patch jsonb, p_company_id uuid DEFAULT NULL)
//     RETURNS SETOF deals
//     - UPDATE deals SET data = data || p_patch,
//         company_id = COALESCE(p_company_id, company_id),
//         updated_at = NOW()
//       WHERE id = p_id AND user_id = p_user_id RETURNING *;
//   close_deal_jsonb(p_id uuid, p_user_id uuid, p_patch jsonb)
//     RETURNS SETOF deals
//     - UPDATE deals SET data = data || p_patch, updated_at = NOW()
//       WHERE id = p_id AND user_id = p_user_id RETURNING *;
//   soft_delete_deal(p_id text, p_user_id text)
//     RETURNS jsonb -- { deal, cascaded_task_ids } or NULL when not deletable
//     - Stamps deleted_at on the deal AND on every non-deleted task linked to
//       it, in one transaction.
//   restore_deal(p_id text, p_user_id text)
//     RETURNS jsonb -- { deal, restored_task_ids } or NULL when not restorable
//     - Inverse of soft_delete_deal; only un-deletes tasks carrying the deal's
//       exact deleted_at, so independently-deleted tasks stay deleted.
//     Both defined in supabase/migrations/..._032_record_soft_delete.sql.

import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { ilikeContainsValue } from "./postgrestFilter";
import { assertOwnedRow } from "./ownership";
import { syncEmbeddingAsync } from "../services/embeddingSync";
import type {
  Deal,
  InsertDeal,
  DealContact,
  InsertDealContact,
  Contact,
} from "../schema";
import { isClosedStage } from "../services/dealStage";

export async function createDeal(data: InsertDeal): Promise<Deal> {
  const payload = toSnake<Record<string, unknown>>(data as Record<string, unknown>);
  const { data: result, error } = await supabaseAdmin()
    .from("deals")
    .insert(payload as never)
    .select()
    .single();
  if (error) throw error;
  const deal = toCamel<Deal>(result);
  syncEmbeddingAsync("deals", deal.id, deal.data as Record<string, unknown>);
  return deal;
}

export async function getDeal(id: string, userId: string): Promise<Deal | undefined> {
  const { data, error } = await supabaseAdmin()
    .from("deals")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data ? toCamel<Deal>(data) : undefined;
}

export async function updateDeal(
  id: string,
  userId: string,
  data: Partial<InsertDeal>,
): Promise<Deal> {
  if (data.data && typeof data.data === "object") {
    const { data: rpcResult, error: rpcError } = await supabaseAdmin().rpc(
      "update_deal_jsonb_merge",
      {
        p_id: id,
        p_user_id: userId,
        p_patch: data.data,
        p_company_id: data.companyId ?? null,
      } as never,
    );
    if (rpcError) throw rpcError;
    const row = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
    const deal = toCamel<Deal>(row);
    syncEmbeddingAsync("deals", deal.id, deal.data as Record<string, unknown>);
    return deal;
  }

  const payload = toSnake<Record<string, unknown>>({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  const { data: result, error } = await supabaseAdmin()
    .from("deals")
    .update(payload as never)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Deal>(result);
}

export async function closeDeal(
  id: string,
  userId: string,
  won: boolean,
  reason?: string,
): Promise<Deal> {
  const stage = won ? "closed_won" : "closed_lost";
  const closeData: Record<string, unknown> = {
    stage,
    closed_at: new Date().toISOString(),
    ...(reason ? { closed_reason: reason } : {}),
  };
  const { data: rpcResult, error } = await supabaseAdmin().rpc("close_deal_jsonb", {
    p_id: id,
    p_user_id: userId,
    p_patch: closeData,
  } as never);
  if (error) throw error;
  const row = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
  const deal = toCamel<Deal>(row);
  syncEmbeddingAsync("deals", deal.id, deal.data as Record<string, unknown>);
  return deal;
}

export interface DealDeletion {
  deal: Deal;
  /** Tasks retired alongside the deal, so nothing keeps chasing it. */
  cascadedTaskIds: string[];
}

export interface DealRestoration {
  deal: Deal;
  /** Tasks brought back; excludes any the user had deleted on their own. */
  restoredTaskIds: string[];
}

/**
 * Soft-delete a deal: stamp deleted_at so every read path (list, search,
 * pipeline summary, hybrid search) stops returning it, while the row, its
 * embedding and its activity history survive for a later restore.
 *
 * The task cascade and the deal update share one transaction inside the RPC --
 * see the migration for why. Returns undefined when the deal does not exist,
 * belongs to another user, or is already deleted; callers turn that into a
 * "not found" rather than reporting a delete that never happened.
 */
export async function deleteDeal(
  id: string,
  userId: string,
): Promise<DealDeletion | undefined> {
  const { data, error } = await supabaseAdmin().rpc("soft_delete_deal", {
    p_id: id,
    p_user_id: userId,
  } as never);
  if (error) throw error;
  if (!data) return undefined;

  const result = data as { deal: Record<string, unknown>; cascaded_task_ids: string[] };
  return {
    deal: toCamel<Deal>(result.deal),
    cascadedTaskIds: result.cascaded_task_ids ?? [],
  };
}

/**
 * Undo deleteDeal. Returns undefined when the deal does not exist, belongs to
 * another user, or is not currently deleted.
 */
export async function restoreDeal(
  id: string,
  userId: string,
): Promise<DealRestoration | undefined> {
  const { data, error } = await supabaseAdmin().rpc("restore_deal", {
    p_id: id,
    p_user_id: userId,
  } as never);
  if (error) throw error;
  if (!data) return undefined;

  const result = data as { deal: Record<string, unknown>; restored_task_ids: string[] };
  return {
    deal: toCamel<Deal>(result.deal),
    restoredTaskIds: result.restored_task_ids ?? [],
  };
}

/**
 * Deals currently in the soft-deleted state, newest deletion first.
 *
 * Restore needs this: once a deal is deleted, getDeal and searchDeals both
 * filter it out, so without this listing the user would have to already know
 * the UUID of a record they can no longer see.
 */
export async function listDeletedDeals(userId: string, limit = 25): Promise<Deal[]> {
  const { data, error } = await supabaseAdmin()
    .from("deals")
    .select("*")
    .eq("user_id", userId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Deal>(data ?? []);
}

export async function searchDeals(
  userId: string,
  query: string,
  limit = 20,
): Promise<Deal[]> {
  const like = ilikeContainsValue(query);
  const { data, error } = await supabaseAdmin()
    .from("deals")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .or(`data->>name.ilike.${like},data->>notes.ilike.${like}`)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toCamelArray<Deal>(data ?? []);
}

export async function listDeals(
  userId: string,
  filters?: {
    stage?: string;
    companyId?: string;
    productKey?: string;
    limit?: number;
    offset?: number;
  },
): Promise<Deal[]> {
  let query = supabaseAdmin()
    .from("deals")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null);

  if (filters?.stage) {
    query = query.eq("data->>stage", filters.stage);
  }
  if (filters?.companyId) {
    query = query.eq("company_id", filters.companyId);
  }
  if (filters?.productKey) {
    query = query.eq("data->>product_key", filters.productKey);
  }

  const limit = filters?.limit ?? 50;
  const offset = filters?.offset ?? 0;
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return toCamelArray<Deal>(data ?? []);
}

export async function getPipelineSummary(
  userId: string,
  productKey?: string,
): Promise<{ stage: string; count: number; totalValue: string }[]> {
  const { data, error } = await supabaseAdmin().rpc("get_pipeline_summary", {
    p_user_id: userId,
    p_product_key: productKey ?? null,
  } as never);
  if (error) throw error;
  const rows = (data ?? []) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    stage: String(row.stage ?? ""),
    count: Number(row.count ?? 0),
    totalValue: String(row.total_value ?? "0"),
  }));
}

export async function addContactToDeal(
  data: InsertDealContact,
  userId: string,
): Promise<DealContact> {
  await assertOwnedRow("contacts", data.contactId, userId, "Contact");
  await assertOwnedRow("deals", data.dealId, userId, "Deal");
  const payload = toSnake<Record<string, unknown>>(data as Record<string, unknown>);
  const { data: result, error } = await supabaseAdmin()
    .from("deal_contacts")
    .upsert(payload as never, { onConflict: "deal_id,contact_id", ignoreDuplicates: true })
    .select()
    .maybeSingle();
  if (error) throw error;
  if (result) return toCamel<DealContact>(result);

  const { data: existing, error: fetchError } = await supabaseAdmin()
    .from("deal_contacts")
    .select("*")
    .eq("deal_id", (payload as { deal_id: string }).deal_id)
    .eq("contact_id", (payload as { contact_id: string }).contact_id)
    .single();
  if (fetchError) throw fetchError;
  return toCamel<DealContact>(existing);
}

export async function removeContactFromDeal(
  dealId: string,
  contactId: string,
  userId: string,
): Promise<void> {
  await assertOwnedRow("deals", dealId, userId, "Deal");
  const { error } = await supabaseAdmin()
    .from("deal_contacts")
    .delete()
    .eq("deal_id", dealId)
    .eq("contact_id", contactId);
  if (error) throw error;
}

export async function getDealContacts(dealId: string, userId: string): Promise<Contact[]> {
  const { data, error } = await supabaseAdmin()
    .from("deal_contacts")
    .select("contact:contacts(*)")
    .eq("deal_id", dealId);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Array<{ contact: Record<string, unknown> | null }>;
  return rows
    .map((r) => r.contact)
    .filter((c): c is Record<string, unknown> => c !== null && c.deleted_at == null && c.user_id === userId)
    .map((c) => toCamel<Contact>(c));
}

/**
 * Ids of the contact's open (not closed_won / closed_lost, not deleted) deals,
 * via the deal_contacts roster. Used to auto-link emails to the one deal a
 * contact is working.
 */
export async function getOpenDealIdsForContact(
  contactId: string,
  userId: string,
): Promise<string[]> {
  const { data, error } = await supabaseAdmin()
    .from("deal_contacts")
    .select("deal:deals!inner(id, user_id, deleted_at, data)")
    .eq("contact_id", contactId);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Array<{
    deal: { id: string; user_id: string; deleted_at: string | null; data: Record<string, unknown> | null } | null;
  }>;
  return rows
    .map((r) => r.deal)
    .filter((d): d is NonNullable<typeof d> => d !== null)
    .filter((d) => d.user_id === userId && d.deleted_at == null)
    .filter((d) => !isClosedStage(d.data?.stage))
    .map((d) => d.id);
}

/** Moves a deal's last_activity_at forward only; never backwards. */
export async function advanceDealLastActivity(
  id: string,
  userId: string,
  occurredAt: Date,
): Promise<void> {
  const timestamp = occurredAt.toISOString();
  const { error } = await supabaseAdmin()
    .from("deals")
    .update({ last_activity_at: timestamp, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .or(`last_activity_at.is.null,last_activity_at.lt.${timestamp}`);
  if (error) throw error;
}
