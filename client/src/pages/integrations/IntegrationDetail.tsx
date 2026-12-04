import { useParams } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  LockKeyhole,
  MessageSquareText,
  Sparkles,
} from "lucide-react";
import { MarketingHeader } from "../../components/MarketingHeader";
import { Button } from "../../components/ui/button";
import {
  CLAUDE_CONNECTOR_COUNT,
  claudeConnectors,
  getClaudeConnector,
  type ClaudeConnector,
} from "../../data/claudeConnectors";
import {
  getIntegration,
  getRelatedIntegrations,
  type IntegrationPage,
} from "../../data/integrations";
import { usePageMeta } from "../../hooks/usePageMeta";
import {
  ClaudeConnectorMiniCard,
  Eyebrow,
  GradientShell,
  IntegrationIcon,
  IntegrationMiniCard,
  MarketingFooter,
} from "./IntegrationShared";

function NotFoundIntegration() {
  return (
    <GradientShell>
      <MarketingHeader />
      <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-5 py-20 text-center sm:px-6 lg:px-8">
        <Eyebrow>Integration not found</Eyebrow>
        <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl">
          That integration page is not available yet.
        </h1>
        <p className="mt-5 text-lg leading-8 text-muted-foreground">
          Explore the full integrations hub to see how Claude, CloseDeals, and connected tools work together.
        </p>
        <Button asChild size="lg" className="mt-8 glow">
          <a href="/integrations">Back to integrations</a>
        </Button>
      </main>
      <MarketingFooter />
    </GradientShell>
  );
}

function FeaturedIntegrationDetail({ integration }: { integration: IntegrationPage }) {
  const related = getRelatedIntegrations(integration);

  return (
    <GradientShell>
      <MarketingHeader />
      <main>
        <section className="px-5 pb-16 pt-32 sm:px-6 sm:pt-32 lg:px-8 lg:pb-24 lg:pt-28">
          <div className="mx-auto max-w-7xl">
            <a
              href="/integrations"
              className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to all integrations
            </a>

            <div className="mt-10 grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
              <div>
                <Eyebrow>{integration.category}</Eyebrow>
                <div className="mt-7 flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary glow">
                    <IntegrationIcon icon={integration.icon} className="h-8 w-8" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-primary">{integration.badge}</p>
                    <h1 className="text-4xl font-black tracking-tight sm:text-5xl">{integration.name}</h1>
                  </div>
                </div>
                <h2 className="mt-8 max-w-4xl text-5xl font-black leading-[0.98] tracking-tight sm:text-6xl">
                  {integration.headline}
                </h2>
                <p className="mt-7 max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl">
                  {integration.summary}
                </p>
                <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                  <Button asChild size="lg" className="glow-strong">
                    <a href="/signup">
                      Start with CloseDeals
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="border-white/15 bg-background/40">
                    <a href="#how-to-use">How to use it</a>
                  </Button>
                </div>
              </div>

              <div className="rounded-[2rem] border border-white/10 bg-card/70 p-5 shadow-2xl shadow-primary/10 backdrop-blur">
                <div className="rounded-[1.5rem] border border-primary/20 bg-background/60 p-5">
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Best for</p>
                      <h3 className="mt-2 text-2xl font-black tracking-tight">Sales jobs this powers</h3>
                    </div>
                    <Sparkles className="h-6 w-6 text-primary" />
                  </div>
                  <div className="grid gap-3">
                    {integration.bestFor.map((item) => (
                      <div key={item} className="flex gap-3 rounded-2xl border border-white/10 bg-secondary/50 p-4">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                        <p className="text-sm leading-6 text-muted-foreground">{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 max-w-3xl">
              <Eyebrow>Capabilities</Eyebrow>
              <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                What CloseDeals can do with {integration.shortName}.
              </h2>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              {integration.primaryCapabilities.map((capability) => (
                <div key={capability} className="flex gap-4 rounded-2xl border border-white/10 bg-card/60 p-5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <p className="text-base leading-7 text-muted-foreground">{capability}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-3">
            {integration.capabilityGroups.map((group) => (
              <div key={group.title} className="rounded-2xl border border-white/10 bg-card/60 p-6">
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Database className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-black tracking-tight">{group.title}</h3>
                <p className="mt-4 text-sm leading-6 text-muted-foreground">{group.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-to-use" className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-2">
            <div className="rounded-[2rem] border border-white/10 bg-card/60 p-6 sm:p-8">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MessageSquareText className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Use it in Claude</p>
                  <h2 className="text-2xl font-black tracking-tight">Setup flow</h2>
                </div>
              </div>
              <div className="space-y-4">
                {integration.usageSteps.map((step, index) => (
                  <div key={step.title} className="flex gap-4 rounded-2xl border border-white/10 bg-background/45 p-4">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary">
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground">{step.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-primary/20 bg-primary/10 p-6 sm:p-8">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Try these prompts</p>
                  <h2 className="text-2xl font-black tracking-tight">Example prompts</h2>
                </div>
              </div>
              <div className="space-y-3">
                {integration.examplePrompts.map((prompt) => (
                  <div key={prompt} className="rounded-2xl border border-white/10 bg-background/55 p-4">
                    <p className="text-sm leading-6 text-foreground">“{prompt}”</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-[2rem] border border-white/10 bg-card/60 p-6 sm:p-8">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Data flow</p>
                  <h2 className="text-2xl font-black tracking-tight">What gets handled</h2>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {integration.dataNotes.map((note) => (
                  <div key={note.label} className="rounded-2xl border border-white/10 bg-background/45 p-4">
                    <h3 className="text-sm font-black tracking-tight text-foreground">{note.label}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{note.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-card/60 p-6 sm:p-8">
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <LockKeyhole className="h-5 w-5" />
              </div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Transparency</p>
              <h2 className="mt-3 text-2xl font-black tracking-tight">Permission-aware by design</h2>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">{integration.privacyNote}</p>
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
            <div className="mx-auto max-w-7xl">
              <div className="mb-8 max-w-3xl">
                <Eyebrow>Related integrations</Eyebrow>
                <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                  Connect the surrounding signal.
                </h2>
              </div>
              <div className="grid gap-5 md:grid-cols-3">
                {related.map((item) => (
                  <IntegrationMiniCard key={item.slug} integration={item} />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <MarketingFooter />
    </GradientShell>
  );
}

type ConnectorSalesUseCase = {
  title: string;
  description: string;
};

const connectorSalesUseCaseOverrides: Record<string, ConnectorSalesUseCase[]> = {
  bitly: [
    {
      title: "Create trackable outreach links",
      description:
        "Create Bitly short links for email sequences, LinkedIn messages, landing pages, one-pagers, demo links, proposals, and event assets so every asset can carry its own campaign context.",
    },
    {
      title: "Compare messaging angles",
      description:
        "Use branded links, custom back-halves, tags, and UTM parameters to separate value propositions, industries, personas, channels, or sales plays, then compare which angles earn engagement.",
    },
    {
      title: "Measure link and QR engagement",
      description:
        "Pull click and scan analytics into account research to see which offers, assets, events, or calls to action are getting attention.",
    },
    {
      title: "Bulk-create campaign links",
      description:
        "Generate batches of consistent links for webinars, product launches, field events, direct mail, partner campaigns, and outbound experiments without leaving Claude.",
    },
    {
      title: "Manage live campaign links",
      description:
        "Update destinations, titles, tags, archive status, or link details when a campaign changes so sellers do not keep sharing stale assets.",
    },
    {
      title: "Personalize links by account",
      description:
        "Create account-specific links or QR codes with readable back-halves, tags, titles, and domains so CloseDeals can tie engagement back to the right opportunity.",
    },
    {
      title: "Turn engagement into next steps",
      description:
        "Use click, scan, referrer, device, location, and campaign performance signals to create follow-up tasks, update account notes, and identify the assets worth reusing.",
    },
  ],
  supabase: [
    {
      title: "Research product usage by account",
      description:
        "Use Postgres data, product events, auth records, and storage metadata to understand adoption, activation, and account health before a sales or renewal conversation.",
    },
    {
      title: "Spot technical implementation blockers",
      description:
        "Use schema, auth, storage, and realtime context to identify integration risks, onboarding gaps, or proof-of-concept dependencies for technical buyers.",
    },
    {
      title: "Build account-specific data briefs",
      description:
        "Summarize customer records, workspace activity, feature usage, and support-relevant data into CloseDeals account notes and executive-ready briefs.",
    },
    {
      title: "Connect backend evidence to deals",
      description:
        "Tie database evidence to opportunities, expansion hypotheses, success criteria, and next-step tasks without asking sellers to inspect the backend manually.",
    },
    {
      title: "Answer buyer security and architecture questions",
      description:
        "Use technical context to prepare accurate answers about data flows, permissions, authentication, storage, and operational readiness.",
    },
  ],
  slack: [
    {
      title: "Mine channel history for account signal",
      description:
        "Search customer channels, implementation rooms, support escalations, and internal deal threads for pain points, champions, blockers, and next steps.",
    },
    {
      title: "Turn Slack activity into sales memory",
      description:
        "Summarize decisions, commitments, objections, owner changes, and deal context from Slack conversations into CloseDeals account notes.",
    },
    {
      title: "Create stakeholder-ready updates",
      description:
        "Draft channel updates, internal handoffs, executive summaries, and customer-facing follow-ups from the latest conversation context.",
    },
    {
      title: "Detect urgency and risk",
      description:
        "Use response patterns, unresolved questions, escalation language, and customer sentiment in Slack to flag risks or buying intent.",
    },
  ],
  fireflies: [
    {
      title: "Extract sales signals from calls",
      description:
        "Use meeting transcripts to capture pain points, objections, competitors, decision criteria, next steps, stakeholders, and buyer language.",
    },
    {
      title: "Create follow-up from transcripts",
      description:
        "Draft recap emails, action-item lists, opportunity notes, and mutual action plan updates from the actual call conversation.",
    },
    {
      title: "Coach reps with call evidence",
      description:
        "Identify talk-listen patterns, missed questions, recurring objections, and strong moments that can improve future discovery calls.",
    },
    {
      title: "Search historical conversations",
      description:
        "Find prior commitments, old objections, product requests, and stakeholder preferences across past meeting transcripts.",
    },
  ],
  "otter-ai": [
    {
      title: "Summarize live meeting notes",
      description:
        "Turn live notes, summaries, and transcript excerpts into CloseDeals meeting records, tasks, and follow-up drafts.",
    },
    {
      title: "Recover buyer commitments",
      description:
        "Search transcripts for promised actions, decision dates, stakeholders, budget comments, and requested resources.",
    },
    {
      title: "Build account memory from conversations",
      description:
        "Convert recurring themes from calls into durable account context that future briefs and email drafts can reuse.",
    },
    {
      title: "Prepare for the next meeting",
      description:
        "Use previous call notes to create agendas, open questions, risk notes, and stakeholder-specific talking points.",
    },
  ],
  intercom: [
    {
      title: "Turn support conversations into account intelligence",
      description:
        "Summarize customer chats, support themes, product friction, feature requests, and sentiment into renewal and expansion context.",
    },
    {
      title: "Detect expansion and churn signals",
      description:
        "Use conversation history, unresolved tickets, usage questions, and repeated requests to spot upsell opportunities or retention risk.",
    },
    {
      title: "Prepare customer-facing follow-up",
      description:
        "Draft messages that acknowledge known issues, share relevant resources, and connect support context to the sales or success plan.",
    },
    {
      title: "Brief sellers before account calls",
      description:
        "Create concise account briefs from recent conversations, ticket themes, and open support items before a rep contacts the customer.",
    },
  ],
  "apollo-io": [
    {
      title: "Find and enrich target buyers",
      description:
        "Use prospect, company, title, and contact data to identify the right people to contact for a segment, territory, or account list.",
    },
    {
      title: "Build outbound account plans",
      description:
        "Turn buyer data into persona maps, outreach sequences, call prep, and CloseDeals tasks for target accounts.",
    },
    {
      title: "Prioritize by fit and intent",
      description:
        "Use firmographic, role, and prospecting context to focus sellers on the accounts and contacts most likely to respond.",
    },
    {
      title: "Personalize at the contact level",
      description:
        "Generate role-specific messaging, value propositions, and next-best actions from prospect and company attributes.",
    },
  ],
  clay: [
    {
      title: "Research prospects at scale",
      description:
        "Use enrichment, web research, and source data to build account intelligence for target lists without manual spreadsheet work.",
    },
    {
      title: "Generate personalized outreach inputs",
      description:
        "Turn enriched company, contact, job, funding, technology, and intent signals into emails, call openers, and LinkedIn messages.",
    },
    {
      title: "Score accounts from multiple signals",
      description:
        "Combine enrichment fields, buying triggers, company changes, and web research into prioritization notes for CloseDeals.",
    },
    {
      title: "Operationalize list building",
      description:
        "Create repeatable research workflows that feed contacts, companies, account notes, and next steps into the sales intelligence layer.",
    },
  ],
  hubspot: [
    {
      title: "Read CRM context before outreach",
      description:
        "Use contacts, companies, deals, notes, emails, lifecycle stages, and activity history to understand where an account stands.",
    },
    {
      title: "Update CRM-adjacent sales memory",
      description:
        "Convert HubSpot context into CloseDeals briefs, tasks, follow-up drafts, relationship maps, and pipeline review notes.",
    },
    {
      title: "Spot stale or risky deals",
      description:
        "Use activity gaps, missing next steps, stage changes, and contact engagement to flag opportunities that need rep attention.",
    },
    {
      title: "Personalize lifecycle messaging",
      description:
        "Use lifecycle stage, campaign membership, product interest, and deal context to draft the right message for the right buyer.",
    },
  ],
  g2: [
    {
      title: "Use buyer intent in account prioritization",
      description:
        "Identify accounts researching your category, competitors, or alternatives, then create CloseDeals tasks and outreach angles.",
    },
    {
      title: "Turn reviews into messaging",
      description:
        "Extract customer language, pain points, objections, competitor comparisons, and proof points from review data.",
    },
    {
      title: "Build competitive battlecards",
      description:
        "Use category and competitor research to create talk tracks, objection handling, and account-specific positioning.",
    },
    {
      title: "Detect active buying committees",
      description:
        "Use intent and research activity to infer which accounts may be evaluating solutions and what topics they care about.",
    },
  ],
  "common-room": [
    {
      title: "Unify community and product signals",
      description:
        "Use community engagement, product activity, support context, and social signals to identify high-intent accounts and champions.",
    },
    {
      title: "Find warm outreach hooks",
      description:
        "Turn posts, events, product usage, and community conversations into context-rich emails and account briefs.",
    },
    {
      title: "Detect buying committees outside the CRM",
      description:
        "Surface stakeholders who are active in communities, support channels, product usage, or social discussions before a formal opportunity exists.",
    },
    {
      title: "Prioritize GTM follow-up",
      description:
        "Convert signal strength, engagement type, and account fit into next-best actions for reps.",
    },
  ],
  crossbeam: [
    {
      title: "Find partner-sourced opportunities",
      description:
        "Use account overlaps, partner customer lists, and ecosystem data to identify co-selling opportunities and warm paths into accounts.",
    },
    {
      title: "Map partner influence",
      description:
        "Summarize which partners know an account, where overlap exists, and what evidence supports a partner-assisted motion.",
    },
    {
      title: "Prepare co-sell plays",
      description:
        "Turn partner context into intro requests, joint account plans, partner notes, and follow-up tasks in CloseDeals.",
    },
    {
      title: "Prioritize ecosystem accounts",
      description:
        "Use overlap strength, account tier, and shared customers to focus sales teams on accounts where partners can accelerate trust.",
    },
  ],
  notion: [
    {
      title: "Search workspace knowledge for deal context",
      description:
        "Find notes, docs, wikis, databases, meeting summaries, and project pages that contain account history or buyer-specific knowledge.",
    },
    {
      title: "Turn docs into structured sales memory",
      description:
        "Convert Notion content into account briefs, tasks, mutual action plans, stakeholder notes, and follow-up drafts.",
    },
    {
      title: "Create reusable account playbooks",
      description:
        "Use workspace knowledge to build repeatable discovery plans, onboarding checklists, and vertical-specific sales guides.",
    },
    {
      title: "Keep internal knowledge close to the deal",
      description:
        "Summarize relevant product, support, implementation, and marketing docs where a rep can act on them.",
    },
  ],
  airtable: [
    {
      title: "Use structured tables as sales context",
      description:
        "Read account lists, campaign calendars, event rosters, partner maps, research tables, or operations trackers as CloseDeals context.",
    },
    {
      title: "Turn records into next steps",
      description:
        "Convert rows, statuses, owners, dates, and fields into sales tasks, follow-up notes, and pipeline review updates.",
    },
    {
      title: "Coordinate GTM operations",
      description:
        "Use Airtable bases to align campaigns, content, events, partnerships, customer research, and rep follow-through.",
    },
    {
      title: "Summarize account-specific data",
      description:
        "Pull the records tied to an account or segment and generate a concise brief for outreach or review.",
    },
  ],
  surveymonkey: [
    {
      title: "Turn survey responses into buyer insight",
      description:
        "Analyze survey answers for pain points, objections, buying criteria, satisfaction, feature demand, and messaging themes.",
    },
    {
      title: "Segment accounts by feedback",
      description:
        "Group responses by persona, account, industry, lifecycle stage, or sentiment so sellers know which angle to use.",
    },
    {
      title: "Create follow-up from responses",
      description:
        "Generate account notes, outreach tasks, customer interview prompts, and campaign recommendations from survey results.",
    },
    {
      title: "Validate messaging angles",
      description:
        "Use response patterns to compare offers, objections, positioning, and value propositions before scaling outreach.",
    },
  ],
  linear: [
    {
      title: "Connect product work to customer conversations",
      description:
        "Use issues, projects, labels, owners, and status to answer customer questions about bugs, roadmap items, and implementation work.",
    },
    {
      title: "Track deal-critical engineering dependencies",
      description:
        "Identify blockers, target dates, open issues, and owners tied to a proof of concept, security review, or customer commitment.",
    },
    {
      title: "Prepare technical account updates",
      description:
        "Summarize product progress into customer-facing language that sales and success teams can use in follow-up.",
    },
    {
      title: "Turn product signals into sales tasks",
      description:
        "Create CloseDeals notes and reminders when shipped work, delayed issues, or customer-requested features affect an opportunity.",
    },
  ],
};

const categorySalesIntelligenceUseCases: Record<string, ConnectorSalesUseCase[]> = {
  "AI and ML": [
    {
      title: "Enrich account research",
      description:
        "Use model output, media analysis, or AI-generated summaries to add context to account briefs, buyer education, and competitive positioning.",
    },
    {
      title: "Create personalized sales assets",
      description:
        "Turn generated audio, video, images, or model responses into buyer-specific demos, explainers, talk tracks, and follow-up material.",
    },
  ],
  "Automation and Integration": [
    {
      title: "Automate sales handoffs",
      description:
        "Move signals, tasks, notes, forms, and status changes between tools so no follow-up gets stranded outside the deal workflow.",
    },
    {
      title: "Trigger playbooks from events",
      description:
        "Use workflow triggers to create CloseDeals tasks, update account context, or start a rep action when the connected system changes.",
    },
  ],
  "CMS and Web Building": [
    {
      title: "Read website and content context",
      description:
        "Use pages, launches, CMS content, and web assets to understand a prospect's positioning, messaging, audience, and current priorities.",
    },
    {
      title: "Personalize buyer-facing content",
      description:
        "Prepare landing pages, proof points, resource hubs, and campaign pages that map to the account's industry, role, or buying stage.",
    },
  ],
  "Calendar and Scheduling": [
    {
      title: "Prepare for upcoming meetings",
      description:
        "Use calendar context to build agendas, prep briefs, stakeholder maps, and account reminders before a call starts.",
    },
    {
      title: "Protect follow-up timing",
      description:
        "Create reminders, next steps, and meeting recaps that keep deal momentum tied to the actual timeline.",
    },
  ],
  "Cloud and Infrastructure": [
    {
      title: "Understand technical fit",
      description:
        "Use infrastructure, deployment, database, or app context to prepare technical discovery, proof-of-concept plans, and implementation guidance.",
    },
    {
      title: "Spot implementation blockers",
      description:
        "Find architecture details, environments, usage constraints, and integration risks that could slow procurement, security review, or onboarding.",
    },
  ],
  Communication: [
    {
      title: "Mine conversations for sales signals",
      description:
        "Extract objections, pain points, competitors, priorities, stakeholders, commitments, and buying signals from messages, calls, and transcripts.",
    },
    {
      title: "Generate context-aware follow-up",
      description:
        "Draft replies, recap notes, and next-step emails that reuse the account's actual language and relationship history.",
    },
  ],
  "Customer Support": [
    {
      title: "Surface customer health signals",
      description:
        "Use tickets, escalations, bugs, feedback, and response history to identify renewal risk, expansion opportunities, and open customer commitments.",
    },
    {
      title: "Brief sales before renewal calls",
      description:
        "Summarize support themes, unresolved issues, and product friction so account teams can walk into customer conversations prepared.",
    },
  ],
  "Data and Analytics": [
    {
      title: "Bring product and usage data into account plans",
      description:
        "Use warehouse, BI, analytics, and reporting data to understand adoption, engagement, account health, and expansion signals.",
    },
    {
      title: "Answer pipeline questions with evidence",
      description:
        "Turn metrics, cohorts, dashboards, and trend lines into sales briefs, executive summaries, and deal-review insights.",
    },
  ],
  "Design and Creative": [
    {
      title: "Build personalized creative",
      description:
        "Create or review sales visuals, product mockups, social assets, campaign variants, and buyer-specific collateral.",
    },
    {
      title: "Review assets against the deal strategy",
      description:
        "Compare creative, decks, and brand assets to the target persona, buying committee, and current sales narrative.",
    },
  ],
  "Desktop Automation": [
    {
      title: "Use local context safely",
      description:
        "Bring approved local files, app state, and browser context into Claude so CloseDeals can preserve only the sales-relevant outcome.",
    },
    {
      title: "Reduce manual sales operations work",
      description:
        "Automate repetitive copy, research, file review, and data-transfer steps that otherwise slow down account work.",
    },
  ],
  "Development Tools": [
    {
      title: "Answer technical buyer questions",
      description:
        "Use issues, pull requests, docs, repos, roadmaps, and changelogs to respond accurately during technical discovery.",
    },
    {
      title: "Plan implementation and onboarding",
      description:
        "Turn engineering context into proof-of-concept plans, success criteria, dependencies, and mutual action plan tasks.",
    },
  ],
  "Documents and Files": [
    {
      title: "Search deal documents",
      description:
        "Find the exact contracts, decks, proposals, PDFs, one-pagers, security docs, and customer artifacts needed for a deal.",
    },
    {
      title: "Extract commitments and proof points",
      description:
        "Turn document content into renewal risks, negotiation notes, action items, implementation requirements, and reusable sales evidence.",
    },
  ],
  Education: [
    {
      title: "Create enablement content",
      description:
        "Turn learning material into customer onboarding guides, rep training, sales talk tracks, and buyer education assets.",
    },
    {
      title: "Map training to customer success",
      description:
        "Use course, lesson, or learning context to identify what customers need to adopt the product successfully.",
    },
    {
      title: "Identify education-led expansion paths",
      description:
        "Use training completion, course demand, and learning needs to spot onboarding gaps, adoption opportunities, and expansion plays.",
    },
  ],
  Entertainment: [
    {
      title: "Research audience and partnership context",
      description:
        "Use media, creator, entertainment, or event signals to plan campaigns, partnerships, sponsorships, and relationship-building moments.",
    },
    {
      title: "Personalize outreach around shared interests",
      description:
        "Turn relevant media or event context into warmer emails, account briefs, and campaign angles.",
    },
  ],
  "Finance and Trading": [
    {
      title: "Add revenue and procurement context",
      description:
        "Use payments, billing, finance, market, or investor data to understand deal value, risk, procurement status, and account momentum.",
    },
    {
      title: "Prepare commercial conversations",
      description:
        "Turn financial signals into renewal briefs, pricing context, expansion analysis, and executive account updates.",
    },
  ],
  "Government and Nonprofit": [
    {
      title: "Research public-sector context",
      description:
        "Use policy, grants, procurement, civic, or nonprofit data to understand buying processes and mission-specific priorities.",
    },
    {
      title: "Support specialized proposals",
      description:
        "Turn government or nonprofit context into compliant messaging, stakeholder briefs, and proposal inputs.",
    },
  ],
  "Healthcare and Life Sciences": [
    {
      title: "Prepare regulated-market research",
      description:
        "Use clinical, life-sciences, health, and regulatory context to support consultative selling into complex accounts.",
    },
    {
      title: "Translate domain context for sales teams",
      description:
        "Turn healthcare and life-sciences data into plain-language account briefs, buyer questions, and risk notes.",
    },
  ],
  Jobs: [
    {
      title: "Detect hiring and growth signals",
      description:
        "Use job posts, role changes, and workforce signals to infer priorities, budget, expansion, and organizational change.",
    },
    {
      title: "Map stakeholders and teams",
      description:
        "Turn hiring context into persona research, account segmentation, and sales messaging by department.",
    },
  ],
  Legal: [
    {
      title: "Find legal and procurement blockers",
      description:
        "Use contracts, legal research, terms, policies, and compliance context to identify risks that could slow the deal.",
    },
    {
      title: "Prepare negotiation context",
      description:
        "Summarize legal obligations, redlines, clause patterns, and procurement notes so sales teams can navigate deal review.",
    },
  ],
  "Lifestyle and Local": [
    {
      title: "Plan local-market sales moments",
      description:
        "Use local context, venues, hospitality, services, and regional data to support field sales, events, and relationship building.",
    },
    {
      title: "Personalize by geography",
      description:
        "Turn local signals into account briefs, outreach hooks, and event follow-up for territory-based sales.",
    },
  ],
  "Marketing and Sales": [
    {
      title: "Prioritize accounts and buyers",
      description:
        "Use enrichment, intent, CRM, campaign, review, and GTM data to decide who to contact, why now, and with what message.",
    },
    {
      title: "Personalize outreach at scale",
      description:
        "Turn source data into persona-specific emails, messaging angles, account briefs, and next-best actions.",
    },
    {
      title: "Measure campaign impact on pipeline",
      description:
        "Connect campaign or engagement data to CloseDeals notes, tasks, opportunities, and sales play recommendations.",
    },
  ],
  "Observability and Monitoring": [
    {
      title: "Track customer risk from product health",
      description:
        "Use incidents, errors, uptime, logs, and monitoring data to understand customer impact before account conversations.",
    },
    {
      title: "Support technical account management",
      description:
        "Turn operational signals into renewal prep, escalation summaries, and implementation follow-up.",
    },
  ],
  Productivity: [
    {
      title: "Turn notes and tasks into sales memory",
      description:
        "Use notes, wikis, tasks, forms, and knowledge bases to create structured relationship history and follow-through.",
    },
    {
      title: "Centralize scattered account context",
      description:
        "Summarize workspace content and save the parts that matter to an account, opportunity, or stakeholder.",
    },
  ],
  "Project Management": [
    {
      title: "Run mutual action plans",
      description:
        "Use projects, tasks, milestones, and dependencies to keep implementation, onboarding, and deal-closing work on track.",
    },
    {
      title: "Expose blockers and owners",
      description:
        "Turn project context into owner lists, risk summaries, next steps, and customer-facing status updates.",
    },
  ],
  "Research and Academic": [
    {
      title: "Support evidence-based selling",
      description:
        "Use papers, publications, datasets, and research notes to strengthen consultative selling and buyer education.",
    },
    {
      title: "Summarize complex evidence",
      description:
        "Turn research context into plain-language proof points, discovery questions, and follow-up content.",
    },
  ],
  SAP: [
    {
      title: "Connect enterprise operations context",
      description:
        "Use ERP, procurement, finance, supply chain, and operations data to prepare enterprise account plans.",
    },
    {
      title: "Support complex implementation planning",
      description:
        "Turn SAP context into stakeholder questions, risk notes, dependencies, and onboarding tasks.",
    },
  ],
  "SEO and Web": [
    {
      title: "Understand demand and buyer intent",
      description:
        "Use search, site, content, visibility, link, and web analytics signals to understand what buyers are researching.",
    },
    {
      title: "Track campaign and content engagement",
      description:
        "Connect link, QR, UTM, traffic, content, or web performance signals to accounts, opportunities, and sales plays.",
    },
    {
      title: "Improve positioning from web evidence",
      description:
        "Use website and SEO context to compare messaging, identify intent themes, and tune outreach angles.",
    },
  ],
  Security: [
    {
      title: "Answer security-review questions",
      description:
        "Use trust, vulnerability, compliance, and policy context to prepare accurate answers for security-heavy deals.",
    },
    {
      title: "Reduce procurement friction",
      description:
        "Turn security context into review packets, risk notes, and follow-up tasks for legal, IT, and procurement stakeholders.",
    },
  ],
  "Ticketing and Events": [
    {
      title: "Plan field and event sales motions",
      description:
        "Use attendance, registration, tickets, and event context to identify prospects, prepare meetings, and trigger follow-up.",
    },
    {
      title: "Measure event engagement",
      description:
        "Turn event participation into account notes, outreach priorities, and post-event sales plays.",
    },
  ],
  Travel: [
    {
      title: "Coordinate in-person selling",
      description:
        "Use travel, lodging, logistics, and location context to plan conferences, territory visits, and customer meetings.",
    },
    {
      title: "Create travel-aware follow-up",
      description:
        "Turn trip details into meeting prep, reminders, local account notes, and field-sales next steps.",
    },
  ],
};

const keywordSalesUseCaseRules: Array<{ matches: string[]; useCases: ConnectorSalesUseCase[] }> = [
  {
    matches: ["short link", "short url", "branded short", "qr code", "click analytics", "utm", "link management"],
    useCases: [
      {
        title: "Create measurable campaign assets",
        description:
          "Create short links, QR codes, campaign URLs, or tracked assets that make outreach, events, and content engagement measurable.",
      },
      {
        title: "Compare channels and messages",
        description:
          "Separate links by persona, channel, sequence, asset, or value proposition, then use engagement data to see what resonates.",
      },
    ],
  },
  {
    matches: ["meeting", "transcript", "recording", "call", "conversation"],
    useCases: [
      {
        title: "Extract buyer language",
        description:
          "Turn calls and conversations into objections, pain points, buying criteria, stakeholder quotes, and next steps.",
      },
      {
        title: "Coach the next interaction",
        description:
          "Use prior conversation context to draft follow-up, prep meeting agendas, and improve sales coaching.",
      },
    ],
  },
  {
    matches: ["email", "inbox", "reply", "gmail"],
    useCases: [
      {
        title: "Calibrate outreach voice",
        description:
          "Use past emails and replies to learn tone, relationship history, and buyer-specific follow-up style.",
      },
      {
        title: "Detect active opportunities",
        description:
          "Find threads with unanswered questions, next-step commitments, stalled deals, or buying intent.",
      },
    ],
  },
  {
    matches: ["crm", "lead", "prospect", "enrichment", "intent", "campaign"],
    useCases: [
      {
        title: "Prioritize sales plays",
        description:
          "Use enrichment, intent, activity, and campaign context to rank accounts and recommend the next sales action.",
      },
      {
        title: "Personalize by persona and segment",
        description:
          "Turn GTM data into account-specific messaging, contact strategy, and territory planning.",
      },
    ],
  },
  {
    matches: ["support", "ticket", "helpdesk", "customer feedback", "bug"],
    useCases: [
      {
        title: "Detect renewal risk",
        description:
          "Use support volume, open issues, escalation themes, and product friction to prepare renewal or success conversations.",
      },
      {
        title: "Find expansion opportunities",
        description:
          "Identify recurring feature requests, usage patterns, or success stories that point to expansion potential.",
      },
    ],
  },
  {
    matches: ["database", "postgres", "sql", "warehouse", "analytics", "dashboard", "bi", "metric"],
    useCases: [
      {
        title: "Use data as account evidence",
        description:
          "Bring product usage, revenue, adoption, activation, and account-health metrics into sales briefs and pipeline reviews.",
      },
      {
        title: "Investigate account trends",
        description:
          "Ask questions across data sources to find adoption gaps, expansion triggers, and customer behavior changes.",
      },
    ],
  },
  {
    matches: ["contract", "legal", "compliance", "policy", "terms"],
    useCases: [
      {
        title: "Reduce legal-cycle surprises",
        description:
          "Search contracts, terms, policies, and legal notes for obligations, blockers, renewal clauses, and procurement constraints.",
      },
      {
        title: "Prepare negotiation follow-up",
        description:
          "Summarize risk, redlines, approvals, and open legal questions into sales next steps.",
      },
    ],
  },
  {
    matches: ["doc", "file", "pdf", "deck", "proposal", "presentation", "drive", "notion", "wiki"],
    useCases: [
      {
        title: "Find the right proof",
        description:
          "Search documents and knowledge bases for proof points, case studies, one-pagers, proposals, and technical answers.",
      },
      {
        title: "Turn content into deal artifacts",
        description:
          "Convert document context into briefs, follow-up emails, mutual action plans, and stakeholder summaries.",
      },
    ],
  },
  {
    matches: ["payment", "billing", "invoice", "revenue", "subscription", "stripe"],
    useCases: [
      {
        title: "Understand commercial health",
        description:
          "Use billing, revenue, subscription, and payment context to prepare renewal, expansion, and collections conversations.",
      },
      {
        title: "Spot account changes",
        description:
          "Detect upgrades, downgrades, invoice issues, payment failures, and purchasing behavior that may affect the deal.",
      },
    ],
  },
  {
    matches: ["project", "task", "jira", "linear", "asana", "trello", "milestone"],
    useCases: [
      {
        title: "Keep action plans moving",
        description:
          "Turn tasks, issues, owners, dates, and dependencies into mutual action plans and implementation updates.",
      },
      {
        title: "Identify execution blockers",
        description:
          "Find delayed work, missing owners, risks, and unresolved dependencies before they affect a customer conversation.",
      },
    ],
  },
  {
    matches: ["shopify", "store", "e-commerce", "ecommerce", "order", "inventory", "product catalog", "cart"],
    useCases: [
      {
        title: "Use commerce behavior as account signal",
        description:
          "Use order, product, inventory, and storefront context to understand customer demand, merchandising priorities, and revenue moments.",
      },
      {
        title: "Personalize commerce outreach",
        description:
          "Turn product, category, cart, and order signals into relevant follow-up, campaign ideas, and account recommendations.",
      },
    ],
  },
  {
    matches: ["social", "community", "slack", "discord", "forum", "channel", "reddit"],
    useCases: [
      {
        title: "Detect community buying signals",
        description:
          "Use community posts, channels, replies, questions, and engagement to find champions, objections, product interest, and warm outreach hooks.",
      },
      {
        title: "Summarize stakeholder conversations",
        description:
          "Turn public or internal discussion context into account notes, relationship maps, and follow-up drafts.",
      },
    ],
  },
  {
    matches: ["sms", "whatsapp", "phone", "voice", "voicemail", "rcs", "imessage", "programmable messaging"],
    useCases: [
      {
        title: "Support multi-channel outreach",
        description:
          "Use phone, SMS, WhatsApp, and messaging context to coordinate sales touches across channels and preserve response history.",
      },
      {
        title: "Analyze voice and message response patterns",
        description:
          "Turn missed calls, replies, transcripts, and message engagement into follow-up timing, objection notes, and account tasks.",
      },
    ],
  },
  {
    matches: ["seo", "keyword", "backlink", "search visibility", "brand visibility", "paid-search", "site audit"],
    useCases: [
      {
        title: "Translate search demand into sales plays",
        description:
          "Use keyword, backlink, site, paid-search, and AI-search visibility data to understand demand, intent, and competitor pressure.",
      },
      {
        title: "Tune outreach with market language",
        description:
          "Turn search themes and competitor findings into messaging angles, talk tracks, account briefs, and content recommendations.",
      },
    ],
  },
  {
    matches: ["website", "cms", "landing page", "web content", "wordpress", "webflow", "wix", "content management"],
    useCases: [
      {
        title: "Read buyer-facing content",
        description:
          "Use site pages, CMS entries, landing pages, launches, and content updates to understand positioning, priorities, and current campaigns.",
      },
      {
        title: "Create account-specific content ideas",
        description:
          "Turn website and CMS context into landing page recommendations, proof points, follow-up assets, and campaign briefs.",
      },
    ],
  },
  {
    matches: ["form", "survey", "response", "submission", "feedback", "interview", "user research"],
    useCases: [
      {
        title: "Turn feedback into voice-of-customer insight",
        description:
          "Use submissions, survey results, interviews, and feedback themes to capture customer language, pain points, and buying criteria.",
      },
      {
        title: "Create follow-up from responses",
        description:
          "Convert feedback into account notes, outreach tasks, customer research summaries, and messaging tests.",
      },
    ],
  },
  {
    matches: ["partner", "affiliate", "co-selling", "ecosystem", "crossbeam", "reseller", "channel partner"],
    useCases: [
      {
        title: "Find warm partner paths",
        description:
          "Use partner overlap, affiliate data, reseller context, and ecosystem signals to identify accounts where trust can be accelerated.",
      },
      {
        title: "Create co-sell action plans",
        description:
          "Turn partner context into intro requests, joint account notes, partner-sourced opportunity tasks, and follow-up sequences.",
      },
    ],
  },
  {
    matches: ["calendar", "schedule", "availability", "booking", "appointment", "meeting coordination"],
    useCases: [
      {
        title: "Coordinate meeting momentum",
        description:
          "Use availability, bookings, calendar events, and appointment context to prepare agendas and keep follow-up tied to dates.",
      },
      {
        title: "Protect next-step timing",
        description:
          "Turn scheduling context into reminders, prep notes, stakeholder tasks, and deal timeline updates.",
      },
    ],
  },
  {
    matches: ["travel", "hotel", "flight", "ride", "route", "map", "geocoding", "traffic", "local", "venue"],
    useCases: [
      {
        title: "Plan field sales activity",
        description:
          "Use travel, route, location, hotel, venue, and traffic context to plan meetings, conferences, customer visits, and territory coverage.",
      },
      {
        title: "Create location-aware outreach",
        description:
          "Turn local context into account notes, event follow-up, meeting prep, and relationship-building ideas.",
      },
    ],
  },
  {
    matches: ["domain", "dns", "hosting", "deployment", "serverless", "cdn", "edge"],
    useCases: [
      {
        title: "Connect web operations to revenue work",
        description:
          "Use domain, DNS, deployment, hosting, CDN, and edge context to support launch planning, technical discovery, and customer implementation.",
      },
      {
        title: "Identify launch and implementation risks",
        description:
          "Turn web infrastructure details into blocker notes, technical tasks, and account-specific project updates.",
      },
    ],
  },
  {
    matches: ["cloud", "aws", "azure", "gcp", "kubernetes", "container", "compute", "infrastructure"],
    useCases: [
      {
        title: "Prepare technical discovery",
        description:
          "Use cloud, infrastructure, compute, and deployment context to understand architecture, buying constraints, and proof-of-concept needs.",
      },
      {
        title: "Translate implementation context for sellers",
        description:
          "Turn infrastructure findings into simple account briefs, risk notes, and technical follow-up questions.",
      },
    ],
  },
  {
    matches: ["security", "vulnerability", "threat", "scam", "privacy", "zero trust", "firewall", "appsec"],
    useCases: [
      {
        title: "Prepare security reviews",
        description:
          "Use vulnerability, privacy, threat, firewall, and security posture context to answer buyer questions and reduce procurement friction.",
      },
      {
        title: "Turn security findings into deal tasks",
        description:
          "Convert risk context into owner assignments, review notes, remediation follow-up, and customer-facing status updates.",
      },
    ],
  },
  {
    matches: ["incident", "observability", "monitoring", "log", "metrics", "trace", "error", "uptime", "alert"],
    useCases: [
      {
        title: "Detect customer risk from product health",
        description:
          "Use incidents, alerts, errors, logs, traces, uptime, and metrics to understand customer impact before renewal or success conversations.",
      },
      {
        title: "Create technical account updates",
        description:
          "Translate operational signals into customer-ready summaries, internal escalation notes, and follow-up tasks.",
      },
    ],
  },
  {
    matches: ["repo", "git", "issue", "pull request", "code", "sdk", "api docs", "documentation", "changelog"],
    useCases: [
      {
        title: "Answer technical buyer questions",
        description:
          "Use docs, code, issues, changelogs, and SDK context to answer implementation, roadmap, and proof-of-concept questions.",
      },
      {
        title: "Connect product work to deal strategy",
        description:
          "Turn engineering context into mutual action plans, customer updates, technical next steps, and risk summaries.",
      },
    ],
  },
  {
    matches: ["design", "creative", "video", "audio", "image", "diagram", "presentation", "slides", "whiteboard"],
    useCases: [
      {
        title: "Create sales-ready creative",
        description:
          "Use design, video, image, audio, diagram, or presentation context to produce buyer-specific collateral and campaign assets.",
      },
      {
        title: "Review collateral against the deal",
        description:
          "Compare creative assets to the target persona, account narrative, objections, and next-step plan.",
      },
    ],
  },
  {
    matches: ["automation", "workflow", "trigger", "scenario", "zapier", "workato", "tray", "make"],
    useCases: [
      {
        title: "Automate sales operations handoffs",
        description:
          "Use workflow triggers and automation context to move tasks, notes, status changes, and account updates between systems.",
      },
      {
        title: "Build repeatable revenue playbooks",
        description:
          "Turn manual follow-up patterns into automations that create CloseDeals tasks, summaries, and alerts.",
      },
    ],
  },
  {
    matches: ["authentication", "auth", "user management", "identity", "roles", "permissions", "rbac"],
    useCases: [
      {
        title: "Clarify access and implementation requirements",
        description:
          "Use identity, permissions, roles, and user-management context to prepare security review answers and onboarding plans.",
      },
      {
        title: "Spot adoption and admin blockers",
        description:
          "Find user, role, or permission issues that could slow rollout, expansion, or proof-of-concept success.",
      },
    ],
  },
  {
    matches: ["startup", "market", "competitive", "trend", "review", "buyer intent", "category", "industry"],
    useCases: [
      {
        title: "Build market-aware account briefs",
        description:
          "Use market, competitor, review, trend, and category context to explain why an account may care now.",
      },
      {
        title: "Create competitive messaging",
        description:
          "Turn market evidence into positioning, objection handling, talk tracks, and persona-specific outreach.",
      },
    ],
  },
  {
    matches: ["paper", "citation", "patent", "clinical", "biology", "drug discovery", "expert", "transcript"],
    useCases: [
      {
        title: "Support evidence-based selling",
        description:
          "Use research, patents, expert transcripts, clinical context, or scientific evidence to prepare consultative buyer conversations.",
      },
      {
        title: "Translate complex research into sales language",
        description:
          "Turn technical findings into proof points, discovery questions, risk notes, and customer education content.",
      },
    ],
  },
  {
    matches: ["course", "learning", "training", "lesson", "enablement", "education", "upskilling"],
    useCases: [
      {
        title: "Connect learning needs to adoption",
        description:
          "Use course, training, and learning context to understand onboarding gaps, customer education needs, and adoption blockers.",
      },
      {
        title: "Create enablement follow-through",
        description:
          "Turn training context into onboarding tasks, buyer education content, rep coaching, and customer success plans.",
      },
    ],
  },
];

function sentenceCase(value: string) {
  return value.length > 0 ? value.charAt(0).toLowerCase() + value.slice(1) : value;
}

function uniqueUseCases(useCases: ConnectorSalesUseCase[]) {
  const seen = new Set<string>();
  return useCases.filter((useCase) => {
    const key = useCase.title.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

export function getConnectorSalesIntelligenceUseCases(connector: ClaudeConnector) {
  const searchable = `${connector.slug} ${connector.name} ${connector.category} ${connector.description} ${connector.useCase} ${connector.salesUse}`.toLowerCase();
  const nativeUseCase = {
    title: `${connector.name} source signal`,
    description: connector.useCase || connector.description,
  };
  const keywordUseCases = keywordSalesUseCaseRules.flatMap((rule) =>
    rule.matches.some((match) => searchable.includes(match)) ? rule.useCases : [],
  );
  const categoryUseCases = categorySalesIntelligenceUseCases[connector.category] ?? [];
  const persistenceUseCases = [
    {
      title: "Preserve sales memory",
      description:
        "Save the useful outcome into CloseDeals so future briefs, drafts, pipeline reviews, and account plans can retrieve the context.",
    },
    {
      title: "Trigger rep follow-through",
      description:
        "Turn the signal into tasks, notes, activities, documents, stakeholder updates, or deal context that sales teams can act on.",
    },
  ];

  return uniqueUseCases([
    ...(connectorSalesUseCaseOverrides[connector.slug] ?? []),
    nativeUseCase,
    ...keywordUseCases,
    ...categoryUseCases,
    ...persistenceUseCases,
  ]).slice(0, connectorSalesUseCaseOverrides[connector.slug] ? 12 : 10);
}

const connectorPromptOverrides: Record<string, string[]> = {
  bitly: [
    "Create Bitly links for these three outreach angles, tag each one by persona and campaign, and save the tracking plan to CloseDeals.",
    "Compare Bitly click and scan analytics for this campaign and tell me which message, channel, or asset is working best.",
    "Create account-specific short links and QR codes for this event follow-up, then add the links and next steps to the opportunity.",
    "Update the outdated destination on this Bitly campaign link, then note the change on the account in CloseDeals.",
  ],
};

export function getConnectorExamplePrompts(connector: ClaudeConnector, useCases: ConnectorSalesUseCase[]) {
  const overridePrompts = connectorPromptOverrides[connector.slug];
  if (overridePrompts) {
    return overridePrompts;
  }

  const firstUseCase = sentenceCase(useCases[0]?.title ?? "sales intelligence");
  const secondUseCase = sentenceCase(useCases[1]?.title ?? "account follow-up");

  return [
    `Use ${connector.name} for ${firstUseCase} on this account, then save the important findings in CloseDeals.`,
    `Find the sales signals from ${connector.name} that matter for my active deals.`,
    `Summarize ${connector.name} context and turn it into follow-up tasks, account notes, and next steps.`,
    `Use ${connector.name} for ${secondUseCase}, then draft the outreach I should send next.`,
  ];
}

function ClaudeConnectorDetail({ connector }: { connector: ClaudeConnector }) {
  const related = claudeConnectors
    .filter((item) => item.category === connector.category && item.slug !== connector.slug)
    .slice(0, 3);

  const connectorUse = connector.useCase || connector.description;
  const salesIntelligenceUseCases = getConnectorSalesIntelligenceUseCases(connector);
  const bestFor = [
    ...salesIntelligenceUseCases.slice(0, 4).map((useCase) => `${useCase.title}: ${useCase.description}`),
  ];
  const primaryCapabilities = [
    `Use ${connector.name} data and actions as account, contact, deal, meeting, document, campaign, or activity context.`,
    ...salesIntelligenceUseCases.slice(0, 4).map((useCase) => `${useCase.title}: ${useCase.description}`),
    "Combine this source with configured email, calendar, document, transcript, team communications, and CloseDeals MCP context when a sales workflow needs more signal.",
  ];
  const capabilityGroups = [
    {
      title: "Native source capability",
      description: connectorUse,
    },
    {
      title: "Sales intelligence use cases",
      description: salesIntelligenceUseCases
        .slice(0, 4)
        .map((useCase) => useCase.title)
        .join(", "),
    },
    {
      title: "Sales follow-through",
      description:
        "Claude can turn the useful context into contacts, companies, activities, tasks, documents, meeting notes, account intelligence, or deal updates.",
    },
  ];
  const usageSteps = [
    {
      title: `Connect ${connector.name} in Claude`,
      description:
        "Authenticate the connector from Claude's connector directory so Claude can access the source with your existing permissions.",
    },
    {
      title: "Ask for a sales outcome",
      description:
        "Start with the work you want done: account research, risk review, meeting prep, follow-up, implementation planning, or pipeline context.",
    },
    {
      title: "Save the useful sales context",
      description:
        "Claude can pass the relevant context into CloseDeals tools so it becomes searchable relationship and deal memory.",
    },
  ];
  const examplePrompts = getConnectorExamplePrompts(connector, salesIntelligenceUseCases);

  return (
    <GradientShell>
      <MarketingHeader />
      <main>
        <section className="px-5 pb-16 pt-32 sm:px-6 sm:pt-32 lg:px-8 lg:pb-24 lg:pt-28">
          <div className="mx-auto max-w-7xl">
            <a
              href="/integrations#integration-cards"
              className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to all integrations
            </a>

            <div className="mt-10 grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
              <div>
                <Eyebrow>{connector.category}</Eyebrow>
                <div className="mt-7 flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary glow">
                    <Sparkles className="h-8 w-8" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-primary">
                      {connector.maintainedByAnthropic ? "Maintained by Anthropic" : "Sales signal source"}
                    </p>
                    <h1 className="text-4xl font-black tracking-tight sm:text-5xl">{connector.name}</h1>
                  </div>
                </div>
                <h2 className="mt-8 max-w-4xl text-5xl font-black leading-[0.98] tracking-tight sm:text-6xl">
                  Use {connector.name} in your CloseDeals sales intelligence engine.
                </h2>
                <p className="mt-7 max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl">
                  {connector.description}. CloseDeals can help Claude turn that source into persistent account context, relationship memory, sales tasks, and deal follow-through.
                </p>
                <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                  <Button asChild size="lg" className="glow-strong">
                    <a href="/signup">
                      Start with CloseDeals
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="border-white/15 bg-background/40">
                    <a href="#how-to-use">How to use it</a>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="border-white/15 bg-background/40">
                    <a href={connector.url} target="_blank" rel="noreferrer">
                      View connector
                      <ExternalLink className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>

              <div className="rounded-[2rem] border border-white/10 bg-card/70 p-5 shadow-2xl shadow-primary/10 backdrop-blur">
                <div className="rounded-[1.5rem] border border-primary/20 bg-background/60 p-5">
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Best for</p>
                      <h3 className="mt-2 text-2xl font-black tracking-tight">Sales jobs this powers</h3>
                    </div>
                    <Sparkles className="h-6 w-6 text-primary" />
                  </div>
                  <div className="grid gap-3">
                    {bestFor.map((item) => (
                      <div key={item} className="flex gap-3 rounded-2xl border border-white/10 bg-secondary/50 p-4">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                        <p className="text-sm leading-6 text-muted-foreground">{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 max-w-3xl">
              <Eyebrow>Capabilities</Eyebrow>
              <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                What CloseDeals can do with {connector.name}.
              </h2>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              {primaryCapabilities.map((capability) => (
                <div key={capability} className="flex gap-4 rounded-2xl border border-white/10 bg-card/60 p-5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <p className="text-base leading-7 text-muted-foreground">{capability}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 max-w-4xl">
              <Eyebrow>Sales intelligence use cases</Eyebrow>
              <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                Sales workflows {connector.name} can power.
              </h2>
              <p className="mt-5 text-lg leading-8 text-muted-foreground">
                The goal is to capture every useful sales motion the source can support, then preserve the outcome in CloseDeals for account research, outreach, follow-up, and pipeline review.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {salesIntelligenceUseCases.map((useCase) => (
                <div key={useCase.title} className="rounded-2xl border border-white/10 bg-card/60 p-5">
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-black tracking-tight">{useCase.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{useCase.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-3">
            {capabilityGroups.map((group) => (
              <div key={group.title} className="rounded-2xl border border-white/10 bg-card/60 p-6">
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Database className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-black tracking-tight">{group.title}</h3>
                <p className="mt-4 text-sm leading-6 text-muted-foreground">{group.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <Eyebrow>Workflows</Eyebrow>
              <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                How it shows up in the sales intelligence engine.
              </h2>
              <p className="mt-5 text-lg leading-8 text-muted-foreground">
                The value is not just connecting another app. It is turning that app's signal into reusable context, actions, and briefings inside Claude.
              </p>
            </div>
            <div className="space-y-4">
              {usageSteps.map((workflow, index) => (
                <div key={workflow.title} className="rounded-2xl border border-white/10 bg-card/60 p-5">
                  <div className="flex gap-4">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-primary-foreground">
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="text-lg font-black tracking-tight">{workflow.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{workflow.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how-to-use" className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-2">
            <div className="rounded-[2rem] border border-white/10 bg-card/60 p-6 sm:p-8">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MessageSquareText className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Use it in Claude</p>
                  <h2 className="text-2xl font-black tracking-tight">Setup flow</h2>
                </div>
              </div>
              <div className="space-y-4">
                {usageSteps.map((step, index) => (
                  <div key={step.title} className="flex gap-4 rounded-2xl border border-white/10 bg-background/45 p-4">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary">
                      {index + 1}
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground">{step.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-primary/20 bg-primary/10 p-6 sm:p-8">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Try these prompts</p>
                  <h2 className="text-2xl font-black tracking-tight">Example prompts</h2>
                </div>
              </div>
              <div className="space-y-3">
                {examplePrompts.map((prompt) => (
                  <div key={prompt} className="rounded-2xl border border-white/10 bg-background/55 p-4">
                    <p className="text-sm leading-6 text-foreground">“{prompt}”</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-[2rem] border border-white/10 bg-card/60 p-6 sm:p-8">
              <div className="mb-8 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Database className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Data flow</p>
                  <h2 className="text-2xl font-black tracking-tight">What gets handled</h2>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    label: "Claude handles",
                    value: `Authentication and access to ${connector.name} through Claude's connector directory.`,
                  },
                  {
                    label: "CloseDeals handles",
                    value: "Structured sales memory, hybrid retrieval, tasks, activities, meetings, documents, and account context.",
                  },
                  {
                    label: "You control",
                    value: "Which connector data Claude uses and what should be saved into the sales intelligence layer.",
                  },
                ].map((note) => (
                  <div key={note.label} className="rounded-2xl border border-white/10 bg-background/45 p-4">
                    <h3 className="text-sm font-black tracking-tight text-foreground">{note.label}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{note.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-card/60 p-6 sm:p-8">
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <LockKeyhole className="h-5 w-5" />
              </div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Transparency</p>
              <h2 className="mt-3 text-2xl font-black tracking-tight">Permission-aware by design</h2>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">
                CloseDeals receives only the sales-relevant context Claude sends into CloseDeals tools for a workflow. Review each connector's own terms and permissions before connecting it in Claude.
              </p>
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <section className="px-5 py-12 sm:px-6 lg:px-8 lg:py-20">
            <div className="mx-auto max-w-7xl">
              <div className="mb-8 max-w-3xl">
                <Eyebrow>Related integrations</Eyebrow>
                <h2 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                  Connect the surrounding signal.
                </h2>
              </div>
              <div className="grid gap-5 md:grid-cols-3">
                {related.map((item) => (
                  <ClaudeConnectorMiniCard key={item.slug} connector={item} />
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <MarketingFooter />
    </GradientShell>
  );
}

export default function IntegrationDetail() {
  const params = useParams<{ slug?: string }>();
  const integration = getIntegration(params.slug);
  const connector = integration ? undefined : getClaudeConnector(params.slug);
  const connectorMetaUseCases = connector
    ? getConnectorSalesIntelligenceUseCases(connector)
        .slice(0, 3)
        .map((useCase) => useCase.title.toLowerCase())
        .join(", ")
    : "";
  const metaTitle = integration
    ? `${integration.name} Integration | CloseDeals`
    : connector
      ? `${connector.name} Integration | CloseDeals`
      : "Integration Not Found | CloseDeals";
  const metaDescription = integration
    ? `${integration.name} integration capabilities for CloseDeals, including ${integration.bestFor.slice(0, 3).join(", ").toLowerCase()}.`
    : connector
      ? `How CloseDeals can use ${connector.name} for ${connectorMetaUseCases}, account context, follow-up, and persistent sales memory.`
      : "The requested CloseDeals integration page could not be found.";

  usePageMeta(metaTitle, metaDescription);

  if (integration) {
    return <FeaturedIntegrationDetail integration={integration} />;
  }

  if (connector) {
    return <ClaudeConnectorDetail connector={connector} />;
  }

  return <NotFoundIntegration />;
}
