import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { initializeSupabase, getSupabaseClient } from "../lib/supabase";

function resolveReturnTarget(raw: string | null): string | null {
  if (!raw) return null;

  try {
    const u = new URL(raw);
    if (/^https:\/\/(app|api)\.closedeals\.co$/.test(u.origin)) {
      return raw;
    }
  } catch {
    if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  }

  return null;
}

function isAcceptInviteTarget(target: string | null): boolean {
  if (!target) return false;

  try {
    const u = /^https?:/.test(target)
      ? new URL(target)
      : new URL(target, window.location.origin);
    return u.pathname === "/accept-invite";
  } catch {
    return false;
  }
}

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    let cancelled = false;

    const handleCallback = async () => {
      try {
        const supabase = await initializeSupabase();
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const target = resolveReturnTarget(url.searchParams.get("return_to"));

        if (code) {
          // PKCE flow: check if session already exists before exchanging
          const { data: existingSession } = await supabase.auth.getSession();
          if (!existingSession.session?.access_token) {
            const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

            if (cancelled) return;

            if (exchangeError) {
              // Check if session was established despite the error
              const { data: postExchangeSession } = await supabase.auth.getSession();
              if (!postExchangeSession.session?.access_token) {
                console.error("[AuthCallback] Code exchange failed:", exchangeError.message);
                setError("Authentication failed. Please try again.");
                setTimeout(() => !cancelled && setLocation("/signin"), 2000);
                return;
              }
            }
          }
        } else {
          // No code - check if session already exists
          const { data: { session } } = await supabase.auth.getSession();
          if (cancelled) return;
          if (!session) {
            setError("No authentication data found. Redirecting...");
            setTimeout(() => !cancelled && setLocation("/signin"), 2000);
            return;
          }
        }

        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);

        if (cancelled) return;

        // Fetch backend user BEFORE redirecting (prevents ProtectedRoute race condition)
        const client = getSupabaseClient();
        const { data: { session } } = await client.auth.getSession();

        if (session?.access_token) {
          try {
            const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
            const response = await fetch(`${baseUrl}/api/auth/user`, {
              headers: { Authorization: `Bearer ${session.access_token}` },
            });

            if (response.ok) {
              const userData = await response.json();
              // Pre-populate React Query cache so AuthContext doesn't refetch
              queryClient.setQueryData(["/api/auth/user"], userData);
            } else {
              // Never silent. This call is not just a cache warm-up: it is what
              // provisions the public.users row, so a failure here would otherwise be
              // invisible: a non-ok response does not throw.
              const body = await response.text().catch(() => "<unreadable body>");
              console.error(
                `[AuthCallback] Failed to provision user, /api/auth/user returned ${response.status}:`,
                body,
              );
            }
          } catch (err) {
            console.error("[AuthCallback] Failed to pre-fetch user:", err);
            // Continue anyway, AuthContext will fetch it
          }

        }

        if (!cancelled) {
          if (target && /^https?:/.test(target)) {
            window.location.replace(target);
          } else {
            setLocation(target ?? "/settings");
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error("[AuthCallback] Error:", err);
          setError("Something went wrong. Redirecting...");
          setTimeout(() => !cancelled && setLocation("/signin"), 2000);
        }
      }
    };

    handleCallback();
    return () => { cancelled = true; };
  }, [setLocation, queryClient]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
        <p className="text-muted-foreground">
          {error || "Completing sign in..."}
        </p>
      </div>
    </div>
  );
}
