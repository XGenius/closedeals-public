import { useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";

import { initializeSupabase, signInWithProvider } from "../lib/supabase";
import { readReturnTo, withReturnTo } from "../lib/returnTo";

/**
 * Bare hand-off to Google. No signup UI.
 *
 * The signup page framed in the marketing site's modal sends the tab here when
 * the visitor picks "Continue with Google", because Google refuses to render
 * inside a frame and the sign-in has to start from a top-level page on this
 * origin, where its storage is first-party. Everything visible is the static holding screen in index.html
 * (shown while <html> carries the auth-start class), so it paints before this
 * bundle has loaded and nothing else flashes on the way to Google.
 *
 * `return_to` is forwarded to /auth/callback by signInWithProvider.
 */
export default function AuthStart() {
  const search = useSearch();
  const [, setLocation] = useLocation();
  const started = useRef(false);

  useEffect(() => {
    // StrictMode runs effects twice in development; one round trip is enough.
    if (started.current) return;
    started.current = true;

    const returnTo = readReturnTo(search);
    const leaveSplash = () => document.documentElement.classList.remove("auth-start");

    void (async () => {
      try {
        const supabase = await initializeSupabase();
        const {
          data: { session },
        } = await supabase.auth.getSession();

        // Already signed in on this browser: skip Google entirely.
        if (session) {
          if (returnTo && /^https?:/.test(returnTo)) {
            window.location.replace(returnTo);
          } else {
            leaveSplash();
            setLocation(returnTo ?? "/settings", { replace: true });
          }
          return;
        }

        const { error } = await signInWithProvider("google", { replaceHistory: true });
        if (error) throw error;
      } catch (err) {
        console.error("[AuthStart] Could not start Google sign-in:", err);
        leaveSplash();
        setLocation(withReturnTo("/signup", returnTo), { replace: true });
      }
    })();
  }, [search, setLocation]);

  return null;
}
