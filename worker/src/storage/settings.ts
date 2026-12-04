import { supabaseAdmin } from "../db";
import { toCamel, toSnake } from "../mapper";
import type {
  Settings,
  InsertSettings,
  WebhookLog,
  InsertWebhookLog,
} from "../schema";

export async function createSettings(data: InsertSettings): Promise<Settings> {
  const { data: row, error } = await supabaseAdmin()
    .from("settings")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<Settings>(row);
}

export async function getSettings(userId: string): Promise<Settings | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("settings")
    .select()
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Settings>(row) : undefined;
}

export async function getSettingsByWebhookToken(token: string): Promise<Settings | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("settings")
    .select()
    .eq("webhook_token", token)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Settings>(row) : undefined;
}

export async function updateSettings(
  userId: string,
  data: Partial<InsertSettings>,
): Promise<Settings> {
  const payload = toSnake<Record<string, unknown>>({
    ...data,
    updatedAt: new Date(),
  } as Record<string, unknown>);
  const { data: row, error } = await supabaseAdmin()
    .from("settings")
    .update(payload as never)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Settings>(row);
}

export async function createWebhookLog(data: InsertWebhookLog): Promise<WebhookLog> {
  const { data: row, error } = await supabaseAdmin()
    .from("webhook_logs")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<WebhookLog>(row);
}

export async function updateWebhookLog(
  id: string,
  data: Partial<InsertWebhookLog>,
): Promise<WebhookLog> {
  const { data: row, error } = await supabaseAdmin()
    .from("webhook_logs")
    .update(toSnake(data as Record<string, unknown>))
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return toCamel<WebhookLog>(row);
}
