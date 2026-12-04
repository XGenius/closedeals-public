/**
 * Revenue summary for the `closedeals://state` MCP resource and the reports.
 *
 * Backed by the Supabase RPC `get_revenue_summary(p_user_id)`, which
 * aggregates MRR from `companies.data->>'mrr'` (for companies that carry a
 * payment-system customer id) and counts recent churn and expansion
 * notifications over the last 30 days.
 */
import { supabaseAdmin } from "../db";

export interface RevenueSummary {
  totalMrr: number;
  payingCustomers: number;
  recentChurnEvents: number;
  recentExpansionEvents: number;
}

interface RevenueSummaryRow {
  total_mrr: number | string | null;
  paying_customers: number | string | null;
  churn_events: number | string | null;
  expansion_events: number | string | null;
}

/** Throws on RPC error so callers can decide whether to swallow it. */
export async function getRevenueSummary(userId: string): Promise<RevenueSummary> {
  const { data, error } = await supabaseAdmin().rpc("get_revenue_summary", {
    p_user_id: userId,
  });

  if (error) throw error;

  const row = (Array.isArray(data) ? data[0] : data) as RevenueSummaryRow | null;

  return {
    totalMrr: parseFloat(String(row?.total_mrr ?? "0")),
    payingCustomers: parseInt(String(row?.paying_customers ?? "0"), 10),
    recentChurnEvents: parseInt(String(row?.churn_events ?? "0"), 10),
    recentExpansionEvents: parseInt(String(row?.expansion_events ?? "0"), 10),
  };
}
