/**
 * Supabase client + env wiring for the Worker.
 *
 * We keep `storage/*.ts` and `services/*.ts` modules portable by having
 * them call `supabaseAdmin()` / `getEnv()` (functions) instead of
 * importing a module-scoped client or threading params through every
 * call. Each request seeds two ALS stores:
 *
 *   - a Supabase client bound to the incoming `env`
 *   - the `env` itself, so services (embeddings, LLM, etc.) can read
 *     secrets like OPENAI_API_KEY inside the request scope
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "./env";

const supabaseAls = new AsyncLocalStorage<SupabaseClient>();
const envAls = new AsyncLocalStorage<Env>();

export function makeSupabase(env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Run `fn` with both the Supabase client and the request env stored in
 * AsyncLocalStorage. Storage and service modules resolve them via
 * `supabaseAdmin()` and `getEnv()` respectively.
 */
export function withSupabase<T>(
  client: SupabaseClient,
  env: Env,
  fn: () => T | Promise<T>,
): Promise<T> {
  return Promise.resolve(
    supabaseAls.run(client, () => envAls.run(env, fn)),
  );
}

/**
 * Return the Supabase client bound to the current request.
 * Throws if called outside a `withSupabase()` scope.
 */
export function supabaseAdmin(): SupabaseClient {
  const client = supabaseAls.getStore();
  if (!client) {
    throw new Error(
      "supabaseAdmin() called outside of a request scope. " +
        "Wrap the call in withSupabase(makeSupabase(env), env, ...).",
    );
  }
  return client;
}

/**
 * Return the env bindings for the current request.
 * Throws if called outside a `withSupabase()` scope.
 */
export function getEnv(): Env {
  const env = envAls.getStore();
  if (!env) {
    throw new Error(
      "getEnv() called outside of a request scope. " +
        "Wrap the call in withSupabase(makeSupabase(env), env, ...).",
    );
  }
  return env;
}

