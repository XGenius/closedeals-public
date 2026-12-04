/**
 * Bearer secrets (OAuth access and refresh tokens, authorization codes, team
 * invite tokens) are stored as a SHA-256 digest, never as the value itself, so
 * a copy of the database cannot be replayed as a credential.
 *
 * The secrets are 256-bit random values, so an unsalted digest is enough and
 * keeps the column usable for an indexed equality lookup.
 */

export const TOKEN_HASH_PREFIX = "sha256:";

/** `sha256:<hex>` digest of a secret, the form the database stores. */
export async function hashToken(raw: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return TOKEN_HASH_PREFIX + hex;
}

// Every secret this app has ever issued is hex or base64url.
const ISSUED_SECRET_SHAPE = /^[A-Za-z0-9_-]{1,255}$/;

/**
 * Column values a presented secret may match: its digest, plus the raw value
 * for rows written before hashing (migration 048 converts those).
 *
 * The raw value is included only when it has the shape of a secret this app
 * issues. That keeps a leaked digest from being presented as the secret (a
 * digest contains a colon), and keeps quotes or commas in a hostile value out
 * of the PostgREST in-list, where they could smuggle in extra values.
 */
export async function tokenLookupValues(raw: string): Promise<string[]> {
  const hashed = await hashToken(raw);
  return ISSUED_SECRET_SHAPE.test(raw) ? [hashed, raw] : [hashed];
}
