# CloseDeals

**CloseDeals is a sales intelligence layer that replaces your CRM.** It works in Claude, ChatGPT and Codex through an MCP connector, reads your calls and email through the connectors you already have, and keeps the distilled picture of every deal, contact and follow-up. You ask your assistant for call prep, a morning brief or a pipeline review and it already knows the account.

> **Want the hosted version, with Teams?** This repository is the single-user product. Multi-member Teams, billing and hosting are the paid service at [CloseDeals.co](https://closedeals.co). It starts with a 30-day free trial, then Solo is $29/mo (or free for life through our referral program - see the site for details). A Team plan is $99/mo for 3 members and $29/mo for each additional member. There is nothing to deploy, no OAuth apps to register and no database to back up.

## What this repository is, and is not

This is the code that runs one person's CloseDeals: the MCP server, the web app, the database schema, and the skills the connector serves. You can run it for yourself or for your own internal use.

It does not include hosted billing, the referral program, onboarding emails, or multi-member Teams (invites, shared pipelines, team tools). Those are part of the hosted service. The database schema still carries the columns and tables they use, and every account still gets a team of one, so the data model is the same.

| Path | What it is |
|---|---|
| `worker/` | The API and the MCP server: a Cloudflare Worker built on Hono. Tools, OAuth, inbound webhooks, storage. |
| `client/` | The web app: a React single-page app for sign-in, setup and settings. |
| `supabase/` | Database migrations, edge functions and auth email templates. Postgres with pgvector. |
| `plugin/` | The skills and scheduled prompts the MCP server serves to your assistant. |
| `shared/` | Types shared by the app and the API. |

CloseDeals does not run its own model. The reasoning happens in your own Claude, ChatGPT or Codex account. The server stores state, orchestrates connectors and serves tools, with one outside dependency for text embeddings (OpenAI).

## Works with Claude, ChatGPT and Codex

One server, two connection addresses:

| Assistant | Connect to |
|---|---|
| Claude (web, desktop, Claude Code) | `https://YOUR-APP-ORIGIN/mcp` |
| ChatGPT and Codex | `https://YOUR-APP-ORIGIN/mcp?surface=openai` |

Each assistant signs in through the server's own OAuth, so every person sees only their own data. Step-by-step setup for each is in [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md#4-connect-your-assistant), and the web app's AI Assistant Connector page shows the same steps with your addresses filled in.

## Self-hosting

Read [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md) first, because it is honest about what that takes: a Supabase project, a Cloudflare account, an OpenAI key, and about an hour if nothing surprises you. There is no Docker image and no one-click deploy.

We run this code in production at CloseDeals.co. We have not yet verified a from-scratch self-host install end to end, so expect rough edges and tell us where they are.

## Development

```bash
npm ci && (cd worker && npm ci)
npm run check                  # type-check the app
(cd worker && npm run typecheck && npx vitest run)
```

## License

CloseDeals is licensed under the [GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a network service, the AGPL requires you to offer your users the source of your modifications.

The license covers the code. It does not cover the CloseDeals name or logo. See [TRADEMARKS.md](TRADEMARKS.md).

## Contributing

Outside pull requests are not accepted. See [CONTRIBUTING.md](CONTRIBUTING.md). Issues are welcome.
