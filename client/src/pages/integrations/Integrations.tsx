import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  Layers3,
  Search,
  Sparkles,
  Workflow,
} from "lucide-react";
import { MarketingHeader } from "../../components/MarketingHeader";
import { Button } from "../../components/ui/button";
import {
  CLAUDE_CONNECTOR_COUNT,
  CLAUDE_CONNECTOR_DIRECTORY_UPDATED,
  claudeConnectorCategories,
  claudeConnectors,
} from "../../data/claudeConnectors";
import { integrations } from "../../data/integrations";
import { usePageMeta } from "../../hooks/usePageMeta";
import {
  ClaudeConnectorMiniCard,
  Eyebrow,
  GradientShell,
  IntegrationMiniCard,
  MarketingFooter,
} from "./IntegrationShared";

const operatingModel = [
  {
    icon: Bot,
    title: "Claude connects to the tools",
    description:
      "Claude can reach hundreds of connectors through MCP, from inboxes and calendars to databases, meeting tools, support systems, and GTM platforms.",
  },
  {
    icon: Layers3,
    title: "Every connector can become signal",
    description:
      "A meeting transcript, support ticket, job post, billing event, analytics chart, or document can all become useful sales context.",
  },
  {
    icon: Database,
    title: "CloseDeals remembers the sales layer",
    description:
      "The MCP engine stores structured contacts, companies, deals, tasks, meetings, documents, voice patterns, and activity history.",
  },
  {
    icon: Workflow,
    title: "Workflows compound",
    description:
      "Morning briefs, meeting prep, post-call follow-up, stale deal detection, and sales coaching get better as more context is saved.",
  },
];

const capabilityHighlights = [
  "Voice-calibrated email drafts from your actual sent messages",
  "Meeting briefs that combine calendar, email, documents, transcripts, and deal history",
  "Automatic contact, company, and activity creation from recent sales conversations",
  "Document-backed answers from decks, proposals, playbooks, contracts, and call notes",
  "Revenue context from Stripe and finance connectors, including MRR, customers, churn, and expansion",
  "Product, support, analytics, and database signals from tools like Supabase, Intercom, GitHub, and Amplitude",
  "Company Hub setup from your website, ICP, sales process, and pitch workshops",
  "Hybrid retrieval across sales records, documents, meetings, tasks, and activity history",
];

const categoryGroups = [
  {
    name: "Go-to-market",
    categories: [
      "Marketing and Sales",
      "Communication",
      "Calendar and Scheduling",
      "Customer Support",
      "Finance and Trading",
      "Project Management",
    ],
  },
  {
    name: "Knowledge and content",
    categories: [
      "Documents and Files",
      "Productivity",
      "CMS and Web Building",
      "Design and Creative",
      "Research and Academic",
      "SEO and Web",
    ],
  },
  {
    name: "Data and technical",
    categories: [
      "Data and Analytics",
      "Cloud and Infrastructure",
      "Development Tools",
      "AI and ML",
      "Automation and Integration",
      "Observability and Monitoring",
      "Security",
      "Desktop Automation",
    ],
  },
  {
    name: "Industries and operations",
    categories: [
      "Healthcare and Life Sciences",
      "Legal",
      "Government and Nonprofit",
      "Jobs",
      "Education",
      "SAP",
      "Travel",
      "Lifestyle and Local",
      "Entertainment",
      "Ticketing and Events",
    ],
  },
];

const categoryCountByName = new Map(
  claudeConnectorCategories.map((category) => [category.name, category.count])
);

const mobileCategoryOptions = [
  "All",
  ...categoryGroups.flatMap((group) => group.categories),
];

export default function Integrations() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const filteredConnectors = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return claudeConnectors.filter((connector) => {
      const matchesCategory = selectedCategory === "All" || connector.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;

      const haystack = [
        connector.name,
        connector.category,
        connector.description,
        connector.useCase,
        connector.salesUse,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [query, selectedCategory]);

  usePageMeta(
    `${CLAUDE_CONNECTOR_COUNT} CloseDeals Integrations | Sales Intelligence for Claude`,
    `CloseDeals is integrated with all ${CLAUDE_CONNECTOR_COUNT} Claude connectors, turning Claude's MCP ecosystem into sales intelligence for email, meetings, revenue, data, docs, support, and GTM workflows.`
  );

  return (
    <GradientShell>
      <MarketingHeader />
      <main>
        <section className="relative px-5 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
            <div>
              <Eyebrow>{CLAUDE_CONNECTOR_COUNT} CloseDeals integrations</Eyebrow>
              <h1 className="mt-7 max-w-4xl text-5xl font-black leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl">
                CloseDeals is integrated with all {CLAUDE_CONNECTOR_COUNT} Claude connectors.
              </h1>
              <p className="mt-7 max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl">
                Claude connects to the tools you already use. CloseDeals turns those connector signals into persistent sales memory, searchable context, meeting prep, follow-ups, account intelligence, and next steps that keep deals moving.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="glow-strong">
                  <a href="/signup">
                    Start with CloseDeals
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="border-white/15 bg-background/40">
                  <a href="#integration-cards">Browse all {CLAUDE_CONNECTOR_COUNT}</a>
                </Button>
              </div>
              <p className="mt-4 text-xs leading-5 text-dim">
                Directory count based on the public Claude connector directory export updated {CLAUDE_CONNECTOR_DIRECTORY_UPDATED}. Connector availability can change as Anthropic reviews new MCP servers.
              </p>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-card/70 p-5 shadow-2xl shadow-primary/10 backdrop-blur">
              <div className="rounded-[1.5rem] border border-primary/20 bg-background/60 p-5">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Live context loop</p>
                    <h2 className="mt-2 text-2xl font-black tracking-tight">From any connector to sales action</h2>
                  </div>
                  <Sparkles className="h-6 w-6 text-primary" />
                </div>
                <div className="space-y-3">
                  {[
                    "Claude pulls approved context from any connected MCP tool",
                    "CloseDeals maps the signal to contacts, companies, deals, meetings, tasks, or documents",
                    "Hybrid retrieval makes that context available later by keyword and meaning",
                    "Claude turns the saved context into briefs, drafts, follow-ups, and deal updates",
                  ].map((item, index) => (
                    <div key={item} className="flex gap-3 rounded-2xl border border-white/10 bg-secondary/50 p-4">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-black text-primary-foreground">
                        {index + 1}
                      </div>
                      <p className="text-sm leading-6 text-muted-foreground">{item}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-4 md:grid-cols-2 lg:grid-cols-4">
            {operatingModel.map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/10 bg-card/60 p-5">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-black tracking-tight">{item.title}</h2>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-5 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 max-w-3xl">
              <Eyebrow>Featured sales workflows</Eyebrow>
              <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                The most common sales intelligence sources.
              </h2>
              <p className="mt-5 text-lg leading-8 text-muted-foreground">
                These cards go deep on the connectors sellers reach for first. Below them is the full Claude connector directory, including Fireflies, Otter.ai, Supabase, Slack, HubSpot, GitHub, analytics tools, support tools, and hundreds more.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {integrations.map((integration) => (
                <IntegrationMiniCard key={integration.slug} integration={integration} />
              ))}
            </div>
          </div>
        </section>

        <section id="integration-cards" className="px-5 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 max-w-4xl">
              <Eyebrow>{CLAUDE_CONNECTOR_COUNT} CloseDeals integrations</Eyebrow>
              <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                Browse every Claude connector CloseDeals can use.
              </h2>
              <p className="mt-5 text-lg leading-8 text-muted-foreground">
                If Claude can connect to it, CloseDeals can help turn the useful parts into sales context: account research, call notes, product usage, support risk, contracts, revenue, tasks, implementation plans, and follow-up.
              </p>
            </div>

            <div className="mb-8 rounded-[2rem] border border-white/10 bg-card/60 p-4 sm:p-5">
              <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
                <label className="relative block">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search connectors like Fireflies, Otter, Supabase, Stripe, Slack, HubSpot..."
                    className="h-12 w-full rounded-xl border border-white/10 bg-background/70 py-3 pl-11 pr-4 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60"
                  />
                </label>
                <div className="text-sm text-muted-foreground">
                  Showing <span className="font-semibold text-foreground">{filteredConnectors.length}</span> of {CLAUDE_CONNECTOR_COUNT}
                </div>
              </div>
            </div>

            <div className="lg:hidden mb-6 rounded-2xl border border-white/10 bg-card/60 p-4">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                Category
              </label>
              <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                className="h-12 w-full rounded-xl border border-white/10 bg-background/70 px-4 text-sm text-foreground outline-none focus:border-primary/60"
              >
                {mobileCategoryOptions.map((category) => (
                  <option key={category} value={category} className="bg-background text-foreground">
                    {category === "All"
                      ? `All connectors (${CLAUDE_CONNECTOR_COUNT})`
                      : `${category} (${categoryCountByName.get(category) ?? 0})`}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-8 lg:grid-cols-[18rem_1fr] lg:items-start">
              <aside className="hidden lg:block">
                <div className="sticky top-24 rounded-[2rem] border border-white/10 bg-card/60 p-5">
                  <div className="mb-5">
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                      Categories
                    </p>
                    <h3 className="mt-2 text-xl font-black tracking-tight">
                      Filter connectors
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedCategory("All")}
                    className={`mb-5 flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                      selectedCategory === "All"
                        ? "border-primary/50 bg-primary/15 text-primary"
                        : "border-white/10 bg-background/45 text-muted-foreground hover:border-primary/30 hover:text-foreground"
                    }`}
                  >
                    <span>All connectors</span>
                    <span className="font-mono text-xs">{CLAUDE_CONNECTOR_COUNT}</span>
                  </button>

                  <div className="space-y-6">
                    {categoryGroups.map((group) => (
                      <div key={group.name}>
                        <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-dim">
                          {group.name}
                        </h4>
                        <div className="space-y-1">
                          {group.categories.map((category) => (
                            <button
                              key={category}
                              type="button"
                              onClick={() => setSelectedCategory(category)}
                              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                                selectedCategory === category
                                  ? "bg-primary/15 text-primary"
                                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                              }`}
                            >
                              <span>{category}</span>
                              <span className="font-mono text-xs text-dim">
                                {categoryCountByName.get(category) ?? 0}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </aside>

              <div>
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">
                      {selectedCategory === "All" ? "All categories" : selectedCategory}
                    </p>
                    <h3 className="mt-1 text-2xl font-black tracking-tight">
                      {filteredConnectors.length} connectors
                    </h3>
                  </div>
                  {selectedCategory !== "All" && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory("All")}
                      className="text-sm font-semibold text-primary hover:text-primary/80"
                    >
                      Clear category
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredConnectors.map((connector) => (
                    <ClaudeConnectorMiniCard key={connector.slug} connector={connector} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-10 rounded-[2rem] border border-white/10 bg-card/60 p-6 sm:p-8 lg:grid-cols-[0.85fr_1.15fr] lg:p-10">
            <div>
              <Eyebrow>What it unlocks</Eyebrow>
              <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                The more Claude can see, the less you manage manually.
              </h2>
              <p className="mt-5 text-lg leading-8 text-muted-foreground">
                CloseDeals is designed for founders and sellers who do not want another CRM tab. Claude stays the interface. Connectors supply the context. CloseDeals turns that context into a durable, searchable sales operating system.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {capabilityHighlights.map((capability) => (
                <div key={capability} className="flex gap-3 rounded-2xl border border-white/10 bg-background/45 p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <p className="text-sm leading-6 text-muted-foreground">{capability}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 pb-20 pt-10 sm:px-6 lg:px-8 lg:pb-28">
          <div className="mx-auto max-w-4xl rounded-[2rem] border border-primary/25 bg-primary/10 p-8 text-center shadow-2xl shadow-primary/10 sm:p-10">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-primary">No CRM busywork</p>
            <h2 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">
              Connect Claude to everything. Let CloseDeals remember what matters for sales.
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
              Start with Claude and CloseDeals, then add any of the {CLAUDE_CONNECTOR_COUNT} Claude connectors as your sales engine needs more signal.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="glow-strong">
                <a href="/signup">Create your CloseDeals account</a>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/15 bg-background/40">
                <a href="/integrations/claude">Start with Claude</a>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </GradientShell>
  );
}
