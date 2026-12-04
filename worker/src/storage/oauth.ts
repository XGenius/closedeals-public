import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { hashToken, tokenLookupValues } from "../tokenHash";
import type {
  OAuthClient,
  InsertOAuthClient,
  OAuthAuthorizationCode,
  InsertOAuthAuthorizationCode,
  OAuthAccessToken,
  InsertOAuthAccessToken,
} from "../schema";

export async function createOAuthClient(data: InsertOAuthClient): Promise<OAuthClient> {
  const { data: row, error } = await supabaseAdmin()
    .from("oauth_clients")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<OAuthClient>(row);
}

export async function getOAuthClientByClientId(clientId: string): Promise<OAuthClient | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("oauth_clients")
    .select()
    .eq("client_id", clientId)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<OAuthClient>(row) : undefined;
}

export async function createAuthorizationCode(
  data: InsertOAuthAuthorizationCode
): Promise<OAuthAuthorizationCode> {
  const { data: row, error } = await supabaseAdmin()
    .from("oauth_authorization_codes")
    .insert(toSnake({ ...data, code: await hashToken(data.code) } as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<OAuthAuthorizationCode>(row);
}

export async function getAuthorizationCode(code: string): Promise<OAuthAuthorizationCode | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("oauth_authorization_codes")
    .select()
    .in("code", await tokenLookupValues(code))
    .eq("used", false)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<OAuthAuthorizationCode>(row) : undefined;
}

/**
 * Burn an authorization code. The update is conditional on the code still
 * being unused and unexpired, so two concurrent redemptions cannot both win:
 * returns true only for the request that actually burned it.
 */
export async function markAuthorizationCodeUsed(code: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin()
    .from("oauth_authorization_codes")
    .update({ used: true })
    .in("code", await tokenLookupValues(code))
    .eq("used", false)
    .gt("expires_at", new Date().toISOString())
    .select("code");
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function createAccessToken(data: InsertOAuthAccessToken): Promise<OAuthAccessToken> {
  const { data: row, error } = await supabaseAdmin()
    .from("oauth_access_tokens")
    .insert(
      toSnake({
        ...data,
        accessToken: await hashToken(data.accessToken),
        refreshToken: data.refreshToken ? await hashToken(data.refreshToken) : data.refreshToken,
      } as Record<string, unknown>),
    )
    .select()
    .single();
  if (error) throw error;
  return toCamel<OAuthAccessToken>(row);
}

export async function getAccessTokenByToken(token: string): Promise<OAuthAccessToken | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("oauth_access_tokens")
    .select()
    .in("access_token", await tokenLookupValues(token))
    .eq("revoked", false)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<OAuthAccessToken>(row) : undefined;
}

export async function getAccessTokenByRefreshToken(refreshToken: string): Promise<OAuthAccessToken | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("oauth_access_tokens")
    .select()
    .in("refresh_token", await tokenLookupValues(refreshToken))
    .eq("revoked", false)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<OAuthAccessToken>(row) : undefined;
}

/**
 * Revoke a token row. Conditional on the row not being revoked yet, so a
 * refresh token can be rotated only once under concurrency: returns true only
 * for the request that actually revoked it.
 */
export async function revokeAccessToken(id: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin()
    .from("oauth_access_tokens")
    .update({ revoked: true })
    .eq("id", id)
    .eq("revoked", false)
    .select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}
