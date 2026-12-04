export type IntegrationIconKey =
  | "brain"
  | "plug"
  | "mail"
  | "calendar"
  | "drive"
  | "file"
  | "mic"
  | "stripe"
  | "search";

export interface IntegrationWorkflow {
  title: string;
  description: string;
}

export interface IntegrationStep {
  title: string;
  description: string;
}

export interface IntegrationDataNote {
  label: string;
  value: string;
}

export interface IntegrationPage {
  slug: string;
  name: string;
  shortName: string;
  category: string;
  badge: string;
  icon: IntegrationIconKey;
  headline: string;
  summary: string;
  hubSummary: string;
  bestFor: string[];
  primaryCapabilities: string[];
  capabilityGroups: IntegrationWorkflow[];
  workflows: IntegrationWorkflow[];
  usageSteps: IntegrationStep[];
  examplePrompts: string[];
  dataNotes: IntegrationDataNote[];
  privacyNote: string;
  relatedSlugs: string[];
}

export const integrations: IntegrationPage[] = [
  {
    slug: "claude",
    name: "Claude",
    shortName: "Claude",
    category: "Command center",
    badge: "Primary interface",
    icon: "brain",
    headline: "Run your sales engine inside Claude.",
    summary:
      "CloseDeals is built for Claude, which talks with you, uses its connected tools, reasons through the sales work, and calls CloseDeals when something needs to be remembered, searched, or turned into structured intelligence.",
    hubSummary:
      "Claude is the workspace where sales work happens. CloseDeals gives it durable memory, sales-specific tools, and guided workflows.",
    bestFor: [
      "Conversational sales work",
      "Guided onboarding and sales coaching",
      "Scheduled briefs and recurring follow-ups",
      "Connector orchestration across email, calendar, files, and revenue data",
    ],
    primaryCapabilities: [
      "Ask for meeting prep, pipeline context, email drafts, or follow-up tasks in natural language.",
      "Let Claude pull from connected tools, then let CloseDeals store the structured sales record.",
      "Run setup, voice calibration, email mining, and sales process design as guided conversations.",
      "Create scheduled tasks that keep briefs, sync, and stale-deal detection moving in the background.",
    ],
    capabilityGroups: [
      {
        title: "Natural-language control plane",
        description:
          "You ask Claude for the outcome you want. Claude decides which connectors to use, which CloseDeals tools to call, and how to present the result back to you.",
      },
      {
        title: "Sales coaching that persists",
        description:
          "Workshops for ICP, pitch, sales stages, and objections save their output into CloseDeals so every future draft and brief improves.",
      },
      {
        title: "Background routines",
        description:
          "Claude scheduled tasks can run morning briefs, email sync, calendar sync, pre-meeting intel, post-meeting check-ins, and stale item detection.",
      },
    ],
    workflows: [
      {
        title: "Company setup",
        description:
          "Claude researches your site, drafts your profile, sharpens your ICP, maps your sales process, and saves the refined context to CloseDeals.",
      },
      {
        title: "Daily operating rhythm",
        description:
          "Claude can gather calendar events, recent emails, open deals, tasks, stale contacts, and revenue context into a morning brief.",
      },
      {
        title: "Deal execution",
        description:
          "From one conversation, Claude can prep a meeting, draft a follow-up, update deal context, create tasks, and log what happened.",
      },
    ],
    usageSteps: [
      {
        title: "Connect CloseDeals as a Claude connector",
        description:
          "Add the CloseDeals remote MCP server in Claude, then authorize your CloseDeals account.",
      },
      {
        title: "Connect the source tools Claude should use",
        description:
          "Add Google Workspace, Microsoft 365, Stripe, or another relevant connector when a workflow needs that source.",
      },
      {
        title: "Start with a sales outcome",
        description:
          "Ask Claude to set up CloseDeals, prep a meeting, draft an email, import recent conversations, or run your first morning brief.",
      },
    ],
    examplePrompts: [
      "Let's set up my CloseDeals integration.",
      "Prep me for my next sales meeting.",
      "Run my morning brief and tell me what needs attention.",
      "Help me refine my ICP and save it to CloseDeals.",
    ],
    dataNotes: [
      {
        label: "Claude handles",
        value: "Conversation, reasoning, connector calls, drafting, and workflow orchestration.",
      },
      {
        label: "CloseDeals handles",
        value: "Persistent sales memory, structured entities, hybrid retrieval, tasks, briefs, and tool-backed updates.",
      },
      {
        label: "User controls",
        value: "Which connectors are enabled, which actions are approved, and what context is saved.",
      },
    ],
    privacyNote:
      "CloseDeals only receives the data Claude sends into the CloseDeals tools for a specific workflow. Connector permissions stay in Claude.",
    relatedSlugs: ["closedeals-mcp", "microsoft-365", "gmail"],
  },
  {
    slug: "closedeals-mcp",
    name: "CloseDeals MCP",
    shortName: "MCP",
    category: "Sales memory",
    badge: "Core engine",
    icon: "plug",
    headline: "Give Claude a persistent sales intelligence engine.",
    summary:
      "The CloseDeals MCP server is the system of memory behind Claude. It stores contacts, companies, deals, activities, meetings, documents, voice profiles, and retrieval-ready context so your sales knowledge compounds instead of disappearing into chat history.",
    hubSummary:
      "The MCP connector gives Claude structured tools for saving, searching, briefing, drafting context, and updating your sales world.",
    bestFor: [
      "Persistent sales memory",
      "Hybrid semantic and keyword retrieval",
      "Contact, company, deal, activity, task, and meeting context",
      "Any MCP-compatible client that needs access to CloseDeals",
    ],
    primaryCapabilities: [
      "Search across contacts, companies, deals, meetings, documents, and activities with hybrid retrieval.",
      "Generate structured meeting briefs, morning briefs, email context, and pipeline summaries.",
      "Create and update contacts, companies, deals, tasks, notes, documents, and meeting outcomes.",
      "Expose resources like your profile, sales state, recent activity, and operating instructions to Claude.",
    ],
    capabilityGroups: [
      {
        title: "Context retrieval",
        description:
          "Claude can ask for deal context, contact profiles, email context, pipeline summaries, meetings, tasks, and full activity timelines.",
      },
      {
        title: "Intelligence tools",
        description:
          "CloseDeals turns raw connector data into morning briefs, meeting briefs, stale item detection, voice profiles, and email-thread analysis.",
      },
      {
        title: "Structured updates",
        description:
          "Claude can create contacts, update deals, close opportunities, log activities, upload documents, and save your Company Hub settings.",
      },
    ],
    workflows: [
      {
        title: "Ask anything about the pipeline",
        description:
          "CloseDeals assembles the relevant deals, contacts, activities, tasks, and documents so Claude can answer with context instead of guesswork.",
      },
      {
        title: "Turn conversations into records",
        description:
          "When Claude extracts action items, deal movement, or follow-up drafts, CloseDeals stores the structured version for future retrieval.",
      },
      {
        title: "Use other MCP clients",
        description:
          "The same remote server can be used from compatible clients like Claude Desktop, Cursor, Windsurf, or other tools that speak MCP.",
      },
    ],
    usageSteps: [
      {
        title: "Create or sign in to CloseDeals",
        description:
          "Your account scopes every MCP request to your own sales data.",
      },
      {
        title: "Connect the remote MCP server",
        description:
          "Use the Claude Connector page in your CloseDeals account to authorize OAuth, or generate a bearer token for other MCP clients.",
      },
      {
        title: "Let Claude call CloseDeals tools",
        description:
          "Ask for sales outcomes. Claude reads context, runs tools, saves updates, and shows you the useful result.",
      },
    ],
    examplePrompts: [
      "What deals are stale and what should I do next?",
      "Create a task to follow up with Sarah next Tuesday.",
      "Search everything we know about the pricing objection at Acme.",
      "Draft a follow-up using the context from the last meeting.",
    ],
    dataNotes: [
      {
        label: "Stores",
        value: "Structured sales entities, tasks, activities, documents, voice profile patterns, and user preferences.",
      },
      {
        label: "Retrieves",
        value: "Relevant records through semantic search, keyword search, and reciprocal rank fusion.",
      },
      {
        label: "Protects",
        value: "All tool calls are scoped to the authenticated user and validated on each request.",
      },
    ],
    privacyNote:
      "The MCP server is the only CloseDeals layer that persists sales data. It does not need direct mailbox or calendar OAuth when Claude can pass approved connector data into a workflow.",
    relatedSlugs: ["claude", "documents", "web-research"],
  },
  {
    slug: "gmail",
    name: "Gmail",
    shortName: "Gmail",
    category: "Email signal",
    badge: "Voice and activity",
    icon: "mail",
    headline: "Turn email history into relationship intelligence.",
    summary:
      "When Gmail is connected in Claude, CloseDeals can help Claude learn your writing voice, mine recent conversations, identify active opportunities, draft context-aware follow-ups, and keep relationship history current.",
    hubSummary:
      "Use Gmail for voice calibration, relationship mining, email activity sync, thread analysis, and follow-up drafts that sound like you.",
    bestFor: [
      "Voice calibration from sent emails",
      "Historical contact and company import",
      "Email thread analysis and follow-up detection",
      "Drafting emails with deal, document, and relationship context",
    ],
    primaryCapabilities: [
      "Analyze sent emails to extract greeting style, length, cadence, sign-off, tone, and recurring phrases.",
      "Import recent conversations to create contacts, companies, activities, and potential opportunity signals.",
      "Find unanswered or stale conversations tied to active opportunities.",
      "Draft emails using your voice profile, deal context, meeting history, and relevant documents.",
    ],
    capabilityGroups: [
      {
        title: "Voice calibration",
        description:
          "Claude reads a curated sample of sent business emails, detects your writing patterns, and stores a flexible voice profile in CloseDeals.",
      },
      {
        title: "Email mining",
        description:
          "Recent conversations can be batched into CloseDeals to create contacts, company records, activity timelines, and potential deal signals.",
      },
      {
        title: "Follow-up intelligence",
        description:
          "Claude can compare recent Gmail threads against open opportunities and CloseDeals tasks to surface the replies that need action.",
      },
    ],
    workflows: [
      {
        title: "Calibrate my voice",
        description:
          "Claude samples sent emails, skips noisy messages, learns how you write, then stores the profile for future email drafts.",
      },
      {
        title: "Import the last 90 days",
        description:
          "Claude searches recent email, filters excluded domains, batches the messages, and calls CloseDeals import tools to build your relationship graph.",
      },
      {
        title: "Draft the next follow-up",
        description:
          "CloseDeals returns contact, deal, document, and voice context. Claude drafts the email and uses the exact loaded Gmail send action only after your approval, then confirms only a successful result.",
      },
    ],
    usageSteps: [
      {
        title: "Connect Gmail in Claude",
        description:
          "Enable the Gmail connector so Claude can search and read the messages needed for the current workflow.",
      },
      {
        title: "Set exclusions",
        description:
          "Exclude personal domains, internal senders, newsletters, or any address you never want imported into CloseDeals.",
      },
      {
        title: "Ask Claude to calibrate or import",
        description:
          "Start with voice calibration, then mine recent emails to seed contacts, activities, and relationship context.",
      },
    ],
    examplePrompts: [
      "Calibrate my voice from recent sent emails.",
      "Import my last 90 days of sales email into CloseDeals.",
      "Which email threads need a reply today?",
      "Draft a follow-up to Maya about the proposal, in my voice.",
    ],
    dataNotes: [
      {
        label: "Reads",
        value: "The messages Claude selects for a specific workflow, such as sent samples or recent sales threads.",
      },
      {
        label: "Stores",
        value: "Contact details, company matches, activity summaries, thread metadata, voice profile patterns, and tasks when approved.",
      },
      {
        label: "Does not replace",
        value: "Gmail remains the sending and mailbox permission layer. CloseDeals provides context and memory.",
      },
    ],
    privacyNote:
      "CloseDeals is not a mailbox mirror. It stores structured sales context, summaries, and approved activity records that Claude sends to the MCP tools.",
    relatedSlugs: ["claude", "google-calendar", "microsoft-365"],
  },
  {
    slug: "microsoft-365",
    name: "Microsoft 365",
    shortName: "Microsoft 365",
    category: "Work signal suite",
    badge: "Native connector",
    icon: "plug",
    headline: "Bring Outlook, SharePoint, OneDrive, and Teams into every sales workflow.",
    summary:
      "The Microsoft 365 connector gives Claude native access to work email, calendars, files, and Teams context under your existing organization permissions. CloseDeals turns the sales-relevant results into durable relationship, meeting, document, and deal intelligence.",
    hubSummary:
      "Use Microsoft 365 for Outlook email and calendar context, SharePoint and OneDrive documents, Teams messages, meeting prep, and recurring sales automation.",
    bestFor: [
      "Outlook email mining and relationship refresh",
      "Outlook Calendar briefs and meeting prep",
      "SharePoint and OneDrive sales documents",
      "Teams context for account follow-through",
    ],
    primaryCapabilities: [
      "Search Outlook email, then fully read the selected messages needed for voice, relationship, and deal context.",
      "Search every relevant Outlook calendar for exact local-time ranges before producing briefs or meeting prep.",
      "Find and read sales materials or transcript files in SharePoint and OneDrive.",
      "Search Teams messages when team communications are relevant, while keeping provider coverage and permission gaps visible.",
    ],
    capabilityGroups: [
      {
        title: "Outlook email and calendar",
        description:
          "Claude can use work mailbox and calendar context for imports, current-state refresh, morning briefs, availability, meeting prep, and post-meeting follow-through.",
      },
      {
        title: "SharePoint and OneDrive",
        description:
          "Claude can find sales assets, proposals, account files, and transcript documents, then send confirmed useful content into CloseDeals for retrieval.",
      },
      {
        title: "Teams context",
        description:
          "Relevant Teams messages can add internal account context without being mistaken for a calendar event or meeting transcript.",
      },
    ],
    workflows: [
      {
        title: "Run a complete morning brief",
        description:
          "Claude searches Outlook Calendar and email for the requested local-time range, reports any coverage gap, and combines the results with CloseDeals context.",
      },
      {
        title: "Prep for the next meeting",
        description:
          "Claude finds the event, fully reads relevant attendee email, adds SharePoint or OneDrive material, and asks CloseDeals for the sales brief.",
      },
      {
        title: "Refresh an active account",
        description:
          "Outlook and Teams signals can be distilled into current relationship state, open loops, evidence, and next actions that persist in CloseDeals.",
      },
    ],
    usageSteps: [
      {
        title: "Connect Microsoft 365 in Claude",
        description:
          "Sign in with a Microsoft 365 work or school account. Personal Outlook accounts are not supported by this connector.",
      },
      {
        title: "Confirm organization permissions",
        description:
          "Available reads and writes depend on your account, administrator policy, and the connector tools enabled for the session.",
      },
      {
        title: "Ask for a sales outcome",
        description:
          "Start with a morning brief, meeting prep, email import, account refresh, document search, or transcript workflow.",
      },
    ],
    examplePrompts: [
      "Run my morning brief using every connected Outlook calendar.",
      "Prep me for my next customer meeting and check the latest Outlook thread.",
      "Find the Acme proposal in SharePoint or OneDrive and index it in CloseDeals.",
      "Refresh the latest account context from Outlook and Teams.",
    ],
    dataNotes: [
      {
        label: "Account requirement",
        value: "A Microsoft 365 work or school account; personal Outlook accounts are unsupported.",
      },
      {
        label: "Reads",
        value: "Only the Outlook, calendar, SharePoint, OneDrive, or Teams resources Claude selects for the workflow under existing permissions.",
      },
      {
        label: "Writes",
        value: "A native action runs only when the exact write capability is enabled, organization policy permits it, you approve it, and the connector confirms success.",
      },
    ],
    privacyNote:
      "Microsoft 365 permissions remain in the connector. CloseDeals stores only the sales-relevant context Claude sends into CloseDeals tools, with provider-qualified source identity when available.",
    relatedSlugs: ["claude", "gmail", "documents"],
  },
  {
    slug: "google-calendar",
    name: "Google Calendar",
    shortName: "Calendar",
    category: "Meeting signal",
    badge: "Meeting intelligence",
    icon: "calendar",
    headline: "Walk into every sales meeting already briefed.",
    summary:
      "Calendar gives Claude the when, who, and why of your day. CloseDeals cross-references upcoming and recent events with contacts, deals, documents, email history, and tasks to generate meeting prep and post-meeting workflows.",
    hubSummary:
      "Use Calendar for meeting prep, pre-meeting intelligence, post-meeting check-ins, import of past meetings, and morning brief scheduling.",
    bestFor: [
      "Pre-meeting intelligence briefs",
      "Today and tomorrow agenda context",
      "Post-meeting notes and follow-up capture",
      "Calendar-backed scheduled tasks",
    ],
    primaryCapabilities: [
      "Identify external meetings and match attendees to CloseDeals contacts and companies.",
      "Generate briefs with attendee context, deal stage, relationship history, documents, and talking points.",
      "Import past meetings to build activity history and discover companies that deserve follow-up.",
      "Run post-meeting check-ins that capture notes, create tasks, and draft follow-ups.",
    ],
    capabilityGroups: [
      {
        title: "Meeting prep",
        description:
          "Claude pulls event details and attendee emails, then CloseDeals adds relationship context, open deals, relevant documents, and suggested talking points.",
      },
      {
        title: "Calendar-aware briefs",
        description:
          "Morning briefs can include today's meetings, prep gaps, overdue tasks, tomorrow's calendar, and the most important follow-ups.",
      },
      {
        title: "Post-meeting capture",
        description:
          "After a meeting, Claude can collect notes, extract action items, recommend deal-stage changes, and save everything back to CloseDeals.",
      },
    ],
    workflows: [
      {
        title: "Prep me for my next meeting",
        description:
          "Claude finds the next external event, checks attendees, gathers email context, asks CloseDeals for the brief, and gives you a clear prep sheet.",
      },
      {
        title: "Import past meetings",
        description:
          "Claude can pull recent events, create meeting records, stub contacts, and companies, then cross-reference email history for deal signals.",
      },
      {
        title: "Debrief after the call",
        description:
          "CloseDeals stores notes, action items, follow-up drafts, and stage suggestions so the meeting becomes part of the intelligence layer.",
      },
    ],
    usageSteps: [
      {
        title: "Connect Google Calendar in Claude",
        description:
          "Give Claude access to list events and inspect attendee context for sales workflows.",
      },
      {
        title: "Ask for a meeting-focused outcome",
        description:
          "Use prompts like meeting prep, calendar import, post-meeting check-in, or today's agenda.",
      },
      {
        title: "Let CloseDeals save the sales context",
        description:
          "Briefs, notes, action items, and attendee relationships become searchable context for future work.",
      },
    ],
    examplePrompts: [
      "Prep me for my next external meeting.",
      "What meetings today need sales prep?",
      "Import my past 30 days of meetings into CloseDeals.",
      "Debrief the call I just finished and create follow-up tasks.",
    ],
    dataNotes: [
      {
        label: "Reads",
        value: "Event titles, times, attendees, calendar IDs, and details Claude needs for the workflow.",
      },
      {
        label: "Stores",
        value: "Meeting records, attendee links, notes, briefs, action items, follow-up drafts, and related activity.",
      },
      {
        label: "Pairs with",
        value: "Configured email providers for relationship history and document providers for relevant sales materials.",
      },
    ],
    privacyNote:
      "Calendar access stays with Claude. CloseDeals stores only the meeting context that is passed into CloseDeals tools and useful for sales memory.",
    relatedSlugs: ["microsoft-365", "google-drive", "call-transcripts"],
  },
  {
    slug: "google-drive",
    name: "Google Drive",
    shortName: "Drive",
    category: "Document source",
    badge: "File intelligence",
    icon: "drive",
    headline: "Make every sales doc searchable from Claude.",
    summary:
      "Drive lets Claude find the pitch decks, proposals, case studies, call transcripts, playbooks, and customer docs that should inform your sales work. CloseDeals indexes the confirmed content so future briefs and drafts can cite the right context.",
    hubSummary:
      "Use Drive to discover, index, and monitor sales documents and transcript folders that should feed meeting prep and email drafts.",
    bestFor: [
      "Pitch decks, proposals, and case studies",
      "Customer docs and onboarding notes",
      "Transcript folder monitoring",
      "Document-backed retrieval for emails and meeting briefs",
    ],
    primaryCapabilities: [
      "Search Drive for sales materials and let you confirm what should be indexed.",
      "Upload document content to CloseDeals for chunking, embedding, and hybrid retrieval.",
      "Configure a transcript folder for recurring call transcript ingestion.",
      "Use indexed documents as evidence in meeting prep, email drafts, and sales coaching.",
    ],
    capabilityGroups: [
      {
        title: "Document discovery",
        description:
          "Claude can search Drive for decks, proposals, playbooks, customer proof, and transcripts instead of asking you to upload everything manually.",
      },
      {
        title: "Retrieval-ready indexing",
        description:
          "Confirmed files are parsed, chunked, embedded, and stored so exact terms and semantic meaning are both searchable.",
      },
      {
        title: "Transcript monitoring",
        description:
          "If your call recording tool saves to Drive, CloseDeals can remember the folder and process new transcript files into meeting intelligence.",
      },
    ],
    workflows: [
      {
        title: "Index my sales docs",
        description:
          "Claude finds likely files in Drive, shows the candidates, and indexes the documents you confirm into CloseDeals.",
      },
      {
        title: "Use docs in a meeting brief",
        description:
          "CloseDeals retrieves the most relevant snippets from proposals, decks, case studies, or playbooks for the specific attendee or deal.",
      },
      {
        title: "Monitor a transcript folder",
        description:
          "Claude finds the Drive folder where transcripts land and saves the folder settings for future ingestion.",
      },
    ],
    usageSteps: [
      {
        title: "Connect Google Drive in Claude",
        description:
          "Enable Drive tools so Claude can search and read the files needed for your sales workflow.",
      },
      {
        title: "Ask Claude to find sales assets",
        description:
          "Claude can search by folder, file type, company name, or sales-material terms.",
      },
      {
        title: "Confirm what gets indexed",
        description:
          "Only confirmed files need to become durable CloseDeals context.",
      },
    ],
    examplePrompts: [
      "Find my pitch deck in Drive and index it in CloseDeals.",
      "Search Drive for case studies I can reference for Acme.",
      "Set up transcript monitoring for my call recording folder.",
      "Use the proposal docs when drafting this follow-up.",
    ],
    dataNotes: [
      {
        label: "Reads",
        value: "Files and folders Claude selects through Drive for a specific workflow.",
      },
      {
        label: "Stores",
        value: "Document metadata, descriptions, tags, parsed chunks, embeddings, and processed transcript records.",
      },
      {
        label: "Improves",
        value: "Meeting prep, email context, objection handling, pitch refinement, and proof-point retrieval.",
      },
    ],
    privacyNote:
      "CloseDeals indexes only the files you choose to send into its document tools. Drive remains the permission and storage source for the original files.",
    relatedSlugs: ["documents", "call-transcripts", "google-calendar"],
  },
  {
    slug: "documents",
    name: "Documents and Files",
    shortName: "Documents",
    category: "Knowledge base",
    badge: "Hybrid retrieval",
    icon: "file",
    headline: "Turn sales materials into reusable context.",
    summary:
      "CloseDeals can store and retrieve sales documents that Claude should remember, including decks, proposals, case studies, playbooks, product docs, objection handling notes, win-loss notes, and uploaded text from any supported source.",
    hubSummary:
      "Index sales materials so Claude can pull the right proof, positioning, pricing, and objection context into every workflow.",
    bestFor: [
      "Pitch decks and one-pagers",
      "Proposals and scopes of work",
      "Objection handling playbooks",
      "Win-loss notes, call notes, and sales enablement content",
    ],
    primaryCapabilities: [
      "Upload or pass document content into CloseDeals from Claude, configured file providers, or pasted files.",
      "Chunk and embed content so it can be found by exact match and semantic meaning.",
      "Retrieve relevant snippets for meeting briefs, email drafts, coaching, and pipeline analysis.",
      "Tag documents by product, company, sales stage, or use case for sharper retrieval.",
    ],
    capabilityGroups: [
      {
        title: "Sales knowledge memory",
        description:
          "Instead of making Claude rediscover your pitch each time, CloseDeals stores the source material as structured, searchable context.",
      },
      {
        title: "Hybrid retrieval",
        description:
          "Vector search finds meaning. Full-text search catches exact names, product terms, pricing language, and objections.",
      },
      {
        title: "Workflow context",
        description:
          "The right snippets can appear in meeting prep, follow-up drafts, account summaries, and coaching workshops.",
      },
    ],
    workflows: [
      {
        title: "Upload a sales doc",
        description:
          "Claude sends the document text, description, tags, and type to CloseDeals so the content becomes retrievable.",
      },
      {
        title: "Find proof for a buyer",
        description:
          "CloseDeals retrieves the case study, use case, or feature explanation most relevant to the current company or objection.",
      },
      {
        title: "Build a playbook",
        description:
          "Claude can coach you through objections, templates, or win-loss analysis and save the output as reusable sales knowledge.",
      },
    ],
    usageSteps: [
      {
        title: "Add source material",
        description:
          "Use a configured file provider, local files in Claude, or pasted content to provide the material Claude should save.",
      },
      {
        title: "Describe and tag it",
        description:
          "Give Claude context like doc type, product, audience, stage, or the deals it should help with.",
      },
      {
        title: "Ask for document-backed work",
        description:
          "Use the saved content in meeting prep, emails, objection handling, and account research.",
      },
    ],
    examplePrompts: [
      "Upload this pitch deck and tag it for enterprise demos.",
      "Find the best proof point for a finance buyer at Acme.",
      "Use our objection playbook to prep for the pricing call.",
      "Create a follow-up draft that references the case study we discussed.",
    ],
    dataNotes: [
      {
        label: "Accepts",
        value: "Document text, file metadata, descriptions, tags, document type, and related sales context.",
      },
      {
        label: "Stores",
        value: "Document records, parsed chunks, metadata, embeddings, and search vectors.",
      },
      {
        label: "Returns",
        value: "Relevant snippets and document references when Claude needs supporting context.",
      },
    ],
    privacyNote:
      "Documents are used as sales context for your account. You decide which materials are indexed and can delete documents when they should no longer be used.",
    relatedSlugs: ["microsoft-365", "google-drive", "call-transcripts"],
  },
  {
    slug: "call-transcripts",
    name: "Call Transcripts",
    shortName: "Transcripts",
    category: "Conversation capture",
    badge: "Provider-native",
    icon: "mic",
    headline: "Convert sales calls into action items and deal memory.",
    summary:
      "Claude can use verified recorder connectors or transcript files from configured document providers, avoid duplicates, process new meeting context, and turn conversations into structured sales intelligence.",
    hubSummary:
      "Use transcript files to capture meeting notes, commitments, objections, follow-ups, sentiment, and stage movement without manual CRM entry.",
    bestFor: [
      "Post-call summaries",
      "Action item extraction",
      "Objection and commitment tracking",
      "Deal stage suggestions and follow-up drafts",
    ],
    primaryCapabilities: [
      "Use native recorder or document-provider sources for automatic transcript processing workflows.",
      "Check whether a transcript file was already processed before ingesting it again.",
      "Match transcripts to meetings, contacts, companies, and open deals.",
      "Extract action items, follow-up drafts, deal-stage suggestions, and relationship insights.",
    ],
    capabilityGroups: [
      {
        title: "Transcript folder setup",
        description:
          "Claude can discover a native recorder or find the transcript location in a configured document provider for recurring ingestion.",
      },
      {
        title: "Meeting matching",
        description:
          "CloseDeals can link transcript files to calendar meetings, attendees, contacts, companies, and relevant opportunities.",
      },
      {
        title: "Structured sales extraction",
        description:
          "Claude analyzes the call, then CloseDeals stores notes, action items, follow-up drafts, and stage suggestions where they can be reused.",
      },
    ],
    workflows: [
      {
        title: "Process the latest transcript",
        description:
          "Claude reads a new transcript file, checks dedupe status, matches it to the meeting, and saves the sales-relevant output.",
      },
      {
        title: "Generate the follow-up",
        description:
          "CloseDeals provides deal and contact context while Claude turns transcript notes into a draft email and concrete tasks.",
      },
      {
        title: "Build win-loss memory",
        description:
          "Important objections, decision criteria, and buying signals become searchable intelligence for future deals.",
      },
    ],
    usageSteps: [
      {
        title: "Connect your transcript source",
        description:
          "Use a supported recorder connector or the document provider where transcript files are saved.",
      },
      {
        title: "Tell Claude your recorder",
        description:
          "Mention the recorder you use or the provider and folder where transcripts land.",
      },
      {
        title: "Confirm processing",
        description:
          "Claude can process individual transcripts or set up a recurring workflow for new files.",
      },
    ],
    examplePrompts: [
      "Set up transcript monitoring for my Fathom calls.",
      "Process the transcript from yesterday's Acme demo.",
      "Extract action items and draft the follow-up from this call.",
      "What objections keep coming up in my transcripts?",
    ],
    dataNotes: [
      {
        label: "Reads",
        value: "Transcript content selected through a configured recorder or document provider, or files you provide directly.",
      },
      {
        label: "Stores",
        value: "Processed file IDs, matched meeting context, notes, action items, draft follow-ups, and deal intelligence.",
      },
      {
        label: "Connects to",
        value: "Configured calendar providers for meeting matching, transcript sources for capture, and Documents for retrieval.",
      },
    ],
    privacyNote:
      "Transcript files are processed for your account's sales context. CloseDeals tracks processed file IDs to avoid duplicate ingestion.",
    relatedSlugs: ["microsoft-365", "google-drive", "documents"],
  },
  {
    slug: "stripe",
    name: "Stripe",
    shortName: "Stripe",
    category: "Revenue signal",
    badge: "Customer revenue",
    icon: "stripe",
    headline: "Bring customer revenue into sales context.",
    summary:
      "Stripe adds revenue reality to the sales intelligence layer. CloseDeals can use customer and subscription data to identify paying customers, MRR, churn, expansion, customer lifecycle changes, and revenue context for reports and briefs.",
    hubSummary:
      "Use Stripe to connect subscription and customer data to companies, closed-won deals, churn events, expansion signals, and revenue reporting.",
    bestFor: [
      "Customer and subscription import",
      "MRR and paying-customer context",
      "Closed-won and churn lifecycle events",
      "Revenue-aware reporting and briefings",
    ],
    primaryCapabilities: [
      "Match Stripe customers to companies by email domain or known contact data.",
      "Create closed-won deal context from active or trialing subscriptions when appropriate.",
      "Log churn, expansion, invoices, and lifecycle events as sales activity.",
      "Include MRR, paying customers, churn events, and expansion events in state summaries and reports.",
    ],
    capabilityGroups: [
      {
        title: "Revenue-backed companies",
        description:
          "Customer IDs, subscription status, plan, MRR, and lifecycle fields can enrich company context in CloseDeals.",
      },
      {
        title: "Lifecycle automation",
        description:
          "New subscriptions, cancellations, payment events, churn, and expansion can become activity history that Claude can reason over.",
      },
      {
        title: "Revenue reporting",
        description:
          "When revenue data is available, CloseDeals can include customer and MRR summaries in state resources and custom reports.",
      },
    ],
    workflows: [
      {
        title: "Bootstrap customer context",
        description:
          "Claude can pull Stripe customers, match them to companies, and create deal context for active customers.",
      },
      {
        title: "Spot revenue movement",
        description:
          "CloseDeals can surface churn and expansion events so Claude can recommend win-back or expansion follow-up.",
      },
      {
        title: "Add revenue to briefs",
        description:
          "Morning briefs and reports can include paying-customer count, total MRR, recent churn, and expansion activity.",
      },
    ],
    usageSteps: [
      {
        title: "Connect Stripe when you have paying customers",
        description:
          "Pre-revenue teams can skip this until subscription or payment data exists.",
      },
      {
        title: "Let Claude import customers",
        description:
          "Claude can retrieve customers and subscriptions, then call CloseDeals tools to match or create the right records.",
      },
      {
        title: "Use revenue in sales decisions",
        description:
          "Ask for churn risks, expansion targets, customer context, or revenue-aware pipeline reporting.",
      },
    ],
    examplePrompts: [
      "Import my Stripe customers into CloseDeals.",
      "Which customers churned recently and need follow-up?",
      "Show me customer revenue context for this account.",
      "Create a report that includes MRR and open pipeline.",
    ],
    dataNotes: [
      {
        label: "Reads",
        value: "Customer, subscription, invoice, and lifecycle data made available through Stripe tools or webhooks.",
      },
      {
        label: "Stores",
        value: "Stripe customer IDs, subscription status, plan, MRR, revenue events, and matched company context.",
      },
      {
        label: "Connects to",
        value: "Companies, deals, activities, reports, and state summaries.",
      },
    ],
    privacyNote:
      "Stripe data is used to enrich sales context and billing state. Secrets and API keys should stay in the proper connector, environment, or secret manager.",
    relatedSlugs: ["closedeals-mcp", "claude", "gmail"],
  },
  {
    slug: "web-research",
    name: "Web Research",
    shortName: "Web Research",
    category: "External context",
    badge: "Research assist",
    icon: "search",
    headline: "Give CloseDeals fresh company and market context.",
    summary:
      "Claude can use web research to understand a company website, enrich a Company Hub, check public information, find a transcript folder convention, or gather timely context before saving the useful sales signal into CloseDeals.",
    hubSummary:
      "Use web research for website scrape, company enrichment, ICP and pitch setup, public account context, and timely sales intelligence.",
    bestFor: [
      "Company Hub setup from your website",
      "Company enrichment and account research",
      "ICP, pitch, and positioning refinement",
      "Timely public context before meetings",
    ],
    primaryCapabilities: [
      "Scrape and summarize your website into company overview, products, ICP clues, team details, and proof points.",
      "Research target accounts before meetings or outbound follow-up.",
      "Capture public company context as structured profile or intelligence records.",
      "Use Claude in Chrome or page-reading tools when a page needs browser access.",
    ],
    capabilityGroups: [
      {
        title: "Company Hub bootstrap",
        description:
          "Claude can research your website, draft a profile, infer products and ICP, then save your refinements into CloseDeals.",
      },
      {
        title: "Account context",
        description:
          "Public pages, news, hiring pages, funding announcements, and product pages can become timely context for sales conversations.",
      },
      {
        title: "Research-to-memory flow",
        description:
          "The important part is not the browsing itself. It is saving the researched sales context so future briefs and drafts benefit from it.",
      },
    ],
    workflows: [
      {
        title: "Set up my Company Hub",
        description:
          "Claude researches your website, drafts the profile, asks you to refine it, then saves it to CloseDeals.",
      },
      {
        title: "Research this account before the call",
        description:
          "Claude gathers public context, CloseDeals adds relationship history, and the meeting brief combines both.",
      },
      {
        title: "Enrich a company record",
        description:
          "Public details can be summarized and saved as company context, intelligence, or document-like reference material.",
      },
    ],
    usageSteps: [
      {
        title: "Give Claude a URL or company name",
        description:
          "Start with your website, an account website, a product page, or a public page relevant to the deal.",
      },
      {
        title: "Review the inferred sales context",
        description:
          "Claude should present a draft profile, ICP, pain points, or account notes before saving.",
      },
      {
        title: "Save the useful parts",
        description:
          "CloseDeals stores the refined company context and uses it in future retrieval.",
      },
    ],
    examplePrompts: [
      "Research our website and set up my Company Hub.",
      "Research Acme before my demo and connect it to our deal context.",
      "Find public proof points I can mention in this follow-up.",
      "Update this company profile from their website.",
    ],
    dataNotes: [
      {
        label: "Reads",
        value: "Public pages or browser-accessible pages that Claude is allowed to inspect.",
      },
      {
        label: "Stores",
        value: "Refined company profile fields, product context, account notes, intelligence summaries, and source references when useful.",
      },
      {
        label: "Pairs with",
        value: "MCP retrieval plus configured document, calendar, and email providers for full account intelligence.",
      },
    ],
    privacyNote:
      "Web research should save sales-relevant summaries and structured context, not unrelated browsing output.",
    relatedSlugs: ["claude", "closedeals-mcp", "documents"],
  },
];

export const integrationBySlug = new Map(
  integrations.map((integration) => [integration.slug, integration])
);

export function getIntegration(slug: string | undefined): IntegrationPage | undefined {
  if (!slug) return undefined;
  // "claude-cowork" was renamed to "claude" when Cowork folded into Claude.
  return integrationBySlug.get(slug === "claude-cowork" ? "claude" : slug);
}

export function getRelatedIntegrations(integration: IntegrationPage): IntegrationPage[] {
  return integration.relatedSlugs
    .map((slug) => integrationBySlug.get(slug))
    .filter((item): item is IntegrationPage => Boolean(item));
}
