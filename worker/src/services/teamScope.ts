/**
 * Team scope resolver: the single choke point that turns an authenticated
 * (userId, teamId, role) into the set of member user-ids a request is allowed
 * to touch.
 *
 *   - `selfScope(userId)` -> [userId]: what every member-facing tool uses.
 *   - `teamScope(teamId, role)` -> active member user-ids of the team. Throws
 *     unless role === "admin", so member callers can never widen their scope.
 *
 * The member-id list returned by `teamScope` is derived server-side from the
 * authenticated teamId. It is NEVER accepted from the model, the client, or a
 * tool argument. Cross-member storage calls pass this set as `user_id IN (...)`.
 */
import { supabaseAdmin } from "../db";

/**
 * The caller's own scope: exactly themselves. Used by all member tools so a
 * member's queries stay byte-for-byte identical to the single-user world.
 */
export function selfScope(userId: string): string[] {
  return [userId];
}

/**
 * The active member user-ids of `teamId`. Admin-only: throws for any other
 * role so a member can never escalate to a team-wide read. Reads the
 * `team_members` rows created in Block A (status = 'active').
 */
export async function teamScope(teamId: string, role: string): Promise<string[]> {
  if (role !== "admin") {
    throw new Error("teamScope is admin-only");
  }
  const { data, error } = await supabaseAdmin()
    .from("team_members")
    .select("user_id")
    .eq("team_id", teamId)
    .eq("status", "active")
    .not("user_id", "is", null);
  if (error) throw error;
  return ((data ?? []) as { user_id: string | null }[])
    .map((row) => row.user_id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
}
