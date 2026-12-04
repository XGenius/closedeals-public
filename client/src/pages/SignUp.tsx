import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Check, Loader2, Mail } from "lucide-react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { PasswordRequirements } from "../components/PasswordRequirements";
import { evaluatePassword } from "../lib/password-policy";
import { signUpWithEmail, signInWithProvider } from "../lib/supabase";
import { useToast } from "../hooks/use-toast";
import { useAuth } from "../contexts/AuthContext";
import { googleStartUrl, readReturnTo, withReturnTo } from "../lib/returnTo";

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
        fill="#EA4335"
      />
    </svg>
  );
}

// Posted to the embedding page once Google sign-in has opened in a new tab.
// The marketing site (closedeals-site, hero-button-expendable.tsx) listens for it.
const GOOGLE_TAB_OPENED_MESSAGE = "closedeals:google-signin-opened";

function isFramed(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

const valueItems = [
  {
    title: "Built around the conversation you already use",
    body: "CloseDeals lives beside Claude workflows instead of forcing another dashboard habit.",
  },
  {
    title: "Every meeting becomes sales context",
    body: "Calendar events, transcripts, notes, and follow-ups compound into a working deal memory.",
  },
  {
    title: "Know exactly what to do next",
    body: "CloseDeals surfaces stale deals, meeting prep, and draft follow-ups before opportunities slip.",
  },
];

function ValueList({ className }: { className?: string }) {
  return (
    <div className={className}>
      {valueItems.map((item) => (
        <div
          key={item.title}
          className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.055] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.18)] backdrop-blur-sm"
        >
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cd-green/15 text-cd-green-light">
            <Check className="h-4 w-4" strokeWidth={3} />
          </span>
          <div>
            <h2 className="text-base font-bold leading-5 text-white">{item.title}</h2>
            <p className="mt-1 text-sm leading-5 text-white/56">{item.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SignUp() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isOAuthLoading, setIsOAuthLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);

  const returnTo = readReturnTo(search);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      if (returnTo && /^https?:/.test(returnTo)) {
        window.location.replace(returnTo);
      } else {
        setLocation(returnTo ?? "/settings");
      }
    }
  }, [authLoading, isAuthenticated, setLocation, returnTo]);

  // Back from Google can restore this page from the back/forward cache with
  // the button still spinning. Put it back to rest.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setIsOAuthLoading(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const passwordEvaluation = useMemo(() => evaluatePassword(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (passwordEvaluation.error) {
      toast({
        title: "Password doesn't meet the requirements",
        description: passwordEvaluation.error,
        variant: "destructive",
      });
      return;
    }

    if (password !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure your passwords match",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await signUpWithEmail(email, password, returnTo);

      if (error) {
        toast({
          title: "Sign up failed",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      setEmailSent(true);
    } catch (error) {
      toast({
        title: "Sign up failed",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleOAuth = async () => {
    // Google refuses to render sign-in inside an iframe (403), and the marketing
    // site embeds this page in a modal. When framed, open the bare /auth/start
    // route in a new tab; it goes straight to Google without drawing this page.
    // A new tab (not this one) so a visitor who abandons Google still has the
    // sales page open behind it. Starting OAuth there keeps the sign-in state
    // and the return path in first-party storage; this frame's storage is
    // partitioned away from the page the round trip returns to. window.open
    // runs synchronously in the click, which is what iOS Safari requires.
    if (isFramed()) {
      const target = googleStartUrl(window.location.origin, returnTo);
      if (window.open(target, "_blank")) {
        // Tell the embedding page so it can put the modal away. Nothing
        // sensitive is sent, so any parent origin may hear it.
        window.parent.postMessage({ type: GOOGLE_TAB_OPENED_MESSAGE }, "*");
        return;
      }
      // Pop-up blocked: move this tab instead.
      setIsOAuthLoading(true);
      if (window.open(target, "_top")) return;
      setIsOAuthLoading(false);
      toast({
        title: "Couldn't open Google sign-in",
        description: "Your browser blocked it. Allow pop-ups for this site, or sign up with email instead.",
        variant: "destructive",
      });
      return;
    }

    setIsOAuthLoading(true);

    try {
      const { error } = await signInWithProvider("google");
      if (error) {
        toast({
          title: "Sign up failed",
          description: error.message,
          variant: "destructive",
        });
        setIsOAuthLoading(false);
      }
    } catch (error) {
      toast({
        title: "Sign up failed",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
      setIsOAuthLoading(false);
    }
  };

  if (!authLoading && isAuthenticated) {
    return null;
  }

  const formDisabled = isLoading || isOAuthLoading;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(740px 500px at 86% 10%, rgba(15,179,149,0.22), transparent 64%), radial-gradient(720px 460px at 10% 24%, rgba(15,179,149,0.20), transparent 64%), linear-gradient(135deg, #07111f 0%, #0a1020 52%, #06130f 100%)",
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:52px_52px] opacity-25" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-8 sm:px-8 lg:grid lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-12 lg:px-12">
        <section className="flex w-full flex-col justify-center py-8 lg:min-h-[760px] lg:py-12">
          <h1 className="max-w-3xl text-[2.6rem] font-black leading-[0.98] tracking-[-0.045em] text-white sm:text-6xl sm:leading-[0.95] lg:text-7xl">
            Close more deals without living in a CRM.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-white/68 sm:text-xl">
            Create your account, connect Claude with the email and calendar services you use, then wake up to briefs, prep, and follow-up drafts that move your pipeline.
          </p>

          <ValueList className="mt-8 hidden max-w-2xl gap-3 lg:grid" />
        </section>

        <section className="flex w-full items-center justify-center py-8 lg:py-12">
          <div className="w-full max-w-[520px] rounded-[2rem] border border-white/15 bg-white/[0.08] p-6 shadow-[0_34px_90px_rgba(0,0,0,0.38)] backdrop-blur-xl sm:p-8">
            <div className="mb-7 border-b border-white/10 pb-6">
              <h3 className="text-3xl font-black tracking-[-0.05em] text-white">
                Create your account.
              </h3>
            </div>

            {emailSent ? (
              <div className="rounded-3xl border border-cd-green/20 bg-cd-green/10 p-6 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-cd-green/20 text-cd-green-light">
                  <Mail className="h-6 w-6" />
                </div>
                <h4 className="text-xl font-bold text-white">Check your email</h4>
                <p className="mt-2 text-sm leading-6 text-white/62">
                  We sent a confirmation link to <strong className="text-white">{email}</strong>. Click it to verify your account, then sign in to get started.
                </p>
                <Link href={withReturnTo("/signin", returnTo)} className="mt-5 inline-flex text-sm font-semibold text-cd-green-light hover:underline">
                  Go to sign in
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <Button
                    variant="outline"
                    className="h-14 w-full rounded-2xl border-white/15 bg-white text-base font-bold text-[#07111f] shadow-[0_18px_42px_rgba(0,0,0,0.20)] hover:bg-white/95 hover:text-[#07111f]"
                    onClick={handleGoogleOAuth}
                    type="button"
                    disabled={formDisabled}
                  >
                    {isOAuthLoading ? (
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    ) : (
                      <GoogleIcon className="mr-2 h-5 w-5" />
                    )}
                    Continue with Google
                  </Button>

                  {!showEmailForm ? (
                    <button
                      type="button"
                      onClick={() => setShowEmailForm(true)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold text-cd-green-light transition hover:bg-white/5 hover:text-cd-green-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <Mail className="h-4 w-4" />
                      Sign up with email instead
                    </button>
                  ) : null}
                </div>

                {showEmailForm ? (
                  <>
                    <div className="relative my-6">
                      <div className="absolute inset-0 flex items-center" aria-hidden="true">
                        <div className="w-full border-t border-white/10" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-[#101b22] px-3 font-mono tracking-[0.18em] text-white/42">
                          Or use email
                        </span>
                      </div>
                    </div>
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="email" className="text-white/76">Work email</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          disabled={formDisabled}
                          className="h-12 rounded-xl border-white/10 bg-black/25 text-white placeholder:text-white/32 focus-visible:ring-primary"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password" className="text-white/76">Password</Label>
                        <Input
                          id="password"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          disabled={formDisabled}
                          aria-describedby="password-requirements"
                          className="h-12 rounded-xl border-white/10 bg-black/25 text-white placeholder:text-white/32 focus-visible:ring-primary"
                        />
                        <div
                          id="password-requirements"
                          className="rounded-xl border border-white/10 bg-black/20 p-3"
                        >
                          <PasswordRequirements
                            results={passwordEvaluation.results}
                            tone="dark"
                          />
                          <p className="mt-2.5 border-t border-white/10 pt-2.5 text-xs leading-4 text-white/42">
                            Passwords found in known data breaches are rejected.
                          </p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword" className="text-white/76">Confirm password</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          disabled={formDisabled}
                          className="h-12 rounded-xl border-white/10 bg-black/25 text-white placeholder:text-white/32 focus-visible:ring-primary"
                        />
                      </div>
                      <Button
                        type="submit"
                        className="h-14 w-full rounded-2xl bg-gradient-to-r from-cd-green to-cd-green-light text-base font-black text-background shadow-[0_18px_36px_rgba(15,179,149,0.26)] hover:opacity-95"
                        disabled={formDisabled}
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            Creating account...
                          </>
                        ) : (
                          "Create account"
                        )}
                      </Button>
                    </form>
                  </>
                ) : null}

                <p className="mt-7 text-center text-sm text-white/54">
                  Already have an account?{" "}
                  <Link href={withReturnTo("/signin", returnTo)} className="font-bold text-cd-green-light hover:underline">
                    Sign in
                  </Link>
                </p>
              </>
            )}
          </div>
        </section>

        <ValueList className="grid gap-3 pb-10 lg:hidden" />
      </div>
    </main>
  );
}
