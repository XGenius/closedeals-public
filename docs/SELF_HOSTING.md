# Self-hosting CloseDeals

Read this before you start. It is the honest version.

**What you are signing up for.** CloseDeals is three pieces: a Postgres database and auth on Supabase, an API and MCP server on a Cloudflare Worker, and a web app on Cloudflare Pages. You will own the keys, the backups, the OAuth setup and the upgrades. If you want none of that, the hosted service at [CloseDeals.co](https://closedeals.co) runs this same code with a 30-day free trial.

**What we have and have not verified.** The code runs in production at CloseDeals.co. We have not yet walked a clean self-host install from zero to a working Claude connector, so this guide is written from the code, not from a recorded run. If a step is wrong, open an issue.

**What is not included.** This is the single-user product. There is no billing, no referral program, no onboarding email series and no multi-member Teams, which are part of the hosted service. Every account is a team of one. Each person who signs up gets a separate workspace, and every workspace uses your OpenAI and email keys. Once your accounts exist, turn off new sign-ups in Supabase Authentication.

## What you need

- A [Supabase](https://supabase.com) project, and the [Supabase CLI](https://supabase.com/docs/guides/cli).
- A [Cloudflare](https://cloudflare.com) account with Workers and Pages.
- An [OpenAI](https://platform.openai.com) API key. It is used only for text embeddings (search). All reasoning runs in your own Claude account.
- Node.js 22 or newer.
- Optional: a [Resend](https://resend.com) key for brief emails, and your own domain.

## 1. Database

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

The baseline migration in `supabase/migrations/` creates the whole schema in one step: every table with row-level security switched on and no access for the `anon` and `authenticated` roles (only the Worker, using the service role, reads and writes), the pgvector setup, the search functions and the private storage bucket. Run it against a new, empty project. Then, in the Supabase dashboard under Authentication, add your site URL and your redirect URLs (your web app origin and `/auth/callback`). Auth redirect URLs live only in the dashboard.

Sign-in works with email and password out of the box. Google and GitHub sign-in are optional and are configured under Authentication, Providers.

To use the confirmation and recovery email templates in `supabase/templates/`:

```bash
SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=YOUR_PROJECT_REF node scripts/apply-auth-email-templates.mjs --dry-run
```

## 2. API and MCP server (Worker)

```bash
cd worker
npm ci
cp wrangler.toml.example wrangler.toml     # then edit account_id and APP_URL
npx wrangler login
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put SUPABASE_PUBLIC_KEY
npx wrangler secret put OPENAI_API_KEY
npx wrangler deploy
```

`worker/.dev.vars.example` lists every variable, with the optional ones marked. Check `https://YOUR-WORKER/api/health` returns `{"status":"ok"}`.

Set `APP_URL` in `wrangler.toml` to the public origin of your web app. OAuth and MCP discovery URLs are built from it. Inbound webhook URLs are built from it too.

## 3. Web app (Pages)

```bash
cp client/.env.example client/.env.local   # fill in your Supabase URL, public key, Worker URL
npm ci
npm run build
npx wrangler pages deploy dist/client --project-name closedeals-app
```

Single-page apps need a fallback so deep links load. Add a file `dist/client/_redirects` containing `/*    /index.html   200` before you deploy.

## 4. Connect your assistant

The Worker has to answer on `/mcp`, `/oauth/*`, `/v1/inbound*` and `/.well-known/*`. On Cloudflare that means either `[[routes]]` entries in `wrangler.toml` for `your-domain.com/mcp*`, `your-domain.com/oauth/*`, `your-domain.com/v1/inbound*` and `your-domain.com/.well-known/*`, with the Pages app serving everything else, or using the `workers.dev` URL directly. Start with `workers.dev` and move to your own domain once it works.

Sign in to your web app first. Its AI Assistant Connector page (`/connectors`) shows these steps with your addresses filled in.

**Claude.** In Claude, open Settings, Connectors, and add a custom connector with the URL `https://YOUR-APP-ORIGIN/mcp`. Connect, sign in, and approve. The skills (call prep, debriefs, morning brief and more) come through the connector, so there is nothing else to install.

**ChatGPT.** In ChatGPT, open Settings, Connectors, and create a custom connector. If you do not see the option, turn on Developer mode under Advanced first. Name it CloseDeals, use the URL `https://YOUR-APP-ORIGIN/mcp?surface=openai`, choose OAuth, then sign in and approve.

**Codex.** In a terminal:

```bash
codex mcp add closedeals --url "https://YOUR-APP-ORIGIN/mcp?surface=openai"
codex mcp login closedeals
```

Then start a new Codex session.

Each assistant runs its own OAuth flow against `/oauth/*` and registers itself, so there is nothing to set up per assistant on the server. To check any of them, ask it: "Let's set up my CloseDeals integration."

## Known rough edges

- No Docker image and no one-click deploy.
- Embeddings need OpenAI. Swapping providers means changing `worker/src/services/embeddingAdapter.ts` and re-embedding.
- CI proves that the baseline plus every later migration installs from scratch as a non-superuser on Postgres 16 with pgvector, and that the result is locked down. Running it end to end on a real Supabase project is not yet proven.

## Upgrading

Pull, run `supabase db push` to apply any migration files added after the baseline, then redeploy the Worker and the web app. Read the migration files before you push them. You own your data and your backups.

## License

AGPL-3.0. If you run a modified copy as a service for other people, you must offer them the source of your changes. The CloseDeals name and logo are not licensed, see [TRADEMARKS.md](../TRADEMARKS.md).
