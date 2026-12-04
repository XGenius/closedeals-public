import type { LucideIcon } from "lucide-react";
import {
  Brain,
  CalendarDays,
  CreditCard,
  FileText,
  FolderOpen,
  Mail,
  Mic,
  Plug,
  Search,
} from "lucide-react";
import type { ClaudeConnector } from "../../data/claudeConnectors";
import type { IntegrationIconKey, IntegrationPage } from "../../data/integrations";

const iconMap: Record<IntegrationIconKey, LucideIcon> = {
  brain: Brain,
  plug: Plug,
  mail: Mail,
  calendar: CalendarDays,
  drive: FolderOpen,
  file: FileText,
  mic: Mic,
  stripe: CreditCard,
  search: Search,
};

export function IntegrationIcon({
  icon,
  className = "h-5 w-5",
}: {
  icon: IntegrationIconKey;
  className?: string;
}) {
  const Icon = iconMap[icon];
  return <Icon className={className} />;
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-white/10 bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="CloseDeals" className="h-6 w-auto" />
          <span>Sales intelligence layer for Claude.</span>
        </div>
        <div className="flex flex-wrap gap-4">
          <a href="/integrations" className="hover:text-foreground transition-colors">
            Integrations
          </a>
          <a href="/signin" className="hover:text-foreground transition-colors">
            Sign in
          </a>
          <a href="/signup" className="hover:text-foreground transition-colors">
            Get started
          </a>
        </div>
      </div>
    </footer>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-primary">
      {children}
    </div>
  );
}

export function GradientShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute right-[-10rem] top-[20rem] h-[28rem] w-[28rem] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-[-12rem] h-[26rem] w-[26rem] rounded-full bg-primary/10 blur-3xl" />
      </div>
      {children}
    </div>
  );
}

export function IntegrationMiniCard({ integration }: { integration: IntegrationPage }) {
  return (
    <a
      href={`/integrations/${integration.slug}`}
      className="group block rounded-2xl border border-white/10 bg-card/70 p-5 transition-all hover:-translate-y-1 hover:border-primary/40 hover:bg-card hover:shadow-2xl hover:shadow-primary/10"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <IntegrationIcon icon={integration.icon} />
        </div>
        <span className="rounded-full border border-white/10 bg-secondary/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          {integration.badge}
        </span>
      </div>
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary/80">
        {integration.category}
      </div>
      <h3 className="text-xl font-black tracking-tight text-foreground group-hover:text-primary transition-colors">
        {integration.name}
      </h3>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {integration.hubSummary}
      </p>
      <div className="mt-5 text-sm font-semibold text-primary">
        Explore capabilities <span aria-hidden="true">→</span>
      </div>
    </a>
  );
}

export function ClaudeConnectorMiniCard({ connector }: { connector: ClaudeConnector }) {
  return (
    <a
      href={`/integrations/${connector.slug}`}
      className="group flex h-full flex-col rounded-2xl border border-white/10 bg-card/55 p-5 transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:bg-card"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
          {connector.category}
        </span>
        {connector.maintainedByAnthropic && (
          <span className="rounded-full border border-white/10 bg-secondary/80 px-2 py-1 text-[10px] font-semibold text-muted-foreground">
            Anthropic
          </span>
        )}
      </div>
      <h3 className="text-lg font-black tracking-tight text-foreground group-hover:text-primary transition-colors">
        {connector.name}
      </h3>
      <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">
        {connector.description}
      </p>
      <p className="mt-4 line-clamp-3 text-xs leading-5 text-dim">
        {connector.salesUse}
      </p>
      <div className="mt-auto pt-5 text-sm font-semibold text-primary">
        How CloseDeals uses it <span aria-hidden="true">→</span>
      </div>
    </a>
  );
}
