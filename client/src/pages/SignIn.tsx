import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { signInWithEmail, signInWithProvider } from "../lib/supabase";
import { useToast } from "../hooks/use-toast";
import { useAuth } from "../contexts/AuthContext";
import { withReturnTo } from "../lib/returnTo";

export default function SignIn() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const getReturnTo = (): string | null => {
    if (typeof window === "undefined") return null;
    const raw = new URLSearchParams(window.location.search).get("return_to");
    if (!raw) return null;
    try {
      const u = new URL(raw);
      if (/^https:\/\/(app|api)\.closedeals\.co(\/|$)/.test(u.origin + "/")) {
        return raw;
      }
    } catch {
      if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
    }
    return null;
  };

  if (!authLoading && isAuthenticated) {
    const target = getReturnTo();
    if (target && /^https?:/.test(target)) {
      window.location.replace(target);
    } else {
      setLocation(target ?? "/settings");
    }
    return null;
  }
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { error } = await signInWithEmail(email, password);

      if (error) {
        toast({
          title: "Sign in failed",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      const target = getReturnTo();
      if (target && /^https?:/.test(target)) {
        window.location.replace(target);
      } else {
        setLocation(target ?? "/settings");
      }
    } catch (error) {
      toast({
        title: "Sign in failed",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "github") => {
    try {
      const { error } = await signInWithProvider(provider);
      if (error) {
        toast({
          title: "Sign in failed",
          description: error.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Sign in failed",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle>Welcome back</CardTitle>
          <CardDescription>Sign in to your account</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Button
              variant="outline"
              onClick={() => handleOAuth("google")}
              type="button"
              className="w-full"
            >
              Continue with Google
            </Button>
            <Button
              variant="outline"
              onClick={() => handleOAuth("github")}
              type="button"
              className="w-full"
            >
              Continue with GitHub
            </Button>
          </div>

          {!showEmailForm ? (
            <div className="text-center mt-6">
              <button
                type="button"
                onClick={() => setShowEmailForm(true)}
                className="text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                Sign in with email instead
              </button>
            </div>
          ) : (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">
                    Or
                  </span>
                </div>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/forgot-password"
                      className="text-sm text-primary hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Signing in..." : "Sign In"}
                </Button>
              </form>
            </>
          )}

          <p className="text-center text-sm text-muted-foreground mt-6">
            Don't have an account?{" "}
            <Link href={withReturnTo("/signup", getReturnTo())} className="text-primary hover:underline">
              Sign up
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
