/**
 * Global error handler for the Hono app.
 *
 * Logs everything with stack traces; responds with a JSON envelope.
 * Keeps unknown errors from leaking internals to clients.
 */
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";

export function errorHandler(err: Error, c: Context): Response {
  if (err instanceof HTTPException) {
    console.warn(`[http] ${err.status} ${err.message}`);
    return c.json(
      { error: err.message || "http_error", status: err.status },
      err.status,
    );
  }

  if (err instanceof ZodError) {
    console.warn("[validation] zod error", err.issues);
    return c.json(
      { error: "validation_error", details: err.issues },
      400,
    );
  }

  console.error("[error] unhandled:", err);
  return c.json({ error: "internal_server_error" }, 500);
}

export function notFoundHandler(c: Context): Response {
  return c.json({ error: "not_found", path: c.req.path }, 404);
}
