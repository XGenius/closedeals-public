/**
 * MCP usage tracking + soft monthly fair-use cap.
 *
 * Every MCP `tools/call` records one increment in `mcp_tool_usage` (per user,
 * per calendar month, per tool) and is checked against a generous soft cap. The
 * counts exist primarily for usage statistics; the cap is a policy guardrail
 * that is effectively never reached (a human-driven user exhausts their Claude
 * usage long before 100k tool calls), so all of this is intentionally cheap and
 * fail-open: a tracking error must never break a working connector.
 *
 * Both database functions are service-role-only SECURITY DEFINER RPCs defined in
 * migration 030; the Worker always calls them via the service-role client.
 */
import { supabaseAdmin } from "../db";

/** Generous soft fair-use ceiling: tool calls per user per calendar month. */
export const MCP_MONTHLY_CAP = 100_000;

/** Postgres varchar(128) bound on tool_name; truncate defensively before write. */
const MAX_TOOL_NAME_LEN = 128;

export interface McpRecordResult {
  /** The caller's month-to-date total AFTER this call (or current total if blocked). */
  monthTotal: number;
  /** False only when the soft monthly cap is already reached (row not incremented). */
  allowed: boolean;
}

/**
 * Atomically record one `tools/call` and check the soft monthly cap.
 * Returns `{ allowed: false }` when the user is already at/over the cap (the
 * call is not counted in that case). Throws on a database error so the caller
 * can decide to fail open.
 */
export async function recordMcpToolCall(
  userId: string,
  toolName: string,
): Promise<McpRecordResult> {
  const { data, error } = await supabaseAdmin().rpc("record_mcp_tool_call", {
    p_user_id: userId,
    p_tool_name: (toolName || "unknown").slice(0, MAX_TOOL_NAME_LEN),
    p_cap: MCP_MONTHLY_CAP,
  });
  if (error) throw error;

  // `returns table(...)` surfaces as a single-row array via PostgREST.
  const row = (Array.isArray(data) ? data[0] : data) as
    | { month_total?: number | string; allowed?: boolean }
    | null
    | undefined;

  return {
    monthTotal: Number(row?.month_total ?? 0),
    // Default to allowed when the shape is unexpected: never block on ambiguity.
    allowed: row?.allowed !== false,
  };
}

/**
 * Current calendar-month total tool calls for a user, for the Billing display.
 * Throws on a database error; callers treat the count as display-only and may
 * fall back to 0.
 */
export async function getMcpMonthTotal(userId: string): Promise<number> {
  const { data, error } = await supabaseAdmin().rpc("mcp_month_total", {
    p_user_id: userId,
  });
  if (error) throw error;
  return Number(data ?? 0);
}
