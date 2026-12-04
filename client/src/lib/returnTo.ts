/**
 * Safe `return_to` handling shared by the sign-in and sign-up pages.
 *
 * An invitee who opens /accept-invite while signed out is sent to
 * /signin?return_to=/accept-invite?token=... If they have no account yet they
 * move on to /signup, so every hop must carry the value forward or the invite
 * is never accepted and they land in a fresh solo team.
 */
export function readReturnTo(search: string): string | null {
  const raw = new URLSearchParams(search).get("return_to");
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (typeof window !== "undefined" && u.origin === window.location.origin) return raw;
    return null;
  } catch {
    return raw.startsWith("/") && !raw.startsWith("//") ? raw : null;
  }
}

/** Append `return_to` to an in-app path when there is one. */
export function withReturnTo(path: string, returnTo: string | null): string {
  return returnTo ? `${path}?return_to=${encodeURIComponent(returnTo)}` : path;
}

/**
 * URL of the bare /auth/start route, which sends the browser straight to
 * Google without drawing the signup page first.
 *
 * `return_to` rides along in the URL because the caller is often the
 * signup page framed inside the marketing site's modal, whose storage is
 * partitioned from the top-level page that finishes the round trip.
 */
export function googleStartUrl(
  origin: string,
  returnTo: string | null,
): string {
  const url = new URL(`${origin}/auth/start`);
  url.searchParams.set("provider", "google");
  if (returnTo) url.searchParams.set("return_to", returnTo);
  return url.toString();
}
