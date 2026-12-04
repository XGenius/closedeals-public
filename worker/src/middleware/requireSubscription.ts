/**
 * Subscription gate, public build: there is no subscription, so this only
 * checks that the request is authenticated. It replaces
 * worker/src/middleware/requireSubscription.ts in the public export.
 */
import type { MiddlewareHandler } from "hono";
import type { Env } from "../env";
import type { AuthVariables } from "./auth";

export const requireSubscription: MiddlewareHandler<{
  Bindings: Env;
  Variables: AuthVariables;
}> = async (c, next) => {
  if (!c.get("userId")) {
    return c.json({ error: "missing_authorization" }, 401);
  }
  await next();
};
