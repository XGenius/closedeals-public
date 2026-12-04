import { z } from "zod";
import { supabaseAdmin } from "../db";

// ============================================================================
// TEAMS (public edition)
//
// Every account owns one solo team and is its only member. The team_id column
// stays in the schema so data keeps one scoping key, but nothing in this edition
// invites, adds or removes a member, and no database policy depends on it.
// ============================================================================

export interface Team {
  [key: string]: unknown;
  id: string;
  ownerUserId: string;
  name: string | null;
  plan: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export const insertTeamSchema = z.object({
  ownerUserId: z.string(),
  name: z.string().nullish(),
  plan: z.string().optional(),
});

export type InsertTeam = z.infer<typeof insertTeamSchema>;

export interface TeamMember {
  [key: string]: unknown;
  id: string;
  teamId: string;
  userId: string | null;
  role: string;
  status: string;
  invitedEmail: string | null;
  joinedAt: string | null;
}

export const insertTeamMemberSchema = z.object({
  teamId: z.string(),
  userId: z.string().nullish(),
  role: z.string().optional(),
  status: z.string().optional(),
  invitedEmail: z.string().nullish(),
  joinedAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertTeamMember = z.infer<typeof insertTeamMemberSchema>;

/** The caller's single active membership row, or null if they have none. */
export async function getActiveMembershipForUser(
  userId: string,
): Promise<{ team_id: string; role: string } | null> {
  const { data, error } = await supabaseAdmin()
    .from("team_members")
    .select("team_id, role")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw error;
  return (data as { team_id: string; role: string } | null) ?? null;
}

/**
 * Create the user's solo team plus one active admin membership. Tolerates a
 * concurrent create: a unique-violation on the membership means another
 * request already provisioned the account.
 */
export async function createSoloTeam(userId: string): Promise<void> {
  const { data: user } = await supabaseAdmin()
    .from("users")
    .select("email")
    .eq("id", userId)
    .maybeSingle();
  const { data: team, error: teamErr } = await supabaseAdmin()
    .from("teams")
    .insert({ owner_user_id: userId, name: null, plan: "personal" })
    .select("id")
    .single();
  if (teamErr || !team) throw teamErr ?? new Error("createSoloTeam: team insert failed");
  const { error: memberErr } = await supabaseAdmin()
    .from("team_members")
    .insert({
      team_id: (team as { id: string }).id,
      user_id: userId,
      role: "admin",
      status: "active",
      invited_email: (user as { email?: string } | null)?.email ?? null,
      joined_at: new Date().toISOString(),
    });
  if (memberErr) {
    // Never leave an orphan team behind when the membership insert fails.
    await supabaseAdmin()
      .from("teams")
      .delete()
      .eq("id", (team as { id: string }).id);
    if ((memberErr as { code?: string }).code === "23505") return;
    throw memberErr;
  }
}

/** Idempotent: make sure the user belongs to a team. */
export async function ensureUserHasTeam(userId: string): Promise<void> {
  const membership = await getActiveMembershipForUser(userId);
  if (!membership) {
    await createSoloTeam(userId);
  }
}
