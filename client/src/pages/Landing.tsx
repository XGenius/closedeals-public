import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "../contexts/AuthContext";

export default function Landing() {
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;

    if (isAuthenticated) {
      // Logged in: go to the app
      setLocation("/settings");
    } else {
      // Logged out: redirect to marketing site
      setLocation("/signin");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  // Brief loading state while checking auth
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-white/30 text-sm">Redirecting...</div>
    </div>
  );
}
