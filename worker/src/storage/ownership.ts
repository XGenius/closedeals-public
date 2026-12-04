import { supabaseAdmin } from "../db";

/** Throws "<Label> <id> not found" unless the row exists and belongs to userId. */
export async function assertOwnedRow(
  table: "contacts" | "deals" | "meetings",
  id: string,
  userId: string,
  label: "Contact" | "Deal" | "Meeting",
): Promise<void> {
  const { data, error } = await supabaseAdmin()
    .from(table)
    .select("id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error(`${label} ${id} not found`);
}
