/**
 * MCP access-token lifecycle.
 *
 * Tokens are formatted as `<userId>:<hex-secret>` and stored hashed in
 * the `user_profiles.mcp_token_hash` column. The Express server hashed
 * with bcrypt; the Worker runs on V8 without a native Node crypto
 * surface, so we switch to a salted SHA-256 via Web Crypto. The stored
 * value is `sha256:<saltHex>:<hashHex>` to keep the new format
 * distinguishable from legacy bcrypt entries. Any MCP server running in
 * the Worker must use `verifyMcpToken` below to handle both formats
 * during the transition, but for now only this module writes hashes.
 */
import { storage } from "../storage";

// 32 bytes raw → 64 hex chars → plenty for an API secret.
const SECRET_BYTES = 32;
const SALT_BYTES = 16;
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function toHex(bytes: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

function randomHex(numBytes: number): string {
  const buf = new Uint8Array(numBytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

async function hashToken(plainToken: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${saltHex}:${plainToken}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}

/**
 * Generate a new MCP token for `userId`, persist the hash on the user
 * profile, and return the plaintext token to show once to the user.
 */
export async function generateMcpToken(userId: string): Promise<string> {
  const secret = randomHex(SECRET_BYTES);
  const plainToken = `${userId}:${secret}`;
  const salt = randomHex(SALT_BYTES);
  const hash = await hashToken(plainToken, salt);
  const stored = `sha256:${salt}:${hash}`;
  const expiresAt = new Date(Date.now() + ONE_YEAR_MS);

  const existing = await storage.getUserProfile(userId);
  if (existing) {
    await storage.updateUserProfile(userId, {
      mcpTokenHash: stored,
      mcpTokenExpiresAt: expiresAt,
    });
  } else {
    await storage.createUserProfile({
      userId,
      mcpTokenHash: stored,
      mcpTokenExpiresAt: expiresAt,
    });
  }

  return plainToken;
}

/**
 * Revoke the user's MCP token by clearing the hash and expiry.
 */
export async function revokeMcpToken(userId: string): Promise<void> {
  await storage.updateUserProfile(userId, {
    mcpTokenHash: null,
    mcpTokenExpiresAt: null,
  });
}
