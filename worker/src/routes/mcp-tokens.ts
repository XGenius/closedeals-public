/**
 * MCP token management routes: /api/mcp/*
 *
 * These endpoints are for the web app so users can provision /
 * rotate / revoke an access token for the MCP server. The MCP server
 * itself (Streamable HTTP endpoint) is mounted separately at /mcp.
 */
import { Hono } from "hono";
import type { Env } from "../env";
import { authMiddleware, type AuthVariables } from "../middleware/auth";
import { storage } from "../storage";
import { generateMcpToken, revokeMcpToken } from "../services/mcpTokens";
import { getMcpMonthTotal, MCP_MONTHLY_CAP } from "../services/mcpUsage";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

function mcpServerUrl(c: { req: { url: string }; env: Env }): string {
  if (c.env.APP_URL) {
    return `${c.env.APP_URL.replace(/\/$/, "")}/mcp`;
  }
  const url = new URL(c.req.url);
  return `${url.protocol}//${url.host}/mcp`;
}

app.get("/status", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const [profile, messagesUsed] = await Promise.all([
    storage.getUserProfile(userId),
    getMcpMonthTotal(userId).catch(() => 0),
  ]);

  return c.json({
    has_token: !!profile?.mcpTokenHash,
    token_expires_at:
      profile?.mcpTokenExpiresAt instanceof Date
        ? profile.mcpTokenExpiresAt.toISOString()
        : profile?.mcpTokenExpiresAt ?? null,
    mcp_server_url: mcpServerUrl(c),
    messages_used: messagesUsed,
    messages_limit: MCP_MONTHLY_CAP,
  });
});

app.post("/token", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const token = await generateMcpToken(userId);

  return c.json({
    token,
    mcp_server_url: mcpServerUrl(c),
    message:
      "Token generated. Store it securely. It cannot be retrieved again.",
  });
});

app.delete("/token", authMiddleware, async (c) => {
  const userId = c.get("userId");
  await revokeMcpToken(userId);
  return c.json({ success: true });
});

export default app;
