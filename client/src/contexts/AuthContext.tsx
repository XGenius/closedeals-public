import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { initializeSupabase, getSupabaseClient } from "../lib/supabase";
import type { User as SupabaseUser } from "@supabase/supabase-js";

interface User {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  supabaseUser: SupabaseUser | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function hasStoredSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("sb-") && key.endsWith("-auth-token")) {
        const item = localStorage.getItem(key);
        if (item) {
          const session = JSON.parse(item);
          return !!session?.access_token;
        }
      }
    }
  } catch {
    // Ignore parsing errors
  }
  return false;
}

function hasUrlAuthTokens(): boolean {
  try {
    // Implicit flow: tokens in hash fragment
    const hash = window.location.hash;
    if (hash && (hash.includes('access_token=') || hash.includes('code='))) {
      return true;
    }
    // PKCE flow: code in query params
    const search = window.location.search;
    if (search && search.includes('code=')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [hasReceivedAuthEvent, setHasReceivedAuthEvent] = useState(false);

  // Initialize Supabase auth listener
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null;

    const initAuth = async () => {
      try {
        const supabase = await initializeSupabase();

        // Set up auth state listener BEFORE checking session.
        // This ensures we catch any auth events that fire during initialization.
        const { data: { subscription: sub } } = supabase.auth.onAuthStateChange(
          (event, session) => {
            setSupabaseUser(session?.user ?? null);
            setHasReceivedAuthEvent(true);
            setIsLoaded(true);
            if (event !== "INITIAL_SESSION") {
              queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
            }
          }
        );
        subscription = sub;

        // Check current session from storage
        const { data: { session } } = await supabase.auth.getSession();
        setSupabaseUser(session?.user ?? null);
        setIsLoaded(true);
      } catch (error) {
        console.error("[AuthContext] Failed to initialize Supabase:", error);
        setIsLoaded(true);
        setHasReceivedAuthEvent(true);
      }
    };

    initAuth();

    return () => {
      subscription?.unsubscribe();
    };
  }, [queryClient]);

  // Fetch user data from backend
  const { data, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    retry: false,
    staleTime: 5 * 60 * 1000,
    enabled: !!supabaseUser,
    queryFn: async () => {
      const supabase = getSupabaseClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        return null;
      }

      const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
      const response = await fetch(`${baseUrl}/api/auth/user`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch user");
      }

      return response.json();
    },
  });

  useEffect(() => {
    if (data !== undefined) {
      setUser(data);
    } else if (!supabaseUser) {
      setUser(null);
    }
  }, [data, supabaseUser]);

  const logout = async () => {
    try {
      const supabase = getSupabaseClient();
      await supabase.auth.signOut();
      setUser(null);
      setSupabaseUser(null);
      queryClient.clear();
      window.location.href = "/landing";
    } catch (error) {
      console.error("[Logout] Error:", error);
      setUser(null);
      setSupabaseUser(null);
      queryClient.clear();
      window.location.href = "/landing";
    }
  };

  const isAuthenticated = !!(supabaseUser && user);
  const storedSession = hasStoredSession();
  const urlTokens = hasUrlAuthTokens();
  const stillRestoringSession = !hasReceivedAuthEvent && !supabaseUser && (storedSession || urlTokens);
  const contextIsLoading = isLoading || !isLoaded || stillRestoringSession;

  // Debug logging - remove after auth flow is stable
  if (typeof window !== "undefined" && (window.location.pathname === "/settings" || window.location.pathname === "/signin")) {
    console.log("[AuthContext]", {
      isLoaded, hasReceivedAuthEvent, supabaseUser: !!supabaseUser, user: !!user,
      storedSession, urlTokens, stillRestoringSession,
      isQueryLoading: isLoading, contextIsLoading, isAuthenticated,
      path: window.location.pathname + window.location.search,
    });
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: contextIsLoading,
        isAuthenticated,
        logout,
        supabaseUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
