import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import type { Notification, InsertNotification } from "../schema";

export async function createNotification(data: InsertNotification): Promise<Notification> {
  const { data: row, error } = await supabaseAdmin()
    .from("notifications")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<Notification>(row);
}

export async function getNotifications(
  userId: string,
  unreadOnly: boolean = false,
  limit: number = 50
): Promise<Notification[]> {
  let query = supabaseAdmin()
    .from("notifications")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (unreadOnly) {
    query = query.eq("read", false);
  }

  const { data: rows, error } = await query;
  if (error) throw error;
  return toCamelArray<Notification>((rows as Record<string, unknown>[]) || []);
}

export async function markNotificationRead(id: string, userId: string): Promise<Notification> {
  const payload = toSnake<Record<string, unknown>>({
    read: true,
    readAt: new Date(),
  });
  const { data: row, error } = await supabaseAdmin()
    .from("notifications")
    .update(payload as never)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Notification>(row);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const payload = toSnake<Record<string, unknown>>({
    read: true,
    readAt: new Date(),
  });
  const { error } = await supabaseAdmin()
    .from("notifications")
    .update(payload as never)
    .eq("user_id", userId)
    .eq("read", false);
  if (error) throw error;
}

export async function getUnreadCount(userId: string): Promise<number> {
  const { count, error } = await supabaseAdmin()
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("read", false);
  if (error) throw error;
  return count ?? 0;
}
