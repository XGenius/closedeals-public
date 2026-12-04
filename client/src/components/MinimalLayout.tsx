import { type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Settings, Plug, LogOut } from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "../contexts/AuthContext";
import { cn } from "../lib/utils";

const navItems = [
  { href: "/settings", label: "Settings", icon: Settings, match: "/settings" },
  { href: "/connectors", label: "AI Assistant Connector", icon: Plug, match: "/connectors" },
];

interface MinimalLayoutProps {
  children: ReactNode;
}

export default function MinimalLayout({ children }: MinimalLayoutProps) {
  const { logout, user } = useAuth();
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-background">
      {/* Top navigation bar */}
      <header className="border-b border-border sticky top-0 bg-background/95 backdrop-blur-sm z-50">
        <div className="mx-auto px-6 h-14 flex items-center justify-between max-w-[1200px]">
          {/* Left: logo */}
          <Link href="/settings">
            <img src="/logo.svg" alt="CloseDeals" className="h-7 cursor-pointer" />
          </Link>

          {/* Center: nav links */}
          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const isActive = location.startsWith(item.match);
              return (
                <Link key={item.href} href={item.href}>
                  <button
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                </Link>
              );
            })}
          </nav>

          {/* Right: user menu */}
          <div className="flex items-center gap-3">
            {user?.email && (
              <span className="text-xs text-dim hidden md:inline font-mono truncate max-w-[160px]">
                {user.email}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline ml-1.5">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Content area */}
      <main>{children}</main>
    </div>
  );
}
