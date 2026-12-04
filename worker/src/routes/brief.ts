/**
 * Morning brief delivery, /api/brief/send
 *
 * System-generated Morning Brief emails are disabled. The only supported
 * Morning Brief email delivery path is the Cowork plugin MCP `send_email`
 * tool with `email_type = "morning_brief"`.
 *
 */
import { Hono } from "hono";
import type { Env } from "../env";
import { authMiddleware, type AuthVariables } from "../middleware/auth";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * POST /api/brief/send
 *
 * Disabled so Morning Brief emails can only be sent by the Cowork plugin
 * MCP `send_email` tool call.
 */
app.post("/send", authMiddleware, async (c) => {
  return c.json(
    {
      success: false,
      error:
        "System-generated Morning Brief emails are disabled. Use the Claude plugin MCP send_email tool with email_type='morning_brief'.",
    },
    410,
  );
});

export default app;
