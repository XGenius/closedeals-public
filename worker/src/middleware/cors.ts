/**
 * CORS middleware: thin wrapper around `hono/cors` so we can evolve
 * allowed origins in one place.
 */
import { cors } from "hono/cors";

export const corsMiddleware = cors({
  origin: (origin) => {
    // Allow anything in dev; tighten via APP_URL/allowlist once known.
    return origin ?? "*";
  },
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: [
    "Authorization",
    "Content-Type",
    "X-Requested-With",
    "mcp-session-id",
  ],
  exposeHeaders: ["mcp-session-id"],
  maxAge: 86400,
  // No `credentials: true`. Every caller authenticates with a bearer token in
  // the Authorization header and the API sets no cookies, so the origin is
  // reflected for convenience only. Reflecting it together with credentials
  // would let any site make cookie-bearing calls the day a cookie is added.
});
