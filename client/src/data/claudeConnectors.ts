export interface ClaudeConnector {
  slug: string;
  name: string;
  category: string;
  url: string;
  description: string;
  useCase: string;
  salesUse: string;
  maintainedByAnthropic: boolean;
}

export interface ClaudeConnectorCategory {
  name: string;
  count: number;
  salesUse: string;
}

export const CLAUDE_CONNECTOR_COUNT = 485;
export const CLAUDE_CONNECTOR_DIRECTORY_UPDATED = "June 18, 2026";
export const CLAUDE_CONNECTOR_SOURCE_URL = "https://github.com/rdmgator12/awesome-claude-connectors";

export const claudeConnectorCategories: ClaudeConnectorCategory[] = [
  {
    "name": "AI and ML",
    "count": 7,
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets."
  },
  {
    "name": "Automation and Integration",
    "count": 10,
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems."
  },
  {
    "name": "CMS and Web Building",
    "count": 8,
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research."
  },
  {
    "name": "Calendar and Scheduling",
    "count": 5,
    "salesUse": "Coordinate meetings, detect prep windows, schedule follow-ups, and keep deal timelines aligned with the calendar."
  },
  {
    "name": "Cloud and Infrastructure",
    "count": 15,
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales."
  },
  {
    "name": "Communication",
    "count": 22,
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts."
  },
  {
    "name": "Customer Support",
    "count": 10,
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk."
  },
  {
    "name": "Data and Analytics",
    "count": 40,
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights."
  },
  {
    "name": "Design and Creative",
    "count": 25,
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers."
  },
  {
    "name": "Desktop Automation",
    "count": 9,
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through."
  },
  {
    "name": "Development Tools",
    "count": 32,
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions."
  },
  {
    "name": "Documents and Files",
    "count": 23,
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs."
  },
  {
    "name": "Education",
    "count": 3,
    "salesUse": "Create enablement content, training materials, onboarding guides, and learning paths for customers or sales teams."
  },
  {
    "name": "Entertainment",
    "count": 6,
    "salesUse": "Research events, media, creators, and partnership opportunities that may create relationship or campaign context."
  },
  {
    "name": "Finance and Trading",
    "count": 63,
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting."
  },
  {
    "name": "Government and Nonprofit",
    "count": 9,
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions."
  },
  {
    "name": "Healthcare and Life Sciences",
    "count": 26,
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation."
  },
  {
    "name": "Jobs",
    "count": 7,
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change."
  },
  {
    "name": "Legal",
    "count": 22,
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal."
  },
  {
    "name": "Lifestyle and Local",
    "count": 9,
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context."
  },
  {
    "name": "Marketing and Sales",
    "count": 43,
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach."
  },
  {
    "name": "Observability and Monitoring",
    "count": 10,
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management."
  },
  {
    "name": "Productivity",
    "count": 19,
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through."
  },
  {
    "name": "Project Management",
    "count": 12,
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables."
  },
  {
    "name": "Research and Academic",
    "count": 6,
    "salesUse": "Use research papers, datasets, publications, and evidence to support consultative selling and complex buyer education."
  },
  {
    "name": "SAP",
    "count": 4,
    "salesUse": "Connect ERP and enterprise operations context to account planning, procurement, finance, and implementation workflows."
  },
  {
    "name": "SEO and Web",
    "count": 13,
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest."
  },
  {
    "name": "Security",
    "count": 9,
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles."
  },
  {
    "name": "Ticketing and Events",
    "count": 3,
    "salesUse": "Use event, ticketing, and attendance data for field sales, sponsorships, prospecting, and relationship context."
  },
  {
    "name": "Travel",
    "count": 15,
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities."
  }
];

export const claudeConnectors: ClaudeConnector[] = [
  {
    "slug": "cloudglue",
    "name": "Cloudglue",
    "category": "AI and ML",
    "url": "https://cloudglue.dev",
    "description": "Video analysis and processing",
    "useCase": "Extracting insights from video content, automated video summarization.",
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "elevenlabs-agents-mcp-app",
    "name": "ElevenLabs Agents MCP App",
    "category": "AI and ML",
    "url": "https://elevenlabs.io/conversational-ai",
    "description": "Build conversational AI agents with voice",
    "useCase": "Voice-enabled AI assistants, phone agents, voice-first applications.",
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "elevenlabs-player",
    "name": "ElevenLabs Player",
    "category": "AI and ML",
    "url": "https://elevenlabs.io/text-to-speech",
    "description": "Audio generation and playback",
    "useCase": "Text-to-speech, audio content creation, voiceover generation.",
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "hugging-face",
    "name": "Hugging Face",
    "category": "AI and ML",
    "url": "https://huggingface.co",
    "description": "Access Hugging Face Hub models and Gradio apps",
    "useCase": "Model exploration, running inference on hosted models, discovering pretrained models for ML workflows.",
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "owkin",
    "name": "Owkin",
    "category": "AI and ML",
    "url": "https://owkin.com",
    "description": "AI agents for biology",
    "useCase": "Biological research, computational biology workflows, drug discovery.",
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tooluniverse",
    "name": "ToolUniverse",
    "category": "AI and ML",
    "url": "https://tooluniverse.org",
    "description": "Access 600+ scientific tools",
    "useCase": "Scientific computing, running domain-specific tools for chemistry, physics, and biology research.",
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "wolfram",
    "name": "Wolfram",
    "category": "AI and ML",
    "url": "https://www.wolframalpha.com",
    "description": "Inject precise computation and curated knowledge",
    "useCase": "Symbolic math, unit conversions, real-world data lookups, scientific calculation, and step-by-step problem solving against Wolfram's knowledge engine.",
    "salesUse": "Use AI, audio, video, and model tools to enrich account research, summarize buyer signals, and create better sales assets.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cdata-connect-ai",
    "name": "CData Connect AI",
    "category": "Automation and Integration",
    "url": "https://www.cdata.com",
    "description": "Managed MCP for 350+ data sources",
    "useCase": "Universal data connector, querying databases and SaaS APIs through a single interface.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ifttt",
    "name": "IFTTT",
    "category": "Automation and Integration",
    "url": "https://ifttt.com",
    "description": "Automate 1000+ apps",
    "useCase": "Cross-app automation, trigger-based workflows connecting disparate services.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "jentic",
    "name": "Jentic",
    "category": "Automation and Integration",
    "url": "https://jentic.com",
    "description": "Universal tool access",
    "useCase": "Connecting to APIs without writing integration code.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "make",
    "name": "Make",
    "category": "Automation and Integration",
    "url": "https://www.make.com",
    "description": "Run automation scenarios",
    "useCase": "Visual workflow automation, connecting apps without code.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "n8n",
    "name": "n8n",
    "category": "Automation and Integration",
    "url": "https://n8n.io",
    "description": "Run automation workflows",
    "useCase": "Self-hosted workflow automation, open-source alternative to Zapier.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "playmcp",
    "name": "PlayMCP",
    "category": "Automation and Integration",
    "url": "https://playmcp.kakao.com",
    "description": "Kakao MCP gateway and toolbox",
    "useCase": "Browsing Kakao-registered MCP servers, bundling up to 10 into a personal toolbox, and routing through a single OAuth2 gateway endpoint.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tines",
    "name": "Tines",
    "category": "Automation and Integration",
    "url": "https://www.tines.com",
    "description": "Deploy and manage automation servers",
    "useCase": "Security orchestration, workflow automation for SecOps.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tray-ai",
    "name": "Tray.ai",
    "category": "Automation and Integration",
    "url": "https://tray.ai",
    "description": "AI orchestration platform with iPaaS, agent builder, and 700+ connectors",
    "useCase": "Enterprise integration with built-in governance, MCP tool policies via Agent Gateway, embedded automation across business apps.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "workato",
    "name": "Workato",
    "category": "Automation and Integration",
    "url": "https://www.workato.com",
    "description": "Automate and connect apps",
    "useCase": "Enterprise integration, workflow automation across business systems.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zapier",
    "name": "Zapier",
    "category": "Automation and Integration",
    "url": "https://zapier.com",
    "description": "Automate workflows across apps",
    "useCase": "No-code automation, connecting 6000+ apps with trigger-based workflows.",
    "salesUse": "Automate handoffs between sales tools, trigger follow-up workflows, and keep CloseDeals context moving across systems.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "busycal",
    "name": "BusyCal",
    "category": "Calendar and Scheduling",
    "url": "https://www.busymac.com/busycal",
    "description": "Calendar management for macOS",
    "useCase": "Managing complex schedules on Apple devices, syncing with multiple calendar providers.",
    "salesUse": "Coordinate meetings, detect prep windows, schedule follow-ups, and keep deal timelines aligned with the calendar.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "calendly",
    "name": "Calendly",
    "category": "Calendar and Scheduling",
    "url": "https://calendly.com",
    "description": "Event types and bookings",
    "useCase": "Scheduling meetings, managing availability, automating appointment booking workflows.",
    "salesUse": "Coordinate meetings, detect prep windows, schedule follow-ups, and keep deal timelines aligned with the calendar.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clockwise",
    "name": "Clockwise",
    "category": "Calendar and Scheduling",
    "url": "https://www.getclockwise.com",
    "description": "AI-powered calendar and time management",
    "useCase": "Intelligent scheduling, focus-time protection, meeting coordination, calendar optimization.",
    "salesUse": "Coordinate meetings, detect prep windows, schedule follow-ups, and keep deal timelines aligned with the calendar.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fantastical",
    "name": "Fantastical",
    "category": "Calendar and Scheduling",
    "url": "https://flexibits.com/fantastical",
    "description": "Calendar management for Apple devices",
    "useCase": "Natural language event creation, calendar views, Apple ecosystem calendar management.",
    "salesUse": "Coordinate meetings, detect prep windows, schedule follow-ups, and keep deal timelines aligned with the calendar.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "google-calendar",
    "name": "Google Calendar",
    "category": "Calendar and Scheduling",
    "url": "https://calendar.google.com",
    "description": "Manage your schedule and coordinate meetings",
    "useCase": "Creating and updating events, finding free time, coordinating across multiple calendars, scheduling automation.",
    "salesUse": "Coordinate meetings, detect prep windows, schedule follow-ups, and keep deal timelines aligned with the calendar.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "aws-api-mcp-server",
    "name": "AWS API MCP Server",
    "category": "Cloud and Infrastructure",
    "url": "https://aws.amazon.com",
    "description": "Manage AWS resources",
    "useCase": "Cloud infrastructure management, querying AWS services, deployment automation.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "aws-marketplace",
    "name": "AWS Marketplace",
    "category": "Cloud and Infrastructure",
    "url": "https://aws.amazon.com/marketplace",
    "description": "Browse cloud solutions",
    "useCase": "Discovering SaaS tools and infrastructure components on AWS.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "azure-mcp-server",
    "name": "Azure MCP Server",
    "category": "Cloud and Infrastructure",
    "url": "https://learn.microsoft.com/en-us/azure/developer/azure-mcp-server/",
    "description": "Manage Azure resources via natural language",
    "useCase": "Querying storage accounts, running KQL against databases, deploying with Entra ID auth and RBAC scoping.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cloudflare-developer-platform",
    "name": "Cloudflare Developer Platform",
    "category": "Cloud and Infrastructure",
    "url": "https://www.cloudflare.com",
    "description": "Compute, storage, and AI on Cloudflare",
    "useCase": "Edge deployment, Workers management, CDN configuration, AI inference at the edge.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "databricks",
    "name": "Databricks",
    "category": "Cloud and Infrastructure",
    "url": "https://www.databricks.com",
    "description": "Unity Catalog and Mosaic AI",
    "useCase": "Data engineering, ML model management, lakehouse analytics.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "dremio-cloud",
    "name": "Dremio Cloud",
    "category": "Cloud and Infrastructure",
    "url": "https://www.dremio.com",
    "description": "Access lakehouse data",
    "useCase": "Querying data lakes, federated SQL across multiple data sources.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "google-compute-engine",
    "name": "Google Compute Engine",
    "category": "Cloud and Infrastructure",
    "url": "https://cloud.google.com/compute",
    "description": "GCP virtual machine management and provisioning",
    "useCase": "Managing GCP virtual machines, instance configuration, cloud compute workflows.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "kubernetes-mcp-server",
    "name": "Kubernetes MCP Server",
    "category": "Cloud and Infrastructure",
    "url": "https://kubernetes.io",
    "description": "Container orchestration cluster management via kubectl",
    "useCase": "Cluster management, pod debugging, deployment automation.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "motherduck",
    "name": "MotherDuck",
    "category": "Cloud and Infrastructure",
    "url": "https://motherduck.com",
    "description": "DuckDB in the cloud",
    "useCase": "Serverless analytical queries, local-first data analysis that scales to cloud.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "netlify",
    "name": "Netlify",
    "category": "Cloud and Infrastructure",
    "url": "https://www.netlify.com",
    "description": "Create, deploy, and manage websites",
    "useCase": "Static site deployment, serverless functions, CI/CD for web projects.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "planetscale",
    "name": "PlanetScale",
    "category": "Cloud and Infrastructure",
    "url": "https://planetscale.com",
    "description": "Managed PostgreSQL and MySQL",
    "useCase": "Database branching, schema management, serverless database operations.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "quicknode",
    "name": "QuickNode",
    "category": "Cloud and Infrastructure",
    "url": "https://www.quicknode.com",
    "description": "High-performance Blockchain RPC infrastructure across 80+ chains",
    "useCase": "Web3 endpoint provisioning, onchain data streaming, Blockchain app scaling, multi-chain development.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "starburst",
    "name": "Starburst",
    "category": "Cloud and Infrastructure",
    "url": "https://www.starburst.io",
    "description": "Federated data access",
    "useCase": "Querying data across multiple sources with a single SQL interface.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "supabase",
    "name": "Supabase",
    "category": "Cloud and Infrastructure",
    "url": "https://supabase.com",
    "description": "Databases, auth, and storage",
    "useCase": "Postgres-backed backend, real-time subscriptions, auth, file storage for modern apps.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "vercel",
    "name": "Vercel",
    "category": "Cloud and Infrastructure",
    "url": "https://vercel.com",
    "description": "Analyze, debug, and manage deployments",
    "useCase": "Next.js deployment, serverless functions, edge config, deployment analytics.",
    "salesUse": "Understand technical accounts, customer infrastructure, implementation blockers, and product environments that matter in technical sales.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "adobe-experience-manager",
    "name": "Adobe Experience Manager",
    "category": "CMS and Web Building",
    "url": "https://business.adobe.com/products/experience-manager/adobe-experience-manager.html",
    "description": "Enterprise content and digital asset management",
    "useCase": "Large-scale web content management, digital asset workflows, omnichannel experience delivery for enterprises.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "base44",
    "name": "Base44",
    "category": "CMS and Web Building",
    "url": "https://base44.com",
    "description": "Build and manage Base44 apps",
    "useCase": "Low-code app development on the Base44 platform.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "natoma",
    "name": "Natoma",
    "category": "CMS and Web Building",
    "url": "https://natoma.com",
    "description": "Internal tools and apps",
    "useCase": "Building internal dashboards and admin tools.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sanity",
    "name": "Sanity",
    "category": "CMS and Web Building",
    "url": "https://www.sanity.io",
    "description": "Manage content in Sanity CMS",
    "useCase": "Headless CMS content management, structured content queries, editorial workflows.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "shopify",
    "name": "Shopify",
    "category": "CMS and Web Building",
    "url": "https://www.shopify.com",
    "description": "Build, manage, and analyze your Shopify store",
    "useCase": "Storefront management, product and inventory queries, order analytics, e-commerce automation.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "webflow",
    "name": "Webflow",
    "category": "CMS and Web Building",
    "url": "https://webflow.com",
    "description": "CMS and site management",
    "useCase": "Visual web development, CMS content management, design-to-production workflows.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "wix",
    "name": "Wix",
    "category": "CMS and Web Building",
    "url": "https://www.wix.com",
    "description": "Website creation and management on the Wix platform",
    "useCase": "Site building, e-commerce setup, domain management, blog publishing.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "wordpress-com",
    "name": "WordPress.com",
    "category": "CMS and Web Building",
    "url": "https://wordpress.com",
    "description": "Manage WordPress sites",
    "useCase": "Content management, plugin configuration, site administration for WordPress.",
    "salesUse": "Use website, CMS, and commerce content as sales context for positioning, proof points, launches, and account research.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "circleback",
    "name": "Circleback",
    "category": "Communication",
    "url": "https://circleback.ai",
    "description": "Meeting context and notes",
    "useCase": "Pulling context from past meetings into current conversations.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fathom",
    "name": "Fathom",
    "category": "Communication",
    "url": "https://fathom.ai",
    "description": "Meeting recording, transcription, and AI summaries",
    "useCase": "Automatic Zoom/Meet/Teams call recording, AI-generated summaries, action-item extraction, CRM sync.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fellow-ai",
    "name": "Fellow.ai",
    "category": "Communication",
    "url": "https://fellow.app",
    "description": "Chat with your meeting data",
    "useCase": "Querying meeting transcripts, finding action items, reviewing past discussions.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fireflies",
    "name": "Fireflies",
    "category": "Communication",
    "url": "https://fireflies.ai",
    "description": "Meeting transcripts and search",
    "useCase": "Searching across all meeting transcripts, extracting decisions and action items.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fyxer",
    "name": "Fyxer",
    "category": "Communication",
    "url": "https://fyxer.com",
    "description": "AI email assistant for inbox and replies",
    "useCase": "Inbox triage, drafting context-aware replies in your voice, follow-up automation.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "gmail",
    "name": "Gmail",
    "category": "Communication",
    "url": "https://mail.google.com",
    "description": "Draft replies, summarize threads, and search your inbox",
    "useCase": "Email triage, composing context-aware replies, finding specific conversations, summarizing long threads.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "grain",
    "name": "Grain",
    "category": "Communication",
    "url": "https://grain.com",
    "description": "Turn meetings into insights and next steps",
    "useCase": "Meeting recording, AI-generated highlights, deal-coaching insights, automated CRM updates.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "granola",
    "name": "Granola",
    "category": "Communication",
    "url": "https://granola.ai",
    "description": "AI notepad for meetings",
    "useCase": "Real-time meeting notes with AI enhancement, structured meeting summaries.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "krisp",
    "name": "Krisp",
    "category": "Communication",
    "url": "https://krisp.ai",
    "description": "Meeting transcripts",
    "useCase": "Noise-cancelled meeting transcription, speaker identification.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "meetgeek",
    "name": "MeetGeek",
    "category": "Communication",
    "url": "https://meetgeek.ai",
    "description": "Meetings and transcripts",
    "useCase": "Automated meeting recording, transcript search, meeting analytics.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "minutes-meeting-memory-for-ai",
    "name": "Minutes - Meeting Memory for AI",
    "category": "Communication",
    "url": "https://minutes.me",
    "description": "Local-only meeting transcription",
    "useCase": "Privacy-first meeting transcription that processes entirely on-device. No data leaves your machine.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "otter-ai",
    "name": "Otter.ai",
    "category": "Communication",
    "url": "https://otter.ai",
    "description": "Meeting intelligence and transcription",
    "useCase": "Live meeting notes, searchable transcripts, automatic summaries and action items across Zoom/Meet/Teams.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "outlook",
    "name": "Outlook",
    "category": "Communication",
    "url": "https://outlook.com",
    "description": "Email, calendar, and contacts in one place",
    "useCase": "Email management, calendar scheduling, contact organization, task tracking.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "quo",
    "name": "Quo",
    "category": "Communication",
    "url": "https://www.quo.com",
    "description": "Business phone with call insights and transcripts",
    "useCase": "Pulling call transcripts, surfacing missed-opportunity patterns from voice/SMS, querying voicemail history.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "read-ai",
    "name": "Read AI",
    "category": "Communication",
    "url": "https://www.read.ai",
    "description": "Bring meeting transcripts and summaries into Claude",
    "useCase": "Meeting recording across Zoom/Meet/Teams, AI-generated summaries, sentiment and engagement analytics, action-item extraction.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "slack",
    "name": "Slack",
    "category": "Communication",
    "url": "https://slack.com",
    "description": "Send messages, create canvases, and fetch data from Slack",
    "useCase": "Team communication, searching channel history, posting updates, creating collaborative documents.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "superhuman-mail",
    "name": "Superhuman Mail",
    "category": "Communication",
    "url": "https://superhuman.com",
    "description": "Drive your email and calendar from Claude",
    "useCase": "Inbox triage at speed, AI-drafted replies in personal voice, calendar coordination, follow-up automation.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tldv",
    "name": "tldv",
    "category": "Communication",
    "url": "https://tldv.io",
    "description": "AI meeting notetaker for Zoom, Google Meet, and Teams",
    "useCase": "Pulling call transcripts and AI summaries, extracting action items, searching past meeting insights, syncing notes to CRM.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "twilio",
    "name": "Twilio",
    "category": "Communication",
    "url": "https://www.twilio.com",
    "description": "Programmable messaging, voice, and customer engagement APIs",
    "useCase": "SMS/MMS/RCS/WhatsApp messaging, phone-number provisioning, verification flows for production apps.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "vani-by-zoho",
    "name": "Vani by Zoho",
    "category": "Communication",
    "url": "https://www.vanihq.com",
    "description": "Collaboration spaces by Zoho",
    "useCase": "Team messaging, shared spaces, creating and sharing Vani content across projects.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "webex-meetings",
    "name": "Webex Meetings",
    "category": "Communication",
    "url": "https://www.webex.com/meetings.html",
    "description": "AI-powered workflows for Cisco Webex meetings",
    "useCase": "Meeting summaries, action-item extraction, post-meeting follow-up across Webex calls.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zoom-for-claude",
    "name": "Zoom for Claude",
    "category": "Communication",
    "url": "https://zoom.us",
    "description": "Search, recap, and act on Zoom meetings",
    "useCase": "Meeting recaps, finding key moments in recordings, extracting action items from Zoom calls.",
    "salesUse": "Turn emails, meetings, calls, chats, and transcripts into relationship history, action items, and follow-up drafts.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "computer-by-devrev",
    "name": "Computer by DevRev",
    "category": "Customer Support",
    "url": "https://devrev.ai/meet-computer",
    "description": "Conversational AI teammate with shared memory",
    "useCase": "Ticket resolution, service desk automation, CRM updates, customer support.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "freshservice",
    "name": "Freshservice",
    "category": "Customer Support",
    "url": "https://www.freshworks.com/freshservice/",
    "description": "IT service management and ticketing",
    "useCase": "Managing IT tickets, assets, and change requests, automating service-desk workflows.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "guru",
    "name": "Guru",
    "category": "Customer Support",
    "url": "https://www.getguru.com",
    "description": "Access company knowledge base",
    "useCase": "Finding internal documentation, answering team questions from a centralized knowledge source.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "intercom",
    "name": "Intercom",
    "category": "Customer Support",
    "url": "https://www.intercom.com",
    "description": "Customer insights and support data",
    "useCase": "Analyzing customer conversations, tracking support trends, surfacing customer feedback.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lorikeet",
    "name": "Lorikeet",
    "category": "Customer Support",
    "url": "https://lorikeet.ai",
    "description": "Universal support concierge",
    "useCase": "Automated customer support workflows, ticket routing, response generation.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pylon",
    "name": "Pylon",
    "category": "Customer Support",
    "url": "https://usepylon.com",
    "description": "Support issues management",
    "useCase": "Tracking and managing support tickets, escalation workflows.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "rt-request-tracker",
    "name": "RT (Request Tracker)",
    "category": "Customer Support",
    "url": "https://bestpractical.com/request-tracker",
    "description": "Search tickets and manage queues",
    "useCase": "IT helpdesk workflows, ticket search, queue management for open-source RT installations.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "unthread",
    "name": "Unthread",
    "category": "Customer Support",
    "url": "https://unthread.io",
    "description": "Support ticket management",
    "useCase": "Converting Slack messages into trackable support tickets.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "unwrap",
    "name": "Unwrap",
    "category": "Customer Support",
    "url": "https://www.unwrap.ai",
    "description": "Customer feedback analysis",
    "useCase": "Aggregating and analyzing feedback across channels, surfacing product themes and sentiment.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zoho-desk",
    "name": "Zoho Desk",
    "category": "Customer Support",
    "url": "https://www.zoho.com/desk",
    "description": "Helpdesk and support ticket automation",
    "useCase": "Ticket routing, SLA management, customer support analytics, knowledge base integration.",
    "salesUse": "Surface support issues, customer feedback, product friction, escalation history, and renewal or expansion risk.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "adobe-customer-journey-analytics",
    "name": "Adobe Customer Journey Analytics",
    "category": "Data and Analytics",
    "url": "https://business.adobe.com/products/adobe-analytics/customer-journey-analytics.html",
    "description": "Cross-channel analytics across the full customer journey",
    "useCase": "Omnichannel journey analysis, attribution modeling, customer-level insights, conversion optimization.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "amplitude",
    "name": "Amplitude",
    "category": "Data and Analytics",
    "url": "https://amplitude.com",
    "description": "Search and get product analytics insights",
    "useCase": "Understanding user behavior, funnel analysis, retention metrics, A/B test results.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "aura",
    "name": "Aura",
    "category": "Data and Analytics",
    "url": "https://aura.co",
    "description": "Company and workforce analytics",
    "useCase": "HR analytics, workforce planning, organizational insights.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "blockchainquery",
    "name": "BlockchainQuery",
    "category": "Data and Analytics",
    "url": "https://www.blockchainquery.com",
    "description": "Blockchain data across 60+ networks",
    "useCase": "Querying on-chain data, analyzing transaction history, monitoring wallet activity across multiple chains.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "blockscout",
    "name": "Blockscout",
    "category": "Data and Analytics",
    "url": "https://www.blockscout.com",
    "description": "Analyze Blockchain data with a block explorer",
    "useCase": "Smart contract verification, transaction tracing, token analytics.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ckan-mcp-server",
    "name": "CKAN MCP Server",
    "category": "Data and Analytics",
    "url": "https://ckan.org",
    "description": "Access open data portals",
    "useCase": "Querying government and public datasets, open data exploration for research.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "contentsquare",
    "name": "Contentsquare",
    "category": "Data and Analytics",
    "url": "https://contentsquare.com",
    "description": "Digital experience analytics and session replay",
    "useCase": "Understanding user behavior across web and mobile, identifying UX friction, conversion optimization.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "coupler-io",
    "name": "Coupler.io",
    "category": "Data and Analytics",
    "url": "https://www.coupler.io",
    "description": "Pull data from hundreds of sources",
    "useCase": "Cross-platform data aggregation, building dashboards from multiple SaaS tools.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "datahub",
    "name": "DataHub",
    "category": "Data and Analytics",
    "url": "https://datahub.com",
    "description": "Connect AI agents to enterprise data and context",
    "useCase": "Data discovery, cataloging, lineage tracking, governed access to enterprise datasets.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "dbt",
    "name": "dbt",
    "category": "Data and Analytics",
    "url": "https://www.getdbt.com",
    "description": "Explore, query, and build with dbt projects",
    "useCase": "Analytics engineering, data transformation, modeling and testing data pipelines.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "enterpret",
    "name": "Enterpret",
    "category": "Data and Analytics",
    "url": "https://www.enterpret.com",
    "description": "Unified customer feedback analysis",
    "useCase": "Aggregating feedback from multiple channels, identifying product themes and trends.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "felt-maps",
    "name": "Felt Maps",
    "category": "Data and Analytics",
    "url": "https://felt.com",
    "description": "Collaborative geospatial mapping and analysis",
    "useCase": "Mapping spatial data, geographic analysis, sharing interactive maps with teams.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "google-cloud-bigquery",
    "name": "Google Cloud BigQuery",
    "category": "Data and Analytics",
    "url": "https://cloud.google.com/bigquery",
    "description": "Analytical insights from Google BigQuery",
    "useCase": "Large-scale data analysis, SQL queries against data warehouses, business intelligence.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "hex",
    "name": "Hex",
    "category": "Data and Analytics",
    "url": "https://hex.tech",
    "description": "Answer questions with Hex notebooks",
    "useCase": "Data science workflows, querying databases via notebooks, sharing analytical results.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "kpler",
    "name": "Kpler",
    "category": "Data and Analytics",
    "url": "https://www.kpler.com",
    "description": "Real-time trade and maritime intelligence for global markets",
    "useCase": "Vessel tracking, commodity flow analysis, supply chain monitoring, market intelligence.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "listen-labs",
    "name": "Listen Labs",
    "category": "Data and Analytics",
    "url": "https://listenlabs.ai",
    "description": "User research and insights analysis",
    "useCase": "Synthesizing user interviews, surfacing customer insights, qualitative research at scale.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "metabase",
    "name": "Metabase",
    "category": "Data and Analytics",
    "url": "https://www.metabase.com",
    "description": "Analytics and dashboards",
    "useCase": "Business intelligence, SQL-free data exploration, embedded analytics.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "metabase-unofficial-community",
    "name": "Metabase (Unofficial - Community)",
    "category": "Data and Analytics",
    "url": "https://github.com/jerichosequitin/metabase-mcp",
    "description": "Community MCP server for Metabase BI data access",
    "useCase": "Run SQL queries, execute saved cards, browse dashboards and databases, optimize token usage with caching.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "microsoft-clarity",
    "name": "Microsoft Clarity",
    "category": "Data and Analytics",
    "url": "https://clarity.microsoft.com",
    "description": "Session replays and heatmaps",
    "useCase": "Understanding how users interact with your website, identifying UX friction points.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "microsoft-dataverse",
    "name": "Microsoft Dataverse",
    "category": "Data and Analytics",
    "url": "https://www.microsoft.com/en-us/power-platform/dataverse",
    "description": "Query and manage Power Platform data",
    "useCase": "Reading and writing Dataverse tables, building data-backed Power Platform apps, enterprise data operations.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mixpanel",
    "name": "Mixpanel",
    "category": "Data and Analytics",
    "url": "https://mixpanel.com",
    "description": "Analyze and query product data",
    "useCase": "Event-based analytics, cohort analysis, engagement tracking.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "monte-carlo",
    "name": "Monte Carlo",
    "category": "Data and Analytics",
    "url": "https://www.montecarlodata.com",
    "description": "Data and AI observability",
    "useCase": "Detecting data freshness, schema, volume, and quality incidents across warehouses, lakes, and ML pipelines.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "omni-analytics",
    "name": "Omni Analytics",
    "category": "Data and Analytics",
    "url": "https://omni.co",
    "description": "Query data via natural language",
    "useCase": "Asking business questions in plain English against your data warehouse.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "orion-by-gravity",
    "name": "Orion by Gravity",
    "category": "Data and Analytics",
    "url": "https://www.bygravity.com",
    "description": "Autonomous AI analyst for your data stack",
    "useCase": "Proactive data monitoring, automated insight generation, Looker and warehouse analysis delivered to Slack.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pigment",
    "name": "Pigment",
    "category": "Data and Analytics",
    "url": "https://www.gopigment.com",
    "description": "Analyze business planning data",
    "useCase": "Financial planning, revenue forecasting, scenario modeling.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "posthog",
    "name": "PostHog",
    "category": "Data and Analytics",
    "url": "https://posthog.com",
    "description": "Query and manage product insights",
    "useCase": "Open-source product analytics, feature flags, session recording analysis.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "qlik",
    "name": "Qlik",
    "category": "Data and Analytics",
    "url": "https://www.qlik.com",
    "description": "Data integration, quality, and AI-powered analytics platform",
    "useCase": "Data integration, self-service analytics, interactive dashboards, business intelligence reporting.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ramp-data",
    "name": "Ramp Data",
    "category": "Data and Analytics",
    "url": "https://ramp.com/data",
    "description": "Anonymized business spending data across 50,000+ companies",
    "useCase": "Benchmarking corporate spend, tracking AI/advertising adoption trends, surfacing economic signals from real transactions.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "shapes",
    "name": "Shapes",
    "category": "Data and Analytics",
    "url": "https://shapes.co",
    "description": "HR people analytics covering headcount, comp, DEI, and time off",
    "useCase": "Querying live workforce data through chat, surfacing engagement trends, automating people-analytics reports.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sigma",
    "name": "Sigma",
    "category": "Data and Analytics",
    "url": "https://sigmacomputing.com",
    "description": "Natural-language data exploration on warehouse data",
    "useCase": "Asking governed questions of cloud-warehouse data, generating explorable workbooks, deploying AI agents that respect column-level security.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "similarweb",
    "name": "Similarweb",
    "category": "Data and Analytics",
    "url": "https://www.similarweb.com",
    "description": "Web, mobile app, and market data",
    "useCase": "Competitive analysis, traffic estimation, market research.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "snowflake",
    "name": "Snowflake",
    "category": "Data and Analytics",
    "url": "https://www.snowflake.com",
    "description": "Structured and unstructured data",
    "useCase": "Data warehousing, cross-cloud analytics, data sharing.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "stats-compass",
    "name": "Stats Compass",
    "category": "Data and Analytics",
    "url": "https://statscompass.com",
    "description": "Data science tools for loading, visualization, and ML",
    "useCase": "Statistical analysis, data visualization, running ML models within Claude.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "supermetrics-marketing-analytics",
    "name": "Supermetrics Marketing Analytics",
    "category": "Data and Analytics",
    "url": "https://supermetrics.com",
    "description": "Marketing performance data",
    "useCase": "Aggregating marketing metrics across ad platforms, reporting automation.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tableau-mcp-server",
    "name": "Tableau MCP Server",
    "category": "Data and Analytics",
    "url": "https://www.tableau.com",
    "description": "Data visualization and business intelligence dashboards",
    "useCase": "Interactive analytics, visual data exploration, cross-source reporting, dashboard publishing.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "thoughtspot-spotter",
    "name": "ThoughtSpot Spotter",
    "category": "Data and Analytics",
    "url": "https://www.thoughtspot.com",
    "description": "AI data analyst from question to trusted insight",
    "useCase": "Natural-language data exploration on enterprise warehouses, governed semantic-model queries, automated chart generation grounded in a curated business glossary.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "visier",
    "name": "Visier",
    "category": "Data and Analytics",
    "url": "https://www.visier.com",
    "description": "People and productivity insights",
    "useCase": "Workforce analytics, talent planning, organizational health metrics.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "windsor-ai",
    "name": "Windsor.ai",
    "category": "Data and Analytics",
    "url": "https://windsor.ai",
    "description": "Connect 325+ marketing data sources",
    "useCase": "Marketing attribution, cross-channel performance analysis.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zocks",
    "name": "Zocks",
    "category": "Data and Analytics",
    "url": "https://www.zocks.ai",
    "description": "Analyze client conversations",
    "useCase": "Financial advisor conversation analysis, compliance review, client insight extraction.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zoho-analytics",
    "name": "Zoho Analytics",
    "category": "Data and Analytics",
    "url": "https://www.zoho.com/analytics",
    "description": "Self-service BI and reporting across the Zoho stack",
    "useCase": "Visual analytics across Zoho CRM/Books/Desk data, custom dashboards, AI-assisted data preparation and natural-language querying.",
    "salesUse": "Pull product, customer, warehouse, BI, and usage data into account plans, pipeline reviews, and buyer-specific insights.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "adobe-for-creativity",
    "name": "Adobe for creativity",
    "category": "Design and Creative",
    "url": "https://developer.adobe.com/adobe-for-creativity/",
    "description": "Photoshop, Lightroom, Illustrator, Firefly, Premiere, Express, InDesign, and Adobe Stock through Claude",
    "useCase": "Edit photos and vectors, design from templates, resize video for social, license stock - all through natural language without app-switching.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "autodesk-fusion",
    "name": "Autodesk Fusion",
    "category": "Design and Creative",
    "url": "https://www.autodesk.com/products/fusion-360",
    "description": "Create, modify, and inspect CAD geometry in Fusion",
    "useCase": "Parametric CAD modeling, mechanical part design, engineering geometry inspection.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "b12-website-generator",
    "name": "B12 Website Generator",
    "category": "Design and Creative",
    "url": "https://www.b12.io",
    "description": "Create websites with AI",
    "useCase": "Rapid website prototyping, small business site generation.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "blender",
    "name": "Blender",
    "category": "Design and Creative",
    "url": "https://www.blender.org",
    "description": "Natural language interface to Blender's Python API and docs",
    "useCase": "3D modeling automation, scene scripting, animation workflows controlled by natural language.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "canva",
    "name": "Canva",
    "category": "Design and Creative",
    "url": "https://www.canva.com",
    "description": "Create, autofill, and export designs",
    "useCase": "Quick graphics, social media posts, presentation slides, brand-consistent visual content.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "descript",
    "name": "Descript",
    "category": "Design and Creative",
    "url": "https://www.descript.com",
    "description": "Import, edit, or create video with prompts",
    "useCase": "Podcast and video editing through transcript editing, AI voice cloning, automated multi-cam editing, and script-driven video production.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "eraser",
    "name": "Eraser",
    "category": "Design and Creative",
    "url": "https://www.eraser.io",
    "description": "AI co-pilot for technical design and documentation",
    "useCase": "Diagram-as-code architecture diagrams, codebase-driven system diagrams, sequence and ERD generation that exports cleanly to PNG/SVG/MD.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "excalidraw",
    "name": "Excalidraw",
    "category": "Design and Creative",
    "url": "https://excalidraw.com",
    "description": "Interactive hand-drawn style diagrams",
    "useCase": "Whiteboarding, architecture sketches, informal diagrams that feel approachable.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "figma",
    "name": "Figma",
    "category": "Design and Creative",
    "url": "https://www.figma.com",
    "description": "Generate diagrams and code from Figma designs",
    "useCase": "Design-to-code workflows, inspecting Figma files, extracting design tokens.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "gamma",
    "name": "Gamma",
    "category": "Design and Creative",
    "url": "https://gamma.app",
    "description": "AI-powered presentations, docs, and webpages",
    "useCase": "Rapid presentation generation, visual document creation, landing pages.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "hyperframes-by-heygen",
    "name": "HyperFrames by HeyGen",
    "category": "Design and Creative",
    "url": "https://hyperframes.heygen.com/",
    "description": "Build animated slides and motion graphics with HTML",
    "useCase": "Motion design, animated presentation frames, HTML-based graphics for video and slides.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lens-studio",
    "name": "Lens Studio",
    "category": "Design and Creative",
    "url": "https://ar.snap.com/lens-studio",
    "description": "Build, debug, and generate Lenses for Snapchat and Spectacles",
    "useCase": "AR Lens development, asset and effect generation, Snap Spectacles content creation.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lucid",
    "name": "Lucid",
    "category": "Design and Creative",
    "url": "https://lucid.co",
    "description": "Ideation and diagramming",
    "useCase": "Flowcharts, org charts, process maps, collaborative visual planning.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "magic-patterns",
    "name": "Magic Patterns",
    "category": "Design and Creative",
    "url": "https://www.magicpatterns.com",
    "description": "AI-powered UI pattern exploration and component prototyping",
    "useCase": "UI pattern exploration, design iteration, component prototyping.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mermaid-chart",
    "name": "Mermaid Chart",
    "category": "Design and Creative",
    "url": "https://www.mermaidchart.com",
    "description": "Validate Mermaid syntax and render SVG diagrams",
    "useCase": "Architecture diagrams, sequence diagrams, flowcharts rendered from code. Clean SVG output for docs and papers.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "miro",
    "name": "Miro",
    "category": "Design and Creative",
    "url": "https://miro.com",
    "description": "Collaborative online whiteboard for teams",
    "useCase": "Mind mapping, workshop facilitation, brainstorming, visual project planning.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "openstaad-mcp-server",
    "name": "OpenSTAAD MCP Server",
    "category": "Design and Creative",
    "url": "https://www.bentley.com/software/staad-pro/",
    "description": "Bentley STAAD.Pro structural analysis via the OpenSTAAD API",
    "useCase": "Programmatic access to STAAD.Pro models, finite-element analysis automation, structural design integration with custom apps.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "resolume-arena-mcp-server",
    "name": "Resolume Arena MCP Server",
    "category": "Design and Creative",
    "url": "https://www.resolume.com/software/avenue-arena",
    "description": "Control Resolume Arena VJ software",
    "useCase": "Live visual performance, video mixing, projection mapping driven by natural language.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "resolume-wire-mcp-server",
    "name": "Resolume Wire MCP Server",
    "category": "Design and Creative",
    "url": "https://resolume.com/software/wire",
    "description": "Control Resolume Wire node-based effects",
    "useCase": "Building real-time visual effects, generative graphics patches, VJ effect chains.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sketch",
    "name": "Sketch",
    "category": "Design and Creative",
    "url": "https://www.sketch.com",
    "description": "Explore designs in Sketch",
    "useCase": "Inspecting Sketch files, extracting assets, reviewing design specs on macOS.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "slidesgpt",
    "name": "SlidesGPT",
    "category": "Design and Creative",
    "url": "https://slidesgpt.com",
    "description": "Make presentations and slides, export to PowerPoint",
    "useCase": "Generating slide decks from prompts, exporting to PowerPoint, rapid presentation drafting.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "three-js-3d-viewer",
    "name": "Three.js 3D Viewer",
    "category": "Design and Creative",
    "url": "https://threejs.org",
    "description": "Interactive 3D scenes",
    "useCase": "3D visualization, WebGL prototyping, rendering 3D models.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tldraw",
    "name": "tldraw",
    "category": "Design and Creative",
    "url": "https://www.tldraw.com",
    "description": "Sketch, draw, and diagram",
    "useCase": "Quick sketching, informal diagrams, lightweight whiteboarding.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "trimble-sketchup",
    "name": "Trimble SketchUp",
    "category": "Design and Creative",
    "url": "https://www.sketchup.com",
    "description": "3D modeling and design for AEC professionals",
    "useCase": "Iterating on architectural and product 3D models, accessing 3D Warehouse libraries, building from real-world geocoded data.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "whimsical",
    "name": "Whimsical",
    "category": "Design and Creative",
    "url": "https://whimsical.com",
    "description": "Visual collaboration for diagrams, flowcharts, mind maps, and wireframes",
    "useCase": "Flowchart creation, wireframing, mind mapping, product team brainstorming.",
    "salesUse": "Create and review sales collateral, campaign assets, pitch visuals, product mockups, and personalized creative for buyers.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "android-mcp",
    "name": "Android-MCP",
    "category": "Desktop Automation",
    "url": "https://github.com/CursorTouch/Android-MCP",
    "description": "Control Android devices",
    "useCase": "Android app testing, mobile automation workflows, device management.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "control-chrome",
    "name": "Control Chrome",
    "category": "Desktop Automation",
    "url": "https://chromedevtools.github.io/devtools-protocol/",
    "description": "Chrome tab and navigation control",
    "useCase": "Browser automation, tab management, web scraping from Chrome.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "control-your-mac",
    "name": "Control your Mac",
    "category": "Desktop Automation",
    "url": "https://support.apple.com/guide/terminal/use-applescript-apd44b0e5b2-3b9b-46de-8bfc-4741be13ef5b",
    "description": "Execute AppleScript to automate macOS",
    "useCase": "System-level Mac automation, app control, file management via AppleScript.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "dash",
    "name": "Dash",
    "category": "Desktop Automation",
    "url": "https://kapeli.com/dash",
    "description": "Search documentation in Dash",
    "useCase": "Quick API reference lookups from the Dash documentation browser on macOS.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "desktop-commander",
    "name": "Desktop Commander",
    "category": "Desktop Automation",
    "url": "https://github.com/wonderwhy-er/DesktopCommanderMCP",
    "description": "Local machine automation",
    "useCase": "File system operations, process management, system-level tasks.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "macos",
    "name": "macOS",
    "category": "Desktop Automation",
    "url": "https://support.apple.com/guide/terminal/use-applescript-apd44b0e5b2-3b9b-46de-8bfc-4741be13ef5bos",
    "description": "Lightweight macOS system interaction",
    "useCase": "Basic Mac control, window management, system queries.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "read-and-send-imessages",
    "name": "Read and Send iMessages",
    "category": "Desktop Automation",
    "url": "https://claude.com/plugins/imessage",
    "description": "Send and read Apple Messages",
    "useCase": "Messaging automation, reading conversation history, sending quick replies from Claude.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "vybit-notifications",
    "name": "Vybit Notifications",
    "category": "Desktop Automation",
    "url": "https://vybit.net",
    "description": "Custom push notification routing and alert delivery",
    "useCase": "Custom alert systems, notification routing, event-driven alerts.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "windows-mcp",
    "name": "Windows-MCP",
    "category": "Desktop Automation",
    "url": "https://github.com/CursorTouch/Windows-MCP",
    "description": "Windows OS automation and system control",
    "useCase": "Windows application automation, file management, system administration tasks.",
    "salesUse": "Use local apps, files, browser sessions, and desktop workflows as context for sales research and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "atlassian-rovo",
    "name": "Atlassian Rovo",
    "category": "Development Tools",
    "url": "https://www.atlassian.com/rovo",
    "description": "Access Jira and Confluence",
    "useCase": "Issue tracking, searching wiki documentation, project management within the Atlassian ecosystem.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "autodesk-product-help",
    "name": "Autodesk Product Help",
    "category": "Development Tools",
    "url": "https://help.autodesk.com",
    "description": "Securely access Autodesk product documentation",
    "useCase": "Looking up AutoCAD/Revit/Maya/Fusion docs, troubleshooting Autodesk software, in-context help retrieval.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clerk",
    "name": "Clerk",
    "category": "Development Tools",
    "url": "https://clerk.com",
    "description": "Authentication and billing management",
    "useCase": "User management, auth configuration, billing setup for web applications.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "context7",
    "name": "Context7",
    "category": "Development Tools",
    "url": "https://context7.com",
    "description": "Up-to-date documentation for libraries, frameworks, and SDKs",
    "useCase": "Getting current API docs instead of relying on training data. Essential for coding against any library that updates frequently.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "devrev",
    "name": "DevRev",
    "category": "Development Tools",
    "url": "https://devrev.ai",
    "description": "Company knowledge graph",
    "useCase": "Connecting product, support, and engineering data into a unified graph.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "gitlab",
    "name": "GitLab",
    "category": "Development Tools",
    "url": "https://about.gitlab.com",
    "description": "DevSecOps platform for the entire software lifecycle",
    "useCase": "Source code management, CI/CD pipelines, merge requests, issue tracking, security scanning.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "graphos-mcp-tools",
    "name": "GraphOS MCP Tools",
    "category": "Development Tools",
    "url": "https://www.apollographql.com",
    "description": "Apollo GraphQL documentation and best practices",
    "useCase": "GraphQL schema design guidance, Apollo Connectors specification lookup, agentic GraphQL development.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "growthbook",
    "name": "GrowthBook",
    "category": "Development Tools",
    "url": "https://www.growthbook.io",
    "description": "Feature flags and experiments",
    "useCase": "A/B testing, gradual rollouts, experiment analysis.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "harness-mcp-server",
    "name": "Harness MCP Server",
    "category": "Development Tools",
    "url": "https://www.harness.io",
    "description": "AI-native CI/CD, deployment, and feature management platform",
    "useCase": "Pipeline orchestration, AI-verified rollbacks, GitOps for multi-cloud deployments, feature-flag-driven release control.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "harness-io",
    "name": "Harness.io",
    "category": "Development Tools",
    "url": "https://app.harness.io",
    "description": "Build, ship, and secure apps on the Harness Platform",
    "useCase": "End-to-end software delivery spanning CI, CD, feature flags, IaC, cloud cost, chaos engineering, and security testing in a single workspace.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "kapture-browser-automation",
    "name": "Kapture Browser Automation",
    "category": "Development Tools",
    "url": "https://kapture.dev",
    "description": "Browser control via DevTools",
    "useCase": "Browser automation using Chrome DevTools Protocol.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "karp-inspector-lite",
    "name": "KARP Inspector Lite",
    "category": "Development Tools",
    "url": "https://github.com/souldriver007/karp-inspector-lite",
    "description": "Semantic codebase search",
    "useCase": "Understanding unfamiliar codebases, finding relevant code by meaning rather than keywords.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lovable",
    "name": "Lovable",
    "category": "Development Tools",
    "url": "https://lovable.dev",
    "description": "Build, iterate, inspect, and deploy web apps",
    "useCase": "AI-assisted app building, prototyping full-stack web apps from natural language, one-click deployment.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mailtrap",
    "name": "Mailtrap",
    "category": "Development Tools",
    "url": "https://mailtrap.io",
    "description": "Email testing and templates",
    "useCase": "Testing email delivery, previewing templates, email sandbox for development.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "manufact",
    "name": "Manufact",
    "category": "Development Tools",
    "url": "https://manufact.com",
    "description": "Deploy and monitor MCP servers",
    "useCase": "Hosting MCP servers, monitoring server health, managing connector infrastructure.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "microsoft-learn",
    "name": "Microsoft Learn",
    "category": "Development Tools",
    "url": "https://learn.microsoft.com",
    "description": "Microsoft documentation",
    "useCase": "Azure, .NET, Office, and Windows development documentation.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mintlify",
    "name": "Mintlify",
    "category": "Development Tools",
    "url": "https://mintlify.com",
    "description": "Search, read, and edit your documentation",
    "useCase": "Editing developer docs in-place, surfacing the right page for a coding task, keeping API references in sync with code.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pg-aiguide",
    "name": "pg-aiguide",
    "category": "Development Tools",
    "url": "https://www.postgresql.org/docs/",
    "description": "PostgreSQL docs and skills",
    "useCase": "PostgreSQL query help, configuration guidance, performance tuning.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "port-io",
    "name": "Port IO",
    "category": "Development Tools",
    "url": "https://www.getport.io",
    "description": "Developer portal context lake",
    "useCase": "Internal developer platform management, service catalog, developer experience.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "postman",
    "name": "Postman",
    "category": "Development Tools",
    "url": "https://www.postman.com",
    "description": "API context and collections",
    "useCase": "API testing, documentation, sharing request collections across teams.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "qase-test-management",
    "name": "Qase Test Management",
    "category": "Development Tools",
    "url": "https://qase.io",
    "description": "Manage test cases, runs, plans, and suites",
    "useCase": "QA test management, test plan automation, run tracking and reporting for engineering teams.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "react-aria",
    "name": "React Aria",
    "category": "Development Tools",
    "url": "https://react-spectrum.adobe.com/react-aria/",
    "description": "Accessible React UI primitives from Adobe",
    "useCase": "Building keyboard- and screen-reader-accessible components, custom design systems on top of WAI-ARIA-compliant hooks.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "react-spectrum-s2",
    "name": "React Spectrum (S2)",
    "category": "Development Tools",
    "url": "https://react-spectrum.adobe.com",
    "description": "Adobe's React Spectrum component library",
    "useCase": "Building apps on Adobe's design system, themed UI development, accessible component composition.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "replit",
    "name": "Replit",
    "category": "Development Tools",
    "url": "https://replit.com",
    "description": "Turn ideas into apps and websites instantly",
    "useCase": "Cloud IDE, collaborative coding, AI-assisted development, instant app deployment.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "retool",
    "name": "Retool",
    "category": "Development Tools",
    "url": "https://retool.com",
    "description": "Build production apps and manage Retool with AI agents",
    "useCase": "Internal tool creation, custom admin dashboards, database UIs, AI-assisted app generation from natural-language prompts.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "shadcn-ui",
    "name": "Shadcn UI",
    "category": "Development Tools",
    "url": "https://ui.shadcn.com",
    "description": "shadcn/ui component source and demos",
    "useCase": "Browsing component implementations, copying component code, exploring the shadcn/ui library.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "smartbear-mcp",
    "name": "SmartBear MCP",
    "category": "Development Tools",
    "url": "https://smartbear.com",
    "description": "AI access to BugSnag, PactFlow, QMetry, Reflect, Swagger, and Zephyr",
    "useCase": "Unified access across SmartBear's quality and observability suite - bug tracking, contract testing, test management, API documentation in one connector.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "socket",
    "name": "Socket",
    "category": "Development Tools",
    "url": "https://socket.dev",
    "description": "Dependency security scanning",
    "useCase": "Checking npm/PyPI packages for supply chain risks, vulnerability detection.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sourcegraph",
    "name": "Sourcegraph",
    "category": "Development Tools",
    "url": "https://sourcegraph.com",
    "description": "Full enterprise-scale codebase context",
    "useCase": "Cross-repo code search, symbol lookup, and code intelligence against very large monorepos and multi-repo codebases - answers questions that don't fit in Claude's context window.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "stytch",
    "name": "Stytch",
    "category": "Development Tools",
    "url": "https://stytch.com",
    "description": "Authentication management",
    "useCase": "Passwordless auth, OAuth, session management for web apps.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "swagger",
    "name": "Swagger",
    "category": "Development Tools",
    "url": "https://swagger.io",
    "description": "API design, documentation, and testing tools built on OpenAPI",
    "useCase": "API spec authoring, interactive documentation, client SDK generation, API lifecycle management.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tomba-mcp-server",
    "name": "Tomba MCP Server",
    "category": "Development Tools",
    "url": "https://tomba.io",
    "description": "Professional email address discovery and verification",
    "useCase": "Finding work emails for outreach, domain-based contact search, email deliverability verification.",
    "salesUse": "Bring roadmap, code, issues, docs, and engineering context into technical discovery, implementation planning, and buyer questions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "avanquest-pdf-api",
    "name": "Avanquest PDF API",
    "category": "Documents and Files",
    "url": "https://developers.avanquest.com/products/pdf-api",
    "description": "Scalable PDF processing API",
    "useCase": "PDF conversion, merging, compression, splitting, and document-processing automation.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "box",
    "name": "Box",
    "category": "Documents and Files",
    "url": "https://www.box.com",
    "description": "Enterprise cloud content management and file sharing",
    "useCase": "Document collaboration, secure file sharing, content governance, workflow automation.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "datasite",
    "name": "Datasite",
    "category": "Documents and Files",
    "url": "https://datasite.com",
    "description": "Virtual data rooms for M&A and dealmaking",
    "useCase": "Diligence document management, deal pipeline tracking, AI-powered redaction of PII across deal artifacts, post-deal archiving.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "docling-mcp",
    "name": "Docling MCP",
    "category": "Documents and Files",
    "url": "https://github.com/DS4SD/docling",
    "description": "Document processing and extraction",
    "useCase": "Parsing PDFs, extracting structured data from documents.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "docuseal",
    "name": "DocuSeal",
    "category": "Documents and Files",
    "url": "https://www.docuseal.co",
    "description": "Sign and manage documents",
    "useCase": "Digital signature workflows, document template management.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "docusign",
    "name": "Docusign",
    "category": "Documents and Files",
    "url": "https://www.docusign.com",
    "description": "Contract management and e-signatures",
    "useCase": "Sending documents for signature, managing contract lifecycle, tracking envelope status.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "egnyte",
    "name": "Egnyte",
    "category": "Documents and Files",
    "url": "https://www.egnyte.com",
    "description": "Access Egnyte content",
    "useCase": "Enterprise file sharing, content governance, hybrid cloud storage management.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "filesystem",
    "name": "Filesystem",
    "category": "Documents and Files",
    "url": "https://github.com/modelcontextprotocol/servers",
    "description": "Local filesystem read and write",
    "useCase": "File management, reading and writing files on your machine. Note: Claude Code has this built in.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "google-drive",
    "name": "Google Drive",
    "category": "Documents and Files",
    "url": "https://drive.google.com",
    "description": "Find and analyze files in Drive",
    "useCase": "Searching Google Drive, summarizing documents, cross-referencing files.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "imanage-work",
    "name": "iManage Work",
    "category": "Documents and Files",
    "url": "https://imanage.com",
    "description": "Governed knowledge management for law firms and professional services",
    "useCase": "Matter-centric document and email management, version control, ethical-wall enforcement, AI-ready knowledge retrieval.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lumin",
    "name": "Lumin",
    "category": "Documents and Files",
    "url": "https://www.luminpdf.com",
    "description": "Documents, signatures, and Markdown-to-PDF conversion",
    "useCase": "PDF annotation, e-signatures, converting Markdown to formatted PDFs.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "netdocuments",
    "name": "NetDocuments",
    "category": "Documents and Files",
    "url": "https://www.netdocuments.com",
    "description": "Securely access your documents in NetDocuments",
    "useCase": "Cloud DMS for law firms and regulated industries - matter-scoped document search, version control, and governance.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "nutrient-dws",
    "name": "Nutrient DWS",
    "category": "Documents and Files",
    "url": "https://www.nutrient.io/api/processor-api/",
    "description": "Hosted document processing - generation, conversion, OCR, redaction, signatures",
    "useCase": "HTML/Office-to-PDF conversion, AI redaction at scale, PDF form filling, watermarking, archive-grade PDF/A workflows.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "nutrient-pdf-editor",
    "name": "Nutrient PDF Editor",
    "category": "Documents and Files",
    "url": "https://www.nutrient.io/products/pdf-editor",
    "description": "View, annotate, fill forms, and redact PDFs directly from Claude",
    "useCase": "Interactive PDF editing, form completion, redaction, and annotation without leaving the conversation.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pandadoc",
    "name": "PandaDoc",
    "category": "Documents and Files",
    "url": "https://www.pandadoc.com",
    "description": "Create, send, sign, and track documents",
    "useCase": "Proposal and quote generation, e-signature workflows, document analytics across the sales lifecycle.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pdf-tools-fill-sign-merge-split-extract",
    "name": "PDF Tools - Fill, Sign, Merge, Split, Extract",
    "category": "Documents and Files",
    "url": "https://github.com/Open-Document-Alliance/PDF-Tools",
    "description": "Local PDF workflow extension for Claude Desktop",
    "useCase": "Fill and sign PDF forms, merge and split files, fetch PDFs from URLs, extract structured data locally without uploading.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pdf-viewer",
    "name": "pdf-viewer",
    "category": "Documents and Files",
    "url": "https://github.com/anthropics/anthropic-quickstarts",
    "description": "Read and interact with PDFs",
    "useCase": "Extracting text from PDFs, answering questions about PDF content.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": true
  },
  {
    "slug": "pdf-viewer-2",
    "name": "PDF Viewer",
    "category": "Documents and Files",
    "url": "https://github.com/anthropics/anthropic-quickstarts#pdf-viewer",
    "description": "Render PDFs from URLs",
    "useCase": "Quick preview of PDFs from arxiv.org and other URL-based sources.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": true
  },
  {
    "slug": "powerpoint-by-anthropic",
    "name": "PowerPoint (By Anthropic)",
    "category": "Documents and Files",
    "url": "https://github.com/anthropics/anthropic-quickstarts#powerpoint",
    "description": "Control PowerPoint with AppleScript",
    "useCase": "Creating and modifying presentations programmatically on macOS.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": true
  },
  {
    "slug": "send",
    "name": "Send",
    "category": "Documents and Files",
    "url": "https://www.send.co",
    "description": "Create shareable documents, one-pagers, and decks",
    "useCase": "Turning conversations into tracked, shareable web documents with view analytics - no re-sharing required when content updates.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "signnow",
    "name": "SignNow",
    "category": "Documents and Files",
    "url": "https://www.signnow.com",
    "description": "Automate e-signatures",
    "useCase": "Bulk signature requests, document workflow automation.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "signwell",
    "name": "SignWell",
    "category": "Documents and Files",
    "url": "https://www.signwell.com",
    "description": "E-signature workflows",
    "useCase": "Simple document signing, tracking signature completion.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "word-by-anthropic",
    "name": "Word (By Anthropic)",
    "category": "Documents and Files",
    "url": "https://github.com/anthropics/anthropic-quickstarts#word",
    "description": "Control Microsoft Word with AppleScript",
    "useCase": "Creating and editing Word documents programmatically on macOS. Useful for formatted reports and documents.",
    "salesUse": "Search decks, proposals, contracts, PDFs, one-pagers, workspaces, and shared folders for the exact proof a deal needs.",
    "maintainedByAnthropic": true
  },
  {
    "slug": "coursera",
    "name": "Coursera",
    "category": "Education",
    "url": "https://www.coursera.org",
    "description": "Online courses and skill building",
    "useCase": "Course discovery, structured skill-building paths, turning prompts into active learning.",
    "salesUse": "Create enablement content, training materials, onboarding guides, and learning paths for customers or sales teams.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "learning-commons-knowledge-graph",
    "name": "Learning Commons Knowledge Graph",
    "category": "Education",
    "url": "https://learningcommons.org",
    "description": "K-12 standards and skills",
    "useCase": "Curriculum alignment, standards-based assessment, educational content mapping.",
    "salesUse": "Create enablement content, training materials, onboarding guides, and learning paths for customers or sales teams.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "udemy-business",
    "name": "Udemy Business",
    "category": "Education",
    "url": "https://business.udemy.com",
    "description": "Skill-building resources",
    "useCase": "Employee training, course discovery, learning path management.",
    "salesUse": "Create enablement content, training materials, onboarding guides, and learning paths for customers or sales teams.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ableton-knowledge",
    "name": "Ableton Knowledge",
    "category": "Entertainment",
    "url": "https://www.ableton.com",
    "description": "Ask Claude about Ableton products",
    "useCase": "Music production help, Ableton Live and Push reference lookups, workflow guidance for producers.",
    "salesUse": "Research events, media, creators, and partnership opportunities that may create relationship or campaign context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "audible",
    "name": "Audible",
    "category": "Entertainment",
    "url": "https://www.audible.com",
    "description": "Audiobook recommendations and library access",
    "useCase": "Discovering new audiobooks, managing listening queue, exploring genres and series.",
    "salesUse": "Research events, media, creators, and partnership opportunities that may create relationship or campaign context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "melon",
    "name": "Melon",
    "category": "Entertainment",
    "url": "https://www.melon.com",
    "description": "Music charts and data",
    "useCase": "Music industry analytics, charting data, trend tracking.",
    "salesUse": "Research events, media, creators, and partnership opportunities that may create relationship or campaign context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "play-sheet-music",
    "name": "Play Sheet Music",
    "category": "Entertainment",
    "url": "https://claude.com/docs/connectors/directory#play-sheet-music",
    "description": "Generate and play sheet music",
    "useCase": "Music composition, MIDI playback, music theory exploration.",
    "salesUse": "Research events, media, creators, and partnership opportunities that may create relationship or campaign context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "splice",
    "name": "Splice",
    "category": "Entertainment",
    "url": "https://splice.com",
    "description": "Royalty-free sample library, virtual instruments, and music production tools",
    "useCase": "Searching the catalog, building sound stacks, integrating samples into music production workflows.",
    "salesUse": "Research events, media, creators, and partnership opportunities that may create relationship or campaign context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "spotify",
    "name": "Spotify",
    "category": "Entertainment",
    "url": "https://www.spotify.com",
    "description": "Control Spotify playback",
    "useCase": "Music control, playlist management, listening history.",
    "salesUse": "Research events, media, creators, and partnership opportunities that may create relationship or campaign context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "aiera",
    "name": "Aiera",
    "category": "Finance and Trading",
    "url": "https://www.aiera.com",
    "description": "Financial events, filings, and publications",
    "useCase": "Earnings call analysis, SEC filing search, financial event monitoring.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "airwallex-developer",
    "name": "Airwallex Developer",
    "category": "Finance and Trading",
    "url": "https://www.airwallex.com",
    "description": "Global payment platform",
    "useCase": "Cross-border payments, multi-currency accounts, payment processing.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "aiwyn-tax-formerly-column-tax",
    "name": "Aiwyn Tax (formerly Column Tax)",
    "category": "Finance and Trading",
    "url": "https://aiwyn.ai",
    "description": "Tax estimation and analysis",
    "useCase": "Tax planning, estimation workflows, accounting firm automation.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "bigdata-com",
    "name": "Bigdata.com",
    "category": "Finance and Trading",
    "url": "https://bigdata.com",
    "description": "Real-time financial data",
    "useCase": "Market data feeds, stock screening, financial research.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "brex",
    "name": "Brex",
    "category": "Finance and Trading",
    "url": "https://www.brex.com",
    "description": "Corporate card management and spend automation",
    "useCase": "Expense tracking, corporate card controls, receipt management, budget monitoring.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "campfire",
    "name": "Campfire",
    "category": "Finance and Trading",
    "url": "https://campfire.ai",
    "description": "AI-native ERP and accounting platform",
    "useCase": "General ledger automation, revenue recognition, close management for high-growth finance teams.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "canary-data",
    "name": "Canary Data",
    "category": "Finance and Trading",
    "url": "https://canarydata.ai",
    "description": "AI-powered investment research data and analysis",
    "useCase": "Investment idea generation, risk scoring, disclosure analysis, fundamental research.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "carta",
    "name": "Carta",
    "category": "Finance and Trading",
    "url": "https://carta.com",
    "description": "Connected ERP for private capital",
    "useCase": "Cap-table management, 409A valuations, fund administration, and LP reporting for private companies and funds.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "chronograph",
    "name": "Chronograph",
    "category": "Finance and Trading",
    "url": "https://www.chronograph.pe",
    "description": "Private market data",
    "useCase": "Private equity analytics, fund performance tracking.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clarity-ai",
    "name": "Clarity AI",
    "category": "Finance and Trading",
    "url": "https://clarity.ai",
    "description": "Sustainability data and SFDR fund classification",
    "useCase": "ESG reporting, SFDR 2.0 fund categorization, sustainable investment disclosures.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "coindesk",
    "name": "CoinDesk",
    "category": "Finance and Trading",
    "url": "https://data.coindesk.com",
    "description": "Institutional-grade crypto market and on-chain data",
    "useCase": "Real-time and historical prices across 300+ exchanges, derivatives data, on-chain metrics for Bitcoin/Ethereum, indices and reference data.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "crypto-com",
    "name": "Crypto.com",
    "category": "Finance and Trading",
    "url": "https://crypto.com",
    "description": "Cryptocurrency trading",
    "useCase": "Crypto portfolio management, trading, market data.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "daloopa",
    "name": "Daloopa",
    "category": "Finance and Trading",
    "url": "https://www.daloopa.com",
    "description": "Financial KPIs from public filings",
    "useCase": "Fundamental analysis, extracting KPIs from 10-Ks and 10-Qs.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "d-b-risk-analytics",
    "name": "D&B Risk Analytics",
    "category": "Finance and Trading",
    "url": "https://www.dnb.com/products/dnb-supplier-intelligence.html",
    "description": "Supplier intelligence and third-party risk monitoring from the Dun & Bradstreet Data Cloud",
    "useCase": "Supplier screening, ongoing risk monitoring, compliance reporting, supply-chain due diligence powered by the commercial graph.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "digits",
    "name": "Digits",
    "category": "Finance and Trading",
    "url": "https://digits.com",
    "description": "Real-time bookkeeping and financial intelligence for small businesses",
    "useCase": "Automated transaction categorization, cash-flow forecasting, expense analysis, AI-assisted accounting.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "embat",
    "name": "Embat",
    "category": "Finance and Trading",
    "url": "https://embat.io",
    "description": "Treasury management for cash, debt, payments, and accounting",
    "useCase": "Cash-flow forecasting, debt and payments management, accounting reconciliation for finance teams.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "era-context",
    "name": "Era Context",
    "category": "Finance and Trading",
    "url": "https://era.app/context",
    "description": "Personal finance MCP server connecting bank, card, and investment accounts",
    "useCase": "Asking Claude about real balances, spending patterns, recurring charges; automating money movement; cross-agent memory across MCP-compatible AI clients.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "factset-ai-ready-data",
    "name": "FactSet AI-Ready Data",
    "category": "Finance and Trading",
    "url": "https://www.factset.com",
    "description": "Institutional financial data",
    "useCase": "Enterprise-grade market data, quantitative analysis, portfolio analytics.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fiscal-ai",
    "name": "Fiscal.ai",
    "category": "Finance and Trading",
    "url": "https://fiscal.ai",
    "description": "Clean public equity fundamental data",
    "useCase": "Stock fundamentals, financial statement analysis, equity research.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fitch-solutions",
    "name": "Fitch Solutions",
    "category": "Finance and Trading",
    "url": "https://www.fitchsolutions.com",
    "description": "Credit intelligence and analysis",
    "useCase": "Credit-risk assessment, country and industry risk research, fixed-income analysis.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fmp",
    "name": "FMP",
    "category": "Finance and Trading",
    "url": "https://financialmodelingprep.com",
    "description": "Financial Modeling Prep real-time and historical financial datasets",
    "useCase": "30+ years of fundamentals, real-time quotes via REST and WebSocket, earnings transcripts, insider and congressional ownership data.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "gocardless",
    "name": "GoCardless",
    "category": "Finance and Trading",
    "url": "https://gocardless.com",
    "description": "Bank-to-bank payment collection and recurring direct debit API",
    "useCase": "Recurring billing, subscription payments, open banking payment initiation.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "grasshopper-bank",
    "name": "Grasshopper Bank",
    "category": "Finance and Trading",
    "url": "https://www.grasshopper.bank",
    "description": "Digital business banking for startups and small businesses",
    "useCase": "Business checking and savings, ACH and wire transfers, SBA lending, treasury management.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "gusto",
    "name": "Gusto",
    "category": "Finance and Trading",
    "url": "https://gusto.com",
    "description": "Payroll, benefits, and HR for small businesses",
    "useCase": "Running payroll, managing benefits, onboarding employees, tax filing automation.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ibisworld",
    "name": "IBISWorld",
    "category": "Finance and Trading",
    "url": "https://www.ibisworld.com",
    "description": "Industry intelligence and structured market data on 50,000+ industries",
    "useCase": "Industry benchmarking, market sizing, five-year forecasts, competitive landscape research grounded in human-verified data.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ice-data-services",
    "name": "ICE Data Services",
    "category": "Finance and Trading",
    "url": "https://www.ice.com/fixed-income-data-services",
    "description": "U.S. fixed income trade and reference data",
    "useCase": "Bond pricing, fixed income trade analysis, reference data for institutional fixed income desks.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "interactive-brokers-ibkr",
    "name": "Interactive Brokers (IBKR)",
    "category": "Finance and Trading",
    "url": "https://www.interactivebrokers.com",
    "description": "Global multi-asset brokerage for stocks, options, futures, and forex",
    "useCase": "Place and manage trades across 170+ markets, monitor portfolio and P&L, analyze positions and market data, check account balances.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "intuit-credit-karma",
    "name": "Intuit Credit Karma",
    "category": "Finance and Trading",
    "url": "https://www.creditkarma.com",
    "description": "Credit score insights",
    "useCase": "Personal credit monitoring, financial health assessment.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "intuit-quickbooks",
    "name": "Intuit QuickBooks",
    "category": "Finance and Trading",
    "url": "https://quickbooks.intuit.com",
    "description": "Small business accounting, invoicing, and financial reporting",
    "useCase": "Bookkeeping, expense categorization, invoice management, tax preparation.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "intuit-turbotax",
    "name": "Intuit TurboTax",
    "category": "Finance and Trading",
    "url": "https://turbotax.intuit.com",
    "description": "Consumer tax preparation and refund estimation",
    "useCase": "Tax filing assistance, deduction identification, refund estimation.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "isolved-people-cloud",
    "name": "isolved People Cloud",
    "category": "Finance and Trading",
    "url": "https://www.isolvedhcm.com",
    "description": "HR, payroll, and time-off management",
    "useCase": "Requesting and tracking time off, payroll data, HR self-service workflows.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "jaz-accounting",
    "name": "Jaz Accounting",
    "category": "Finance and Trading",
    "url": "https://jaz.ai",
    "description": "Full accounting platform",
    "useCase": "Bookkeeping, financial reporting, invoice management.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lseg",
    "name": "LSEG",
    "category": "Finance and Trading",
    "url": "https://www.lseg.com",
    "description": "Data across asset classes",
    "useCase": "Institutional market data, fixed income, derivatives, ESG data from London Stock Exchange Group.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lunarcrush",
    "name": "LunarCrush",
    "category": "Finance and Trading",
    "url": "https://lunarcrush.com",
    "description": "Social media data for markets",
    "useCase": "Social sentiment analysis for crypto and stocks, trending asset detection.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "massive-market-data",
    "name": "Massive Market Data",
    "category": "Finance and Trading",
    "url": "https://massive.com",
    "description": "Stocks, options, and indices via Massive.com",
    "useCase": "Real-time and historical market data, options chains, backtesting data feeds.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mercury",
    "name": "Mercury",
    "category": "Finance and Trading",
    "url": "https://mercury.com",
    "description": "Banking and finances on Mercury",
    "useCase": "Startup banking, transaction management, financial operations for Mercury customers.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "moody-s",
    "name": "Moody's",
    "category": "Finance and Trading",
    "url": "https://www.moodys.com",
    "description": "Credit risk analytics and economic forecasting",
    "useCase": "Fixed income analysis, credit risk assessment, economic scenario modeling.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "morningstar",
    "name": "Morningstar",
    "category": "Finance and Trading",
    "url": "https://www.morningstar.com",
    "description": "Investment insights",
    "useCase": "Fund analysis, stock ratings, portfolio research for individual and institutional investors.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "morningstar-credit-analytics",
    "name": "Morningstar Credit Analytics",
    "category": "Finance and Trading",
    "url": "https://credit.morningstar.com",
    "description": "Credit ratings, data, and analytics for structured finance",
    "useCase": "Credit risk assessment, CMBS and CRE analysis, structured finance research, corporate credit insights.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "msci",
    "name": "MSCI",
    "category": "Finance and Trading",
    "url": "https://www.msci.com",
    "description": "Data-to-insight platform",
    "useCase": "ESG ratings, factor models, risk analytics for institutional investors.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mt-newswires",
    "name": "MT Newswires",
    "category": "Finance and Trading",
    "url": "https://www.mtnewswires.com",
    "description": "Real-time global financial news",
    "useCase": "Breaking financial news, market-moving event detection, news-based trading signals.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "netsuite",
    "name": "NetSuite",
    "category": "Finance and Trading",
    "url": "https://www.netsuite.com",
    "description": "Access NetSuite data",
    "useCase": "ERP data, financial reporting, inventory management within Oracle NetSuite.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "paypal",
    "name": "PayPal",
    "category": "Finance and Trading",
    "url": "https://www.paypal.com",
    "description": "Payment processing and transaction history",
    "useCase": "Transaction management, payment tracking, dispute monitoring, financial reporting.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "paytm-for-business",
    "name": "Paytm for Business",
    "category": "Finance and Trading",
    "url": "https://business.paytm.com",
    "description": "Paytm payments for businesses",
    "useCase": "Accepting and managing payments, transaction reporting, business payment workflows.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pitchbook-premium",
    "name": "PitchBook Premium",
    "category": "Finance and Trading",
    "url": "https://pitchbook.com",
    "description": "Private market data",
    "useCase": "Venture capital research, startup valuations, M&A data, fundraising intelligence.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "plaid-developer-tools",
    "name": "Plaid Developer Tools",
    "category": "Finance and Trading",
    "url": "https://plaid.com",
    "description": "Financial data integration",
    "useCase": "Bank account linking, transaction data, identity verification for fintech apps.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "privacy-com",
    "name": "Privacy.com",
    "category": "Finance and Trading",
    "url": "https://privacy.com",
    "description": "Manage virtual cards and track spending patterns",
    "useCase": "Generating burner virtual cards per merchant, capping merchant spend, monitoring subscription leakage and unauthorized charges.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "qonto",
    "name": "Qonto",
    "category": "Finance and Trading",
    "url": "https://qonto.com",
    "description": "Business banking and finances",
    "useCase": "Managing business accounts, payments, invoices, and expense tracking for European SMBs.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "quartr",
    "name": "Quartr",
    "category": "Finance and Trading",
    "url": "https://quartr.com",
    "description": "Earnings call transcripts and investor presentation research",
    "useCase": "Fundamental analysis, listening to management commentary, tracking company guidance.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ramp",
    "name": "Ramp",
    "category": "Finance and Trading",
    "url": "https://ramp.com",
    "description": "Financial data from Ramp",
    "useCase": "Corporate spend management, expense tracking, vendor management.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "razorpay",
    "name": "Razorpay",
    "category": "Finance and Trading",
    "url": "https://razorpay.com",
    "description": "Payment processing and subscription management for Indian markets",
    "useCase": "Online payment collection, recurring billing, payment analytics.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "revolut-x",
    "name": "Revolut X",
    "category": "Finance and Trading",
    "url": "https://www.revolut.com/revolut-x/",
    "description": "Advanced crypto exchange with low fees",
    "useCase": "Crypto trading, market and limit orders, backtesting, portfolio management for active traders.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "rillet",
    "name": "Rillet",
    "category": "Finance and Trading",
    "url": "https://www.rillet.com",
    "description": "Live general-ledger and financials querying in plain English",
    "useCase": "Natural-language GL queries, real-time financial reporting, finance team self-service analytics.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "s-p-global",
    "name": "S&P Global",
    "category": "Finance and Trading",
    "url": "https://www.spglobal.com",
    "description": "Query financial datasets",
    "useCase": "Market intelligence, credit ratings, commodity data, institutional research.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "square",
    "name": "Square",
    "category": "Finance and Trading",
    "url": "https://squareup.com",
    "description": "Transaction and payment data",
    "useCase": "POS data, payment analytics, merchant services management.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "stripe",
    "name": "Stripe",
    "category": "Finance and Trading",
    "url": "https://stripe.com",
    "description": "Payment processing infrastructure",
    "useCase": "Payment management, subscription billing, revenue analytics, checkout configuration.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tropic",
    "name": "Tropic",
    "category": "Finance and Trading",
    "url": "https://www.tropicapp.io",
    "description": "SaaS procurement and contract negotiation intelligence",
    "useCase": "Software spend benchmarking, renewal negotiation, vendor contract management.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "vendr-software-pricing-tools",
    "name": "Vendr Software Pricing Tools",
    "category": "Finance and Trading",
    "url": "https://www.vendr.com",
    "description": "Software pricing insights",
    "useCase": "SaaS procurement, license negotiation, software spend optimization.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "verisk-underwriting-intelligence",
    "name": "Verisk Underwriting Intelligence",
    "category": "Finance and Trading",
    "url": "https://www.verisk.com/resources/verisk-underwriting-intelligence/",
    "description": "ISO loss costs, indications, and experience-trend data for P&C insurers",
    "useCase": "Plain-language queries against actuarial filings, indication-driver analysis, loss-cost trend research for underwriting and pricing teams.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "verisk-xactrestore",
    "name": "Verisk XactRestore",
    "category": "Finance and Trading",
    "url": "https://www.verisk.com/products/xactrestore/",
    "description": "Natural-language restoration job estimating",
    "useCase": "Building water-mitigation and remediation estimates with restoration-specific pricing, project tracking, Xactimate integration for restoration contractors.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "xero",
    "name": "Xero",
    "category": "Finance and Trading",
    "url": "https://www.xero.com",
    "description": "Cloud accounting for small business",
    "useCase": "Bank reconciliation, invoicing, expense tracking, financial reporting from your Xero ledger.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "yardi-matrix",
    "name": "Yardi Matrix",
    "category": "Finance and Trading",
    "url": "https://www.yardimatrix.com",
    "description": "Commercial real estate market intelligence",
    "useCase": "Multifamily and commercial real estate research, market data, underwriting and investment analysis.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zoho-books",
    "name": "Zoho Books",
    "category": "Finance and Trading",
    "url": "https://www.zoho.com/books",
    "description": "Online accounting and finance operations",
    "useCase": "Invoicing, expense management, bank reconciliation, financial reporting within the Zoho ecosystem.",
    "salesUse": "Add payments, revenue, market, investor, procurement, and financial data to account intelligence and reporting.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "benevity",
    "name": "Benevity",
    "category": "Government and Nonprofit",
    "url": "https://www.benevity.com",
    "description": "Nonprofit discovery and corporate giving platform",
    "useCase": "Corporate social responsibility programs, donation matching, nonprofit vetting.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "blackbaud",
    "name": "Blackbaud",
    "category": "Government and Nonprofit",
    "url": "https://www.blackbaud.com",
    "description": "Software for nonprofits, foundations, and education",
    "useCase": "Fundraising, donor management, grantmaking, nonprofit financial management.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "candid",
    "name": "Candid",
    "category": "Government and Nonprofit",
    "url": "https://candid.org",
    "description": "Research nonprofits and funders",
    "useCase": "Grant research, foundation discovery, nonprofit due diligence.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "govtribe",
    "name": "GovTribe",
    "category": "Government and Nonprofit",
    "url": "https://govtribe.com",
    "description": "Federal procurement, awards, and spending intelligence",
    "useCase": "Government contract discovery, competitive intelligence, agency spending analysis, capture management.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "granted",
    "name": "Granted",
    "category": "Government and Nonprofit",
    "url": "https://granted.dev",
    "description": "Discover grant opportunities",
    "useCase": "Finding federal, state, and foundation grants. Useful for researchers, nonprofits, and anyone writing grant applications.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "instrumentl",
    "name": "Instrumentl",
    "category": "Government and Nonprofit",
    "url": "https://www.instrumentl.com",
    "description": "Grant discovery and management",
    "useCase": "Finding matching grants, tracking applications and deadlines, grant prospecting for nonprofits and researchers.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "kindora-funder-discovery",
    "name": "Kindora Funder Discovery",
    "category": "Government and Nonprofit",
    "url": "https://www.kindora.co",
    "description": "AI funder discovery for nonprofits",
    "useCase": "Matching mission-aligned funders, grant prospecting, personalized funder outreach for fundraising teams.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mospi",
    "name": "MoSPI",
    "category": "Government and Nonprofit",
    "url": "https://www.mospi.gov.in",
    "description": "India official statistics",
    "useCase": "Indian economic data, demographic statistics, government datasets.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tango",
    "name": "Tango",
    "category": "Government and Nonprofit",
    "url": "https://www.tango.us",
    "description": "US Government contracting data",
    "useCase": "Federal procurement research, contract analysis, government sales intelligence.",
    "salesUse": "Research public-sector, nonprofit, grant, policy, procurement, and civic context for specialized sales motions.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "10x-genomics-cloud",
    "name": "10x Genomics Cloud",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.10xgenomics.com",
    "description": "Access the 10x Genomics platform",
    "useCase": "Single-cell genomics, spatial transcriptomics, chromatin accessibility analysis.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "adisinsight",
    "name": "AdisInsight",
    "category": "Healthcare and Life Sciences",
    "url": "https://adisinsight.springer.com",
    "description": "Drug, clinical trial, and pharma pipeline intelligence",
    "useCase": "Drug development tracking, competitive pipeline analysis, licensing opportunity identification.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "alma",
    "name": "Alma",
    "category": "Healthcare and Life Sciences",
    "url": "https://alma.food",
    "description": "AI nutrition coach that tracks meals and micronutrients",
    "useCase": "Reviewing logged meals and macros, identifying micronutrient gaps, tracking diet-quality score trends, GLP-1 and athlete nutrition coaching.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "benchling",
    "name": "Benchling",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.benchling.com",
    "description": "R&D data and notebooks",
    "useCase": "Lab notebook management, experiment tracking, biological sequence design.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "biorender",
    "name": "BioRender",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.biorender.com",
    "description": "Scientific templates and icons",
    "useCase": "Creating publication-quality scientific figures, graphical abstracts, pathway diagrams.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "biorxiv",
    "name": "bioRxiv",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.biorxiv.org",
    "description": "Access bioRxiv and medRxiv preprint data",
    "useCase": "Preprint search for biology and medicine, catching research 6-12 months before peer review.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "boltz",
    "name": "Boltz",
    "category": "Healthcare and Life Sciences",
    "url": "https://boltz.bio",
    "description": "Predict molecular structures and binding interactions",
    "useCase": "Protein structure prediction, binding-affinity screening, binder design for drug discovery.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "chembl",
    "name": "ChEMBL",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.ebi.ac.uk/chembl",
    "description": "Access ChEMBL drug compound data",
    "useCase": "Drug discovery research, compound activity data, target-drug relationships.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clinical-trials",
    "name": "Clinical Trials",
    "category": "Healthcare and Life Sciences",
    "url": "https://clinicaltrials.gov",
    "description": "Access ClinicalTrials.gov data",
    "useCase": "Finding active trials, checking eligibility criteria, tracking trial results, identifying recruiting studies.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cms-coverage",
    "name": "CMS Coverage",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.cms.gov/medicare-coverage-database",
    "description": "Access the CMS Coverage Database",
    "useCase": "Checking Medicare coverage determinations, prior authorization requirements, coverage policy lookups.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "consensus",
    "name": "Consensus",
    "category": "Healthcare and Life Sciences",
    "url": "https://consensus.app",
    "description": "Explore scientific research with AI synthesis",
    "useCase": "Evidence-based research across 200M+ papers, systematic literature review, finding consensus across studies.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cortellis-regulatory-intelligence",
    "name": "Cortellis Regulatory Intelligence",
    "category": "Healthcare and Life Sciences",
    "url": "https://clarivate.com/life-sciences-healthcare/research-development/regulatory-compliance-intelligence/regulatory-intelligence-solutions/",
    "description": "Global pharma regulatory intelligence platform",
    "useCase": "Regulatory compliance, submission strategy, global requirement monitoring, life sciences R&D.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "enrichr-mcp-server",
    "name": "Enrichr MCP Server",
    "category": "Healthcare and Life Sciences",
    "url": "https://maayanlab.cloud/Enrichr",
    "description": "Gene set enrichment analysis",
    "useCase": "Genomics research, pathway analysis, gene ontology enrichment.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "function-health",
    "name": "Function Health",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.functionhealth.com",
    "description": "Lab test insights and health answers (beta)",
    "useCase": "Biomarker data analysis, lab result trends, personalized health insights from blood work.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "healthex",
    "name": "HealthEx",
    "category": "Healthcare and Life Sciences",
    "url": "https://healthex.io",
    "description": "Connect health records (beta)",
    "useCase": "Health record integration, personal health data access.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "icd-10-codes",
    "name": "ICD-10 Codes",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.cms.gov/medicare/coding-billing/icd-10-codes",
    "description": "Access ICD-10-CM and ICD-10-PCS code sets",
    "useCase": "Clinical coding, diagnostic classification, billing code lookup, health informatics.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ketryx",
    "name": "Ketryx",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.ketryx.com",
    "description": "Regulated software lifecycle data for medical device and life sciences teams",
    "useCase": "FDA-compliant SDLC tracking, design control, traceability for SaMD/SiMD development.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "medidata",
    "name": "Medidata",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.medidata.com",
    "description": "Clinical trial software",
    "useCase": "Clinical trial data management, EDC systems, regulatory compliance in trials.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "npi-registry",
    "name": "NPI Registry",
    "category": "Healthcare and Life Sciences",
    "url": "https://npiregistry.cms.hhs.gov",
    "description": "US National Provider Identifier lookup",
    "useCase": "Provider verification, referral workflows, healthcare directory lookups, credentialing.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "open-targets",
    "name": "Open Targets",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.opentargets.org",
    "description": "Drug target discovery",
    "useCase": "Target identification, disease-gene associations, drug repurposing research.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pophive-public-health-data",
    "name": "PopHIVE Public Health Data",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.pophive.org",
    "description": "Public health dashboards",
    "useCase": "Epidemiological data, population health metrics, public health surveillance.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pubmed",
    "name": "PubMed",
    "category": "Healthcare and Life Sciences",
    "url": "https://pubmed.ncbi.nlm.nih.gov",
    "description": "Search biomedical literature",
    "useCase": "Medical literature search, finding clinical evidence, systematic reviews, accessing abstracts and full-text articles via NCBI.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sandboxaq",
    "name": "SandboxAQ",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.sandboxaq.com",
    "description": "Large quantitative models for scientific discovery",
    "useCase": "Quantum-grade simulation for drug-design lead optimization, protein-ligand binding, materials science, and PQC cryptography research.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "synapse-org",
    "name": "Synapse.org",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.synapse.org",
    "description": "Access scientific data on Synapse",
    "useCase": "Open science data sharing, collaborative research datasets, challenge platforms.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "synthesize-bio",
    "name": "Synthesize Bio",
    "category": "Healthcare and Life Sciences",
    "url": "https://www.synthesize.bio",
    "description": "Generative genomics: predict gene expression from natural-language experiment descriptions",
    "useCase": "Drug-discovery hypothesis testing, biomarker prediction, in silico RNA-seq experiments grounded in the largest annotated public corpus.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "turquoise",
    "name": "Turquoise",
    "category": "Healthcare and Life Sciences",
    "url": "https://turquoise.health",
    "description": "Healthcare pricing data",
    "useCase": "Querying hospital and payer prices, healthcare cost transparency, rate benchmarking.",
    "salesUse": "Bring clinical, life-sciences, health, and regulated-market context into account research and buyer preparation.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "brighthire",
    "name": "BrightHire",
    "category": "Jobs",
    "url": "https://brighthire.com",
    "description": "Interview intelligence and hiring data",
    "useCase": "Recording and analyzing interviews, structured hiring decisions, candidate evaluation insights.",
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "dice",
    "name": "Dice",
    "category": "Jobs",
    "url": "https://www.dice.com",
    "description": "Technology-focused job search and career marketplace",
    "useCase": "Finding tech roles, salary benchmarking, tech hiring market data.",
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "indeed",
    "name": "Indeed",
    "category": "Jobs",
    "url": "https://www.indeed.com",
    "description": "Job search across all industries and experience levels",
    "useCase": "Job discovery, salary research, employer reviews, hiring market analysis.",
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "metaview",
    "name": "Metaview",
    "category": "Jobs",
    "url": "https://www.metaview.ai",
    "description": "AI recruiting and interview intelligence",
    "useCase": "Interview transcription and summarization, candidate search, automated ATS updates for hiring teams.",
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "upwork",
    "name": "Upwork",
    "category": "Jobs",
    "url": "https://www.upwork.com",
    "description": "Freelance talent marketplace",
    "useCase": "Finding and hiring freelancers, managing contracts, sourcing talent for projects.",
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "workable",
    "name": "Workable",
    "category": "Jobs",
    "url": "https://www.workable.com",
    "description": "Hiring and HR platform with applicant tracking and AI sourcing",
    "useCase": "Posting to 200+ job boards, AI-powered candidate sourcing, interview scheduling, performance reviews, onboarding.",
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ziprecruiter",
    "name": "ZipRecruiter",
    "category": "Jobs",
    "url": "https://www.ziprecruiter.com",
    "description": "Job-search marketplace with AI-powered matching",
    "useCase": "Searching open US roles, salary research, candidate-employer matching for job seekers and small-business hiring.",
    "salesUse": "Use hiring, role, and workforce signals to infer growth, priorities, buying triggers, and organizational change.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "aurora",
    "name": "Aurora",
    "category": "Legal",
    "url": "https://consilio.com",
    "description": "Consilio Aurora matter, document, and review intelligence",
    "useCase": "Searching eDiscovery matters, surfacing documents across review platforms, accelerating litigation workflows.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "boardwise",
    "name": "BoardWise",
    "category": "Legal",
    "url": "https://boardwise.com",
    "description": "Board-defense guidance for licensed professionals",
    "useCase": "Calm, structured guidance for physicians and other licensees facing board complaints or disciplinary actions.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clarivate-ipone-compumark-trademarks",
    "name": "Clarivate IPOne CompuMark Trademarks",
    "category": "Legal",
    "url": "https://clarivate.com/intellectual-property/compumark/",
    "description": "Trademark intelligence",
    "useCase": "Trademark clearance searches, brand protection, IP risk assessment.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cocounsel-legal",
    "name": "CoCounsel Legal",
    "category": "Legal",
    "url": "https://legal.thomsonreuters.com/en/c/cocounsel",
    "description": "Thomson Reuters CoCounsel Legal, in Claude",
    "useCase": "Westlaw-grade research, contract review, deposition prep, and brief drafting with Thomson Reuters' legal AI.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "courtlistener",
    "name": "CourtListener",
    "category": "Legal",
    "url": "https://www.courtlistener.com",
    "description": "Legal research across millions of court records",
    "useCase": "Federal and state opinion search, docket monitoring, citation analysis from the Free Law Project's open archive.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "courtroom5",
    "name": "Courtroom5",
    "category": "Legal",
    "url": "https://courtroom5.com",
    "description": "Civil legal guidance for self-represented litigants",
    "useCase": "Pro se procedural support, motion drafting templates, case-strategy guidance for litigants without counsel.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "definely",
    "name": "Definely",
    "category": "Legal",
    "url": "https://www.definely.com",
    "description": "Structured contract review tools for legal teams",
    "useCase": "Defined-term review, cross-reference checking, and definition-level navigation inside long contracts.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "descrybe-legal-engine",
    "name": "Descrybe Legal Engine",
    "category": "Legal",
    "url": "https://descrybe.ai",
    "description": "Ground your work in clean, structured U.S. primary law",
    "useCase": "Statute-and-case research grounded in normalized primary-law data, with citation-level provenance.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "everlaw",
    "name": "Everlaw",
    "category": "Legal",
    "url": "https://www.everlaw.com",
    "description": "Search and explore your Everlaw eDiscovery database",
    "useCase": "Litigation document review, deposition-binder building, predictive coding queries inside Everlaw matters.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "harvey",
    "name": "Harvey",
    "category": "Legal",
    "url": "https://www.harvey.ai",
    "description": "Legal queries, vault search, and research",
    "useCase": "Legal research, case law analysis, contract review, document search within Harvey's legal AI platform.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "intapp-celeste",
    "name": "Intapp Celeste",
    "category": "Legal",
    "url": "https://www.intapp.com/celeste/",
    "description": "Agentic AI for regulated professional firms",
    "useCase": "Conflict clearance, ethical walls, compliance-aware workflows for law firms and advisory services.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ironclad-contracts",
    "name": "Ironclad Contracts",
    "category": "Legal",
    "url": "https://ironcladapp.com",
    "description": "Plain-language search for faster contract answers",
    "useCase": "Natural-language queries across executed contracts, obligation tracking, clause and counterparty lookup.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lawve-ai",
    "name": "Lawve AI",
    "category": "Legal",
    "url": "https://lawve.ai",
    "description": "Expert-written skills for legal work",
    "useCase": "Workflow library of attorney-authored task skills (drafting, review, research) callable from Claude.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "legal-data-hunter",
    "name": "Legal Data Hunter",
    "category": "Legal",
    "url": "https://legaldatahunter.com",
    "description": "Search 23M+ legal docs in 160+ jurisdictions",
    "useCase": "Cross-jurisdictional case and statute search, comparative-law research, multi-country regulatory review.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "legalzoom",
    "name": "LegalZoom",
    "category": "Legal",
    "url": "https://www.legalzoom.com",
    "description": "Business formation and attorney-assisted legal services",
    "useCase": "LLC formation, trademark filing, estate planning documents, on-demand attorney guidance.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lloyd-by-the-l-suite",
    "name": "Lloyd by The L Suite",
    "category": "Legal",
    "url": "https://www.lsuite.co/lloyd",
    "description": "In-house counsel insights for L Suite members",
    "useCase": "Peer-curated in-house legal guidance, playbooks, and benchmarking for corporate legal teams.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "midpage-legal-research",
    "name": "Midpage Legal Research",
    "category": "Legal",
    "url": "https://www.midpage.ai",
    "description": "Legal research and work product",
    "useCase": "Case law search, legal citation analysis, brief drafting support, jurisdiction-specific research.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ontra",
    "name": "Ontra",
    "category": "Legal",
    "url": "https://www.ontra.ai",
    "description": "Contract automation for private markets",
    "useCase": "Automating routine legal contracts, NDA workflows, obligation management for investment firms.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "relativity",
    "name": "Relativity",
    "category": "Legal",
    "url": "https://www.relativity.com",
    "description": "Organize data, discover the truth, act on it",
    "useCase": "eDiscovery, internal investigations, and regulatory response inside the RelativityOne review platform.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "solve-intelligence",
    "name": "Solve Intelligence",
    "category": "Legal",
    "url": "https://www.solveintelligence.com",
    "description": "Search, draft, and chart patents",
    "useCase": "Patent prior-art search, claim drafting, prosecution-history analysis, and IP-portfolio visualization.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "topcounsel-by-the-l-suite",
    "name": "TopCounsel by The L Suite",
    "category": "Legal",
    "url": "https://topcounsel.ai",
    "description": "Outside counsel recommendations from in-house counsel",
    "useCase": "Vendor selection and warm-intro outside-counsel referrals sourced from in-house attorney peers.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "trellis",
    "name": "Trellis",
    "category": "Legal",
    "url": "https://trellis.law",
    "description": "Claude for trial court litigators",
    "useCase": "State trial-court data search, judge analytics, motion outcomes, and litigant history across U.S. trial courts.",
    "salesUse": "Search contracts, legal research, procurement blockers, compliance obligations, and negotiation context tied to a deal.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "doordash",
    "name": "DoorDash",
    "category": "Lifestyle and Local",
    "url": "https://www.doordash.com",
    "description": "Food, grocery, and retail delivery",
    "useCase": "Same-day food and grocery delivery, order tracking, restaurant discovery, local errands.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "glovo",
    "name": "Glovo",
    "category": "Lifestyle and Local",
    "url": "https://glovoapp.com",
    "description": "Anything delivered in minutes",
    "useCase": "Food delivery, grocery shopping, courier services across 1500+ cities in Europe, LATAM, and Africa.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "instacart",
    "name": "Instacart",
    "category": "Lifestyle and Local",
    "url": "https://www.instacart.com",
    "description": "Grocery and household delivery as fast as 30 minutes",
    "useCase": "Grocery shopping automation, recipe-to-cart workflows, household supply restocking.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "order-by-cash-app",
    "name": "Order by Cash App",
    "category": "Lifestyle and Local",
    "url": "https://cash.app",
    "description": "Discover local food spots and order with a conversation",
    "useCase": "Finding nearby restaurants, placing food orders, paying through Cash App, tracking local merchant deals.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "resy",
    "name": "Resy",
    "category": "Lifestyle and Local",
    "url": "https://resy.com",
    "description": "Restaurant discovery and reservation booking",
    "useCase": "Finding restaurants, booking tables, managing dining plans.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "strava",
    "name": "Strava",
    "category": "Lifestyle and Local",
    "url": "https://www.strava.com",
    "description": "GPS fitness tracking for running, cycling, and other activities",
    "useCase": "Activity tracking, training analysis, route discovery, fitness community engagement.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "taskrabbit-booking-assistance",
    "name": "Taskrabbit Booking Assistance",
    "category": "Lifestyle and Local",
    "url": "https://www.taskrabbit.com",
    "description": "Find and book local Tasker services",
    "useCase": "Furniture assembly, moving help, handyman services, errands, local task booking.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "thumbtack",
    "name": "Thumbtack",
    "category": "Lifestyle and Local",
    "url": "https://www.thumbtack.com",
    "description": "Find and hire local pros",
    "useCase": "Home services, contractors, event vendors, professional services discovery and booking.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "uber-eats",
    "name": "Uber Eats",
    "category": "Lifestyle and Local",
    "url": "https://www.ubereats.com",
    "description": "Restaurant discovery and food delivery",
    "useCase": "Restaurant search, dish recommendations, order placement, delivery tracking.",
    "salesUse": "Support local-market selling, field sales planning, hospitality, events, and buyer-specific local context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "activecampaign",
    "name": "ActiveCampaign",
    "category": "Marketing and Sales",
    "url": "https://www.activecampaign.com",
    "description": "Marketing automation",
    "useCase": "Email campaigns, lead scoring, CRM automation, customer journey mapping.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "actively",
    "name": "Actively",
    "category": "Marketing and Sales",
    "url": "https://www.actively.ai",
    "description": "AI agents that work every account across the revenue funnel",
    "useCase": "Pipeline generation, deal execution, account prioritization, GTM sales intelligence.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "adobe-journey-optimizer",
    "name": "Adobe Journey Optimizer",
    "category": "Marketing and Sales",
    "url": "https://business.adobe.com/products/journey-optimizer.html",
    "description": "Campaign and customer journey orchestration",
    "useCase": "Cross-channel campaign troubleshooting, journey performance analysis, marketing automation diagnostics.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "adobe-marketing-agent",
    "name": "Adobe Marketing Agent",
    "category": "Marketing and Sales",
    "url": "https://business.adobe.com/blog/introducing-adobe-marketing-agent-microsoft-365-copilot",
    "description": "Marketing campaign and audience insights from the Adobe stack",
    "useCase": "Campaign performance analysis, audience segmentation, cross-product Adobe marketing diagnostics.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "affinity",
    "name": "Affinity",
    "category": "Marketing and Sales",
    "url": "https://www.affinity.co",
    "description": "Relationship intelligence CRM for private capital",
    "useCase": "Venture capital and private equity deal sourcing, warm-intro mapping, automatic CRM enrichment.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "apollo-io",
    "name": "Apollo.io",
    "category": "Marketing and Sales",
    "url": "https://www.apollo.io",
    "description": "Find buyers and book meetings",
    "useCase": "Sales prospecting, lead enrichment, outbound campaign management.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "attention",
    "name": "Attention",
    "category": "Marketing and Sales",
    "url": "https://www.attention.com",
    "description": "Sales conversation intelligence",
    "useCase": "Analyzing client calls, CRM auto-fill, surfacing coaching insights and next steps from conversations.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "attio",
    "name": "Attio",
    "category": "Marketing and Sales",
    "url": "https://attio.com",
    "description": "Search and manage CRM data",
    "useCase": "Modern CRM workflows, relationship tracking, deal management.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "braze-mcp-server",
    "name": "Braze MCP Server",
    "category": "Marketing and Sales",
    "url": "https://www.braze.com",
    "description": "Access Braze REST API",
    "useCase": "Customer engagement campaigns, push notification management, marketing automation.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "brevo",
    "name": "Brevo",
    "category": "Marketing and Sales",
    "url": "https://www.brevo.com",
    "description": "Marketing campaigns, audience insights, and drafts",
    "useCase": "Email and SMS campaigns, audience segmentation, drafting and analyzing marketing sends.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cb-insights",
    "name": "CB Insights",
    "category": "Marketing and Sales",
    "url": "https://www.cbinsights.com",
    "description": "Predictive intelligence",
    "useCase": "Market research, startup tracking, industry trend analysis, competitive intelligence.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clarify",
    "name": "Clarify",
    "category": "Marketing and Sales",
    "url": "https://www.clarify.ai",
    "description": "Query CRM and create records",
    "useCase": "CRM data management, contact creation, pipeline tracking.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clay",
    "name": "Clay",
    "category": "Marketing and Sales",
    "url": "https://www.clay.com",
    "description": "Find prospects, research, and outreach",
    "useCase": "Lead enrichment, personalized outreach, prospect research automation.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "close",
    "name": "Close",
    "category": "Marketing and Sales",
    "url": "https://www.close.com",
    "description": "Inside sales CRM for calls, emails, and pipeline",
    "useCase": "Sales pipeline management, call tracking, email sequences for inside sales teams.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "common-room",
    "name": "Common Room",
    "category": "Marketing and Sales",
    "url": "https://www.commonroom.io",
    "description": "Community and go-to-market signal detection across social, product, and support channels",
    "useCase": "Identifying high-intent prospects, tracking community engagement, surfacing buying signals.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "crossbeam",
    "name": "Crossbeam",
    "category": "Marketing and Sales",
    "url": "https://www.crossbeam.com",
    "description": "Partner data and ecosystem intelligence",
    "useCase": "Partner overlap analysis, co-selling opportunities, ecosystem mapping.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "customer-io",
    "name": "Customer.io",
    "category": "Marketing and Sales",
    "url": "https://customer.io",
    "description": "Explore customer data",
    "useCase": "Behavioral messaging, customer segmentation, lifecycle email campaigns.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "day-ai",
    "name": "Day AI",
    "category": "Marketing and Sales",
    "url": "https://www.day.ai",
    "description": "AI-powered CRM with automatic relationship tracking",
    "useCase": "Prospect research, contact enrichment, pipeline management, meeting prep.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "euler",
    "name": "Euler",
    "category": "Marketing and Sales",
    "url": "https://eulerapp.com",
    "description": "Partner relationship management platform for partner and affiliate programs",
    "useCase": "Onboard and manage channel partners, track partner-sourced deals and revenue, manage affiliate and reseller programs, query partner program data conversationally.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "g2",
    "name": "G2",
    "category": "Marketing and Sales",
    "url": "https://www.g2.com",
    "description": "B2B software buyer intent and review data",
    "useCase": "Identifying accounts researching your category, competitive analysis, leveraging review insights for sales.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "gainsight-cs",
    "name": "Gainsight (CS)",
    "category": "Marketing and Sales",
    "url": "https://www.gainsight.com/customer-success/",
    "description": "Customer success data and automation",
    "useCase": "Customer health scoring, renewal and churn workflows, querying and writing back CS data.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "gainsight-staircase-ai",
    "name": "Gainsight (Staircase AI)",
    "category": "Marketing and Sales",
    "url": "https://www.gainsight.com",
    "description": "Customer success management and health scoring",
    "useCase": "Renewal forecasting, churn prevention, customer health monitoring, expansion tracking.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "harmonic",
    "name": "Harmonic",
    "category": "Marketing and Sales",
    "url": "https://www.harmonic.ai",
    "description": "Discover companies and people",
    "useCase": "Company discovery, people search, market mapping for sales and recruiting.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "highspot",
    "name": "Highspot",
    "category": "Marketing and Sales",
    "url": "https://highspot.com",
    "description": "Sales enablement and content",
    "useCase": "Surfacing and sharing sales content, deal actions, buyer engagement to win deals.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "hubspot",
    "name": "HubSpot",
    "category": "Marketing and Sales",
    "url": "https://www.hubspot.com",
    "description": "All-in-one CRM, marketing, and sales platform",
    "useCase": "CRM queries, marketing analytics, sales pipeline management, inbound marketing.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "intuit-mailchimp",
    "name": "Intuit Mailchimp",
    "category": "Marketing and Sales",
    "url": "https://mailchimp.com",
    "description": "Marketing campaign management",
    "useCase": "Email campaigns, audience segmentation, marketing analytics.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "klaviyo",
    "name": "Klaviyo",
    "category": "Marketing and Sales",
    "url": "https://www.klaviyo.com",
    "description": "Real-time marketing data",
    "useCase": "E-commerce email and SMS marketing, customer segmentation, predictive analytics.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lightfield",
    "name": "Lightfield",
    "category": "Marketing and Sales",
    "url": "https://lightfield.app",
    "description": "AI-native CRM",
    "useCase": "A CRM that captures context automatically, surfacing relationship history and next steps.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lusha",
    "name": "Lusha",
    "category": "Marketing and Sales",
    "url": "https://www.lusha.com",
    "description": "B2B contact and company enrichment",
    "useCase": "Sales prospecting, verified email and direct-dial discovery, CRM data enrichment, buying-signal detection.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mailerlite",
    "name": "MailerLite",
    "category": "Marketing and Sales",
    "url": "https://www.mailerlite.com",
    "description": "Email marketing and subscriber management",
    "useCase": "Newsletter campaigns, landing pages, automation workflows, subscriber segmentation.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "motion-creative-analytics",
    "name": "Motion Creative Analytics",
    "category": "Marketing and Sales",
    "url": "https://motionapp.com",
    "description": "Meta ad creative performance and competitor ad-library analysis",
    "useCase": "Identifying winning Facebook/Instagram ad creatives, comparing against competitor libraries, optimizing dynamic creative variants for ROAS.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "outreach",
    "name": "Outreach",
    "category": "Marketing and Sales",
    "url": "https://www.outreach.io",
    "description": "Team performance and engagement",
    "useCase": "Sales engagement, sequence automation, pipeline management.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "peec-ai",
    "name": "Peec AI",
    "category": "Marketing and Sales",
    "url": "https://peec.ai",
    "description": "Brand visibility analytics across LLMs",
    "useCase": "Tracking how brands appear in ChatGPT/Claude/Gemini answers, AI-search SEO, generative-engine optimization.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pendo",
    "name": "Pendo",
    "category": "Marketing and Sales",
    "url": "https://www.pendo.io",
    "description": "Product and user insights",
    "useCase": "Product analytics, in-app guidance, user onboarding, feature adoption tracking.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "phoenix-by-hg-insights",
    "name": "Phoenix by HG Insights",
    "category": "Marketing and Sales",
    "url": "https://hginsights.com",
    "description": "AI-powered B2B data intelligence and analytics",
    "useCase": "Account-level technographic and firmographic intelligence, market mapping, and sales targeting grounded in HG's IT-spend dataset.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "polar-analytics",
    "name": "Polar Analytics",
    "category": "Marketing and Sales",
    "url": "https://www.polaranalytics.com",
    "description": "Shopify and DTC e-commerce analytics dashboard",
    "useCase": "Centralizing Shopify, ad, and marketing data in one dashboard; tracking gross/net sales, retention, and profit metrics for DTC brands.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "salesloft",
    "name": "Salesloft",
    "category": "Marketing and Sales",
    "url": "https://www.salesloft.com",
    "description": "AI revenue orchestration and sales engagement platform",
    "useCase": "Sales cadence automation, pipeline generation, deal management, conversation intelligence.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sprouts-data-intelligence",
    "name": "Sprouts Data Intelligence",
    "category": "Marketing and Sales",
    "url": "https://sproutsai.com",
    "description": "Query to qualified lead",
    "useCase": "Lead qualification, data enrichment, sales intelligence.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sumble",
    "name": "Sumble",
    "category": "Marketing and Sales",
    "url": "https://sumble.com",
    "description": "Account research on teams, tech, and people",
    "useCase": "Deep account intelligence, tech-stack discovery, org mapping for sales prospecting.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sybill",
    "name": "Sybill",
    "category": "Marketing and Sales",
    "url": "https://www.sybill.ai",
    "description": "Sales calls and pipeline intelligence",
    "useCase": "AI meeting summaries, behavioral analysis of sales calls, pipeline updates.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "vibe-prospecting",
    "name": "Vibe Prospecting",
    "category": "Marketing and Sales",
    "url": "https://www.vibeprospecting.ai",
    "description": "Company and contact data",
    "useCase": "B2B prospecting, company information, contact discovery.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zoho-crm",
    "name": "Zoho CRM",
    "category": "Marketing and Sales",
    "url": "https://www.zoho.com/crm",
    "description": "CRM pipeline and workflow automation within the Zoho ecosystem",
    "useCase": "Contact management, deal tracking, sales automation, lead scoring.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zoominfo",
    "name": "ZoomInfo",
    "category": "Marketing and Sales",
    "url": "https://www.zoominfo.com",
    "description": "Enrich contacts and accounts",
    "useCase": "B2B data enrichment, company intelligence, contact information, sales targeting.",
    "salesUse": "Use enrichment, buyer intent, CRM data, reviews, campaigns, and GTM signals to prioritize accounts and personalize outreach.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "coralogix",
    "name": "Coralogix",
    "category": "Observability and Monitoring",
    "url": "https://coralogix.com",
    "description": "Explore and debug observability data",
    "useCase": "Log and metrics analysis, troubleshooting incidents, querying telemetry without indexing costs.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "datadog",
    "name": "Datadog",
    "category": "Observability and Monitoring",
    "url": "https://www.datadoghq.com",
    "description": "End-to-end observability across logs, metrics, and traces",
    "useCase": "APM, infrastructure visibility, distributed tracing, security threat detection across the full stack.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "dynatrace-mcp-server",
    "name": "Dynatrace MCP Server",
    "category": "Observability and Monitoring",
    "url": "https://www.dynatrace.com",
    "description": "Observability via DQL",
    "useCase": "Application performance monitoring, infrastructure observability, root cause analysis.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "grafana-mcp-server",
    "name": "Grafana MCP Server",
    "category": "Observability and Monitoring",
    "url": "https://grafana.com",
    "description": "Dashboards and alerting",
    "useCase": "Monitoring infrastructure, querying Prometheus/Loki, visualizing metrics.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "honeycomb",
    "name": "Honeycomb",
    "category": "Observability and Monitoring",
    "url": "https://www.honeycomb.io",
    "description": "High-cardinality observability for distributed systems",
    "useCase": "Distributed tracing, debugging production issues, query-driven investigation.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "incident-io",
    "name": "incident.io",
    "category": "Observability and Monitoring",
    "url": "https://incident.io",
    "description": "Incident management",
    "useCase": "Declaring and managing incidents, post-mortems, on-call coordination.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "jam",
    "name": "Jam",
    "category": "Observability and Monitoring",
    "url": "https://jam.dev",
    "description": "Screen recording for bug reports",
    "useCase": "Capturing and sharing browser-based bug reproductions with context.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mcp-instana-server",
    "name": "MCP Instana Server",
    "category": "Observability and Monitoring",
    "url": "https://www.instana.com",
    "description": "Observability platform",
    "useCase": "Auto-instrumented application monitoring, infrastructure visibility.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pagerduty",
    "name": "PagerDuty",
    "category": "Observability and Monitoring",
    "url": "https://www.pagerduty.com",
    "description": "Incidents and on-call management",
    "useCase": "Incident response, on-call scheduling, alerting workflows.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sentry",
    "name": "Sentry",
    "category": "Observability and Monitoring",
    "url": "https://sentry.io",
    "description": "Error tracking and debugging",
    "useCase": "Monitoring production errors, stack trace analysis, performance monitoring, release health.",
    "salesUse": "Bring incidents, product health, logs, errors, and monitoring context into customer risk and technical account management.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "airtable",
    "name": "Airtable",
    "category": "Productivity",
    "url": "https://www.airtable.com",
    "description": "Structured data in Claude",
    "useCase": "Database-spreadsheet hybrid, project tracking, content calendars, inventory management.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cognito-forms",
    "name": "Cognito Forms",
    "category": "Productivity",
    "url": "https://www.cognitoforms.com",
    "description": "Online form builder with workflow automation",
    "useCase": "Data collection, custom forms, approval workflows, no-code business solutions.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "craft",
    "name": "Craft",
    "category": "Productivity",
    "url": "https://www.craft.do",
    "description": "Notes and second brain",
    "useCase": "Linked note-taking, document creation, knowledge management on Apple devices.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "dovetail",
    "name": "Dovetail",
    "category": "Productivity",
    "url": "https://dovetail.com",
    "description": "Customer feedback and research repository",
    "useCase": "User research synthesis, customer interview analysis, feedback theming and decision tracking.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "drafts",
    "name": "Drafts",
    "category": "Productivity",
    "url": "https://getdrafts.com",
    "description": "Access Drafts on macOS",
    "useCase": "Quick text capture, processing notes into actions, markdown drafting.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "glean",
    "name": "Glean",
    "category": "Productivity",
    "url": "https://www.glean.com",
    "description": "Enterprise context and search",
    "useCase": "Searching across all company knowledge sources, finding internal information.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "goodnotes",
    "name": "Goodnotes",
    "category": "Productivity",
    "url": "https://www.goodnotes.com",
    "description": "AI insights from documents",
    "useCase": "Handwritten note analysis, document search, study note management.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "jotform",
    "name": "Jotform",
    "category": "Productivity",
    "url": "https://www.jotform.com",
    "description": "Online form builder and submission management",
    "useCase": "Custom form creation, collecting payments and registrations, routing submissions to downstream tools.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "klarity",
    "name": "Klarity",
    "category": "Productivity",
    "url": "https://www.klarity.com",
    "description": "Explore your org's processes",
    "useCase": "AI-powered process intelligence, workflow mapping, and contract data extraction across operational systems.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lilt",
    "name": "LILT",
    "category": "Productivity",
    "url": "https://lilt.com",
    "description": "Enterprise translation and localization platform",
    "useCase": "Multilingual content management, translation memory, real-time document translation workflows.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "mem",
    "name": "Mem",
    "category": "Productivity",
    "url": "https://mem.ai",
    "description": "AI-powered self-organizing notebook",
    "useCase": "Auto-tagged note management, knowledge retrieval, meeting notes with semantic search.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "microsoft-365",
    "name": "Microsoft 365",
    "category": "Productivity",
    "url": "https://www.microsoft.com/microsoft-365",
    "description": "SharePoint, OneDrive, Outlook, and Teams access",
    "useCase": "Enterprise document search, email and calendar workflows, Teams chat context, SharePoint knowledge mining.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "noteplan",
    "name": "Noteplan",
    "category": "Productivity",
    "url": "https://noteplan.co",
    "description": "Markdown-based planning and daily notes for macOS",
    "useCase": "Markdown-based planning, daily notes, task management integrated with calendar.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "notion",
    "name": "Notion",
    "category": "Productivity",
    "url": "https://www.notion.so",
    "description": "Connect your Notion workspace",
    "useCase": "Knowledge base management, project documentation, wiki search, database queries.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "read-and-write-apple-notes",
    "name": "Read and Write Apple Notes",
    "category": "Productivity",
    "url": "https://support.apple.com/guide/notes",
    "description": "Read, write, and organize notes in Apple Notes",
    "useCase": "Quick capture, reading note content, creating structured notes from Claude.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "spinach-ai",
    "name": "Spinach AI",
    "category": "Productivity",
    "url": "https://www.spinach.ai",
    "description": "AI meeting notes and action system",
    "useCase": "Meeting summaries, action-item tracking, turning conversation data into follow-through.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "surveymonkey",
    "name": "SurveyMonkey",
    "category": "Productivity",
    "url": "https://www.surveymonkey.com",
    "description": "Design surveys, collect responses, and analyze results",
    "useCase": "Survey design, distribution, response analysis, quantitative research workflows.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "todoist",
    "name": "Todoist",
    "category": "Productivity",
    "url": "https://www.todoist.com",
    "description": "Task management with natural-language scheduling",
    "useCase": "Capturing tasks, organizing by Today/Upcoming/custom filters, recurring tasks, shared team projects.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "yardi-virtuoso",
    "name": "Yardi Virtuoso",
    "category": "Productivity",
    "url": "https://www.yardi.com",
    "description": "Real estate and property management data from Yardi",
    "useCase": "Property management, real estate portfolio analytics, tenant management.",
    "salesUse": "Turn notes, tasks, docs, forms, wikis, and knowledge bases into structured sales memory and follow-through.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "adobe-workfront",
    "name": "Adobe Workfront",
    "category": "Project Management",
    "url": "https://business.adobe.com/products/workfront.html",
    "description": "Enterprise work management: planning, projects, tasks, approvals",
    "useCase": "Enterprise work management, project planning, resource allocation, approval workflows.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "asana",
    "name": "Asana",
    "category": "Project Management",
    "url": "https://asana.com",
    "description": "Tasks, projects, and goals",
    "useCase": "Team task management, project planning, goal tracking, workflow automation.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "backlog-mcp-server",
    "name": "Backlog MCP Server",
    "category": "Project Management",
    "url": "https://nulab.com/services/backlog/",
    "description": "Nulab Backlog project management",
    "useCase": "Issue tracking, Git/SVN repository management, wiki documentation, and Gantt-chart project planning within Nulab's Backlog platform.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "clickup",
    "name": "ClickUp",
    "category": "Project Management",
    "url": "https://clickup.com",
    "description": "All-in-one project and task management platform",
    "useCase": "Team task tracking, time management, document collaboration, sprint planning.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "linear",
    "name": "Linear",
    "category": "Project Management",
    "url": "https://linear.app",
    "description": "Issues, projects, and team workflows",
    "useCase": "Software development project tracking, issue management, sprint planning. Popular with engineering teams.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "monday-com",
    "name": "monday.com",
    "category": "Project Management",
    "url": "https://monday.com",
    "description": "Projects, boards, and workflows",
    "useCase": "Visual project management, cross-team workflows, custom automations.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "pathmode",
    "name": "Pathmode",
    "category": "Project Management",
    "url": "https://pathmode.io",
    "description": "Strategic context and dependency graphs",
    "useCase": "Strategic planning, dependency visualization, project prioritization.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "process-street",
    "name": "Process Street",
    "category": "Project Management",
    "url": "https://www.process.st",
    "description": "Process and workflow data",
    "useCase": "Standard operating procedures, recurring workflow management, compliance checklists.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "saga",
    "name": "Saga",
    "category": "Project Management",
    "url": "https://github.com/spranab/saga-mcp",
    "description": "Jira-like project tracker for AI agents",
    "useCase": "Per-project task hierarchy and activity logging so agents keep track of multi-step work.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "smartsheet",
    "name": "Smartsheet",
    "category": "Project Management",
    "url": "https://www.smartsheet.com",
    "description": "Analyze and manage data",
    "useCase": "Enterprise work management, resource planning, portfolio management.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "wrike",
    "name": "Wrike",
    "category": "Project Management",
    "url": "https://www.wrike.com",
    "description": "Work and project management",
    "useCase": "Managing tasks and projects, updating work items, moving work forward across teams.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zoho-projects",
    "name": "Zoho Projects",
    "category": "Project Management",
    "url": "https://www.zoho.com/projects",
    "description": "Task and project automation",
    "useCase": "Project management within the Zoho ecosystem, Gantt charts, time tracking.",
    "salesUse": "Coordinate implementation plans, mutual action plans, onboarding projects, dependencies, and customer deliverables.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "alphaxiv",
    "name": "alphaXiv",
    "category": "Research and Academic",
    "url": "https://www.alphaxiv.org",
    "description": "Search and full-text access over arXiv preprints",
    "useCase": "Finding and reading arXiv papers, full-text search, staying current on research.",
    "salesUse": "Use research papers, datasets, publications, and evidence to support consultative selling and complex buyer education.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "guidepoint",
    "name": "Guidepoint",
    "category": "Research and Academic",
    "url": "https://www.guidepoint.com",
    "description": "On-demand expert network with 1.6M+ industry advisors",
    "useCase": "Sourcing 1:1 expert calls, scheduling surveys for consensus checks, accessing curated expert transcripts for institutional research and consulting projects.",
    "salesUse": "Use research papers, datasets, publications, and evidence to support consultative selling and complex buyer education.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "protocols-io",
    "name": "protocols.io",
    "category": "Research and Academic",
    "url": "https://www.protocols.io",
    "description": "Secure platform for developing and sharing reproducible research methods",
    "useCase": "Protocol authoring, method sharing, reproducible experiment documentation, research collaboration.",
    "salesUse": "Use research papers, datasets, publications, and evidence to support consultative selling and complex buyer education.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "scholar-gateway",
    "name": "Scholar Gateway",
    "category": "Research and Academic",
    "url": "https://scholargateway.com",
    "description": "Scholarly research and citation discovery",
    "useCase": "Academic paper search, citation analysis, cross-disciplinary research that spans beyond biomedical literature.",
    "salesUse": "Use research papers, datasets, publications, and evidence to support consultative selling and complex buyer education.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "scite",
    "name": "Scite",
    "category": "Research and Academic",
    "url": "https://scite.ai",
    "description": "Evidence-based answers grounded in research",
    "useCase": "Smart citations showing whether papers support or contrast a claim, AI-assisted literature review, citation context analysis.",
    "salesUse": "Use research papers, datasets, publications, and evidence to support consultative selling and complex buyer education.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "third-bridge",
    "name": "Third Bridge",
    "category": "Research and Academic",
    "url": "https://www.thirdbridge.com",
    "description": "Expert insights and 100,000+ vetted transcripts across 65,000+ companies",
    "useCase": "Investment-thesis validation, due-diligence research, accessing forensic-style expert transcripts inline during research workflows.",
    "salesUse": "Use research papers, datasets, publications, and evidence to support consultative selling and complex buyer education.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sap-cap-mcp-server",
    "name": "SAP CAP MCP Server",
    "category": "SAP",
    "url": "https://cap.cloud.sap",
    "description": "SAP Cloud Application Programming Model",
    "useCase": "Building enterprise apps on SAP Business Technology Platform.",
    "salesUse": "Connect ERP and enterprise operations context to account planning, procurement, finance, and implementation workflows.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sap-fiori-mcp-server",
    "name": "SAP Fiori MCP Server",
    "category": "SAP",
    "url": "https://www.sap.com/products/technology-platform/fiori.html",
    "description": "Enterprise UX development for SAP applications",
    "useCase": "SAP enterprise UX development, Fiori element configuration.",
    "salesUse": "Connect ERP and enterprise operations context to account planning, procurement, finance, and implementation workflows.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sap-mdk-mcp-server",
    "name": "SAP MDK MCP Server",
    "category": "SAP",
    "url": "https://developers.sap.com/topics/mobile-development-kit.html",
    "description": "SAP Mobile Development Kit",
    "useCase": "Building SAP mobile apps, offline-capable enterprise mobile development.",
    "salesUse": "Connect ERP and enterprise operations context to account planning, procurement, finance, and implementation workflows.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "sapui5-mcp-server",
    "name": "SAPUI5 MCP Server",
    "category": "SAP",
    "url": "https://sapui5.hana.ondemand.com",
    "description": "SAP web application development using the SAPUI5 framework",
    "useCase": "SAP web application development using the SAPUI5 framework.",
    "salesUse": "Connect ERP and enterprise operations context to account planning, procurement, finance, and implementation workflows.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "conviso-mcp-server",
    "name": "Conviso MCP Server",
    "category": "Security",
    "url": "https://www.convisoappsec.com",
    "description": "Application security metrics",
    "useCase": "AppSec posture management, vulnerability tracking, security program metrics.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "datagrail",
    "name": "DataGrail",
    "category": "Security",
    "url": "https://www.datagrail.io",
    "description": "Agentic data privacy orchestration",
    "useCase": "DSR fulfillment, privacy impact assessments, PII discovery across SaaS stacks, AI governance.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "defense-com-threat-analysis",
    "name": "Defense.com Threat Analysis",
    "category": "Security",
    "url": "https://www.defense.com",
    "description": "Cybersecurity threat intelligence and monitoring",
    "useCase": "Attack surface management, threat detection, vulnerability prioritization.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "malwarebytes",
    "name": "Malwarebytes",
    "category": "Security",
    "url": "https://www.malwarebytes.com",
    "description": "Check links, phone numbers, and emails for scams",
    "useCase": "On-demand scam detection for suspicious URLs and contacts, phishing triage, consumer-grade threat checks.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "miggo",
    "name": "Miggo",
    "category": "Security",
    "url": "https://www.miggo.io",
    "description": "Vulnerability and findings management",
    "useCase": "Security finding triage, vulnerability management, risk assessment.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "panos-mcp",
    "name": "PanOS MCP",
    "category": "Security",
    "url": "https://www.paloaltonetworks.com",
    "description": "Palo Alto Networks firewall management",
    "useCase": "Firewall rule management, network security configuration, PAN-OS administration.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "rapid7-bulk-export",
    "name": "Rapid7 Bulk Export",
    "category": "Security",
    "url": "https://www.rapid7.com",
    "description": "Bulk export of Rapid7 vulnerability and exposure data",
    "useCase": "Pulling InsightVM/InsightAppSec findings into reports, bulk asset and vulnerability data analysis.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "snyk-security",
    "name": "Snyk Security",
    "category": "Security",
    "url": "https://snyk.io",
    "description": "Developer-first security platform for code, dependencies, containers, and IaC",
    "useCase": "SAST/SCA scanning, vulnerability triage with reachability analysis, AI-generated code security guardrails, automated fix PRs.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "zscaler-mcp-server",
    "name": "Zscaler MCP Server",
    "category": "Security",
    "url": "https://www.zscaler.com",
    "description": "Zero Trust Exchange",
    "useCase": "Zero trust network access, cloud security, secure web gateway management.",
    "salesUse": "Answer security questions, track vulnerabilities, manage trust reviews, and support compliance-heavy sales cycles.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ahrefs",
    "name": "Ahrefs",
    "category": "SEO and Web",
    "url": "https://ahrefs.com",
    "description": "SEO and AI search analytics",
    "useCase": "Backlink analysis, keyword research, site audits, competitive SEO analysis.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "airops",
    "name": "AirOps",
    "category": "SEO and Web",
    "url": "https://www.airops.com",
    "description": "Content that wins AI search",
    "useCase": "SEO content optimization, AI-era search strategy, programmatic content.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "apify",
    "name": "Apify",
    "category": "SEO and Web",
    "url": "https://apify.com",
    "description": "Extract data from any website",
    "useCase": "Web scraping, data extraction, automated content collection at scale.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "bitly",
    "name": "Bitly",
    "category": "SEO and Web",
    "url": "https://bitly.com",
    "description": "Link shortening and QR codes",
    "useCase": "Create branded short links with custom domains and back-halves, add tags and UTM parameters, bulk-create or update campaign links, generate QR codes, and analyze click or scan performance.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cloudinary",
    "name": "Cloudinary",
    "category": "SEO and Web",
    "url": "https://cloudinary.com",
    "description": "Image and video management",
    "useCase": "Media asset optimization, image transformation, CDN delivery.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cloudinary-asset-management",
    "name": "Cloudinary Asset Management",
    "category": "SEO and Web",
    "url": "https://cloudinary.com/products/digital_asset_management",
    "description": "Digital asset management",
    "useCase": "Media library management, asset organization, DAM workflows.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "exa",
    "name": "Exa",
    "category": "SEO and Web",
    "url": "https://exa.ai",
    "description": "Neural web search and code documentation search",
    "useCase": "AI-powered web search that understands intent. Describe the ideal page in natural language instead of keywords. Returns clean content ready for LLM use.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "godaddy",
    "name": "GoDaddy",
    "category": "SEO and Web",
    "url": "https://www.godaddy.com",
    "description": "Domain search and availability",
    "useCase": "Domain registration, DNS management, domain availability checking.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "local-falcon",
    "name": "Local Falcon",
    "category": "SEO and Web",
    "url": "https://www.localfalcon.com",
    "description": "Local search intelligence",
    "useCase": "Local SEO tracking, Google Maps ranking analysis, local search visibility.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "nimble",
    "name": "Nimble",
    "category": "SEO and Web",
    "url": "https://www.nimbleway.com",
    "description": "Real-time web search and data extraction",
    "useCase": "Web scraping and extraction for AI agents, structured data from any site, real-time web access.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "profound",
    "name": "Profound",
    "category": "SEO and Web",
    "url": "https://www.tryprofound.com",
    "description": "AI search visibility and citation analytics",
    "useCase": "Tracking brand visibility in AI answers, citation and AI-bot-visit data, AI-search optimization.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "semrush",
    "name": "Semrush",
    "category": "SEO and Web",
    "url": "https://www.semrush.com",
    "description": "SEO, market data, and brand visibility insights",
    "useCase": "Keyword research, competitor SEO analysis, content audits, paid-search planning, and brand-mention monitoring across organic and AI search.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tavily",
    "name": "Tavily",
    "category": "SEO and Web",
    "url": "https://tavily.com",
    "description": "Connect AI agents to the web",
    "useCase": "Web search API for AI applications, real-time web data access.",
    "salesUse": "Use search, website, competitive, and AI-visibility data to understand demand, intent, and account interest.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "fever-event-discovery",
    "name": "Fever Event Discovery",
    "category": "Ticketing and Events",
    "url": "https://feverup.com",
    "description": "Discover live events and experiences worldwide",
    "useCase": "Finding concerts, immersive experiences, tours, and cultural events across 200+ cities.",
    "salesUse": "Use event, ticketing, and attendance data for field sales, sponsorships, prospecting, and relationship context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "stubhub",
    "name": "StubHub",
    "category": "Ticketing and Events",
    "url": "https://www.stubhub.com",
    "description": "Secondary-market ticket marketplace for concerts, sports, and theater",
    "useCase": "Finding event tickets, price comparison across the world's largest ticket marketplace, last-minute event access.",
    "salesUse": "Use event, ticketing, and attendance data for field sales, sponsorships, prospecting, and relationship context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "ticket-tailor",
    "name": "Ticket Tailor",
    "category": "Ticketing and Events",
    "url": "https://www.tickettailor.com",
    "description": "Event platform for tickets and orders",
    "useCase": "Event ticketing, order management, attendee tracking.",
    "salesUse": "Use event, ticketing, and attendance data for field sales, sponsorships, prospecting, and relationship context.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "alltrails",
    "name": "AllTrails",
    "category": "Travel",
    "url": "https://www.alltrails.com",
    "description": "Hike, bike, and trail discovery with reviews and maps",
    "useCase": "Finding nearby trails, planning outdoor activities, accessing trail conditions and reviews.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "booking-com",
    "name": "Booking.com",
    "category": "Travel",
    "url": "https://www.booking.com",
    "description": "Hotels, homes, apartments, and accommodations worldwide",
    "useCase": "Hotel search, vacation rental booking, multi-property comparison, travel planning.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "cargoai",
    "name": "CargoAi",
    "category": "Travel",
    "url": "https://www.cargoai.co",
    "description": "Air cargo rates, quotes, and tracking",
    "useCase": "Instant air-freight pricing, booking quotes, shipment tracking for logistics teams.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "directbooker",
    "name": "DirectBooker",
    "category": "Travel",
    "url": "https://www.directbooker.com",
    "description": "Compare and book hotels",
    "useCase": "Hotel search, price comparison, direct booking.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "expedia",
    "name": "Expedia",
    "category": "Travel",
    "url": "https://www.expedia.com",
    "description": "Flights, hotels, car rentals, and vacation packages",
    "useCase": "Travel planning, hotel comparison, flight + hotel bundling, multi-leg trip building.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "kiwi-com",
    "name": "Kiwi.com",
    "category": "Travel",
    "url": "https://www.kiwi.com",
    "description": "Flight search with multi-city and self-transfer routing",
    "useCase": "Complex itinerary building, budget flight discovery, multi-carrier route planning.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "lastminute-com",
    "name": "lastminute.com",
    "category": "Travel",
    "url": "https://www.lastminute.com",
    "description": "Last-minute travel deals for flights and hotels",
    "useCase": "Spontaneous trip planning, discounted flight and hotel packages.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "otto-travel",
    "name": "Otto Travel",
    "category": "Travel",
    "url": "https://ottotheagent.com",
    "description": "Business travel planning and booking",
    "useCase": "Planning trips, booking flights and hotels, managing corporate travel.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tomtom-maps",
    "name": "TomTom Maps",
    "category": "Travel",
    "url": "https://www.tomtom.com",
    "description": "Interactive maps, routing, geocoding, and traffic",
    "useCase": "Route planning, real-time traffic, geocoding, map visualization.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "tripadvisor",
    "name": "Tripadvisor",
    "category": "Travel",
    "url": "https://www.tripadvisor.com",
    "description": "Hotel discovery powered by traveler reviews",
    "useCase": "Review-driven hotel selection, restaurant and attraction discovery, trip planning research.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "trivago",
    "name": "Trivago",
    "category": "Travel",
    "url": "https://www.trivago.com",
    "description": "Hotel price comparison across booking platforms",
    "useCase": "Finding the best hotel rates, comparing properties, travel planning.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "turkish-airlines",
    "name": "Turkish Airlines",
    "category": "Travel",
    "url": "https://www.turkishairlines.com",
    "description": "Search flights, plan trips, and manage bookings",
    "useCase": "Flight search and booking across Turkish Airlines' global network, Miles&Smiles account management, multi-city itinerary building.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "uber",
    "name": "Uber",
    "category": "Travel",
    "url": "https://www.uber.com",
    "description": "Ride pricing and ETA estimates for any ride option",
    "useCase": "Comparing ride options, trip cost estimation, transportation planning.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "viator",
    "name": "Viator",
    "category": "Travel",
    "url": "https://www.viator.com",
    "description": "Tours, activities, and travel experiences worldwide",
    "useCase": "Booking travel experiences, day tours, multi-day itineraries, attraction tickets.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  },
  {
    "slug": "wyndham-hotels-and-resorts",
    "name": "Wyndham Hotels and Resorts",
    "category": "Travel",
    "url": "https://www.wyndhamhotels.com",
    "description": "Discover Wyndham hotels",
    "useCase": "Wyndham property search, loyalty program management, hotel booking.",
    "salesUse": "Coordinate travel, logistics, conferences, territory visits, and in-person sales moments around active opportunities.",
    "maintainedByAnthropic": false
  }
];

export const claudeConnectorBySlug = new Map(
  claudeConnectors.map((connector) => [connector.slug, connector])
);

export function getClaudeConnector(slug: string | undefined): ClaudeConnector | undefined {
  if (!slug) return undefined;
  return claudeConnectorBySlug.get(slug);
}
