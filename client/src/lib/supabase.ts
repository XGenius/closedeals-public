import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let supabaseClient: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient> | null = null;

/**
 * Initialize the Supabase client.
 * Uses environment variables from the Vite build.
 */
export async function initializeSupabase(): Promise<SupabaseClient> {
  if (supabaseClient) {
    return supabaseClient;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabasePublicKey = import.meta.env.VITE_SUPABASE_PUBLIC_KEY;

    if (!supabaseUrl || !supabasePublicKey) {
      throw new Error("Supabase environment variables not set");
    }

    supabaseClient = createClient(supabaseUrl, supabasePublicKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });

    return supabaseClient;
  })();

  return initPromise;
}

/**
 * Get the Supabase client (must be initialized first).
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabaseClient) {
    throw new Error("Supabase client not initialized. Call initializeSupabase() first.");
  }
  return supabaseClient;
}

/**
 * Sign in with email and password.
 */
export async function signInWithEmail(email: string, password: string) {
  const supabase = getSupabaseClient();
  return supabase.auth.signInWithPassword({ email, password });
}

/**
 * Sign up with email and password.
 */
export async function signUpWithEmail(
  email: string,
  password: string,
  returnTo?: string | null,
) {
  const supabase = getSupabaseClient();
  // The confirmation link must come back through /auth/callback carrying
  // return_to, otherwise an invitee confirming their email never reaches
  // /accept-invite and stays in their solo team.
  const callbackUrl = new URL(`${window.location.origin}/auth/callback`);
  if (returnTo) callbackUrl.searchParams.set("return_to", returnTo);
  return supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: callbackUrl.toString() },
  });
}

/**
 * Sign out the current user.
 */
export async function signOut() {
  const supabase = getSupabaseClient();
  return supabase.auth.signOut();
}

/**
 * Send password reset email.
 */
export async function resetPassword(email: string) {
  const supabase = getSupabaseClient();
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
}

/**
 * Update user password.
 */
export async function updatePassword(newPassword: string) {
  const supabase = getSupabaseClient();
  return supabase.auth.updateUser({ password: newPassword });
}

/**
 * Sign in with OAuth provider.
 *
 * `replaceHistory` swaps the current page for the provider's page instead of
 * pushing a new history entry. /auth/start uses it so that Back from Google
 * returns to wherever the visitor came from, not to a page that would bounce
 * them straight to Google again.
 */
export async function signInWithProvider(
  provider: "google" | "github",
  options: { replaceHistory?: boolean } = {},
) {
  const supabase = getSupabaseClient();
  const params = new URLSearchParams(window.location.search);
  const returnTo = params.get("return_to");
  const callbackUrl = new URL(`${window.location.origin}/auth/callback`);
  if (returnTo) callbackUrl.searchParams.set("return_to", returnTo);
  const result = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: callbackUrl.toString(),
      skipBrowserRedirect: options.replaceHistory === true,
    },
  });
  if (options.replaceHistory && !result.error && result.data.url) {
    window.location.replace(result.data.url);
  }
  return result;
}
