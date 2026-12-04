# Inbound Webhooks

Generate webhook URLs for external lead sources and explain how CloseDeals ingests webhook payloads.

CloseDeals is a sales intelligence layer, NOT a CRM. Never call it a CRM.

## Triggers

- "generate a webhook"
- "create a webhook for Meta Ads"
- "webhook for my web form"
- "connect my lead form"
- "send leads into CloseDeals"
- "I get leads from ads"
- "I get leads from Typeform, Webflow, Zapier, Make, HubSpot, Calendly, LinkedIn Lead Gen, Google Ads, or Meta Ads"

## Behavior

1. Ask which external source or sources should post into CloseDeals if the user has not already said.
2. Call `list_inbound_tokens` first so you do not create duplicate URLs.
3. Explain the choice clearly:
   - One universal webhook is enough for all external sources.
   - Separate source-specific webhook tokens are allowed and often nicer for attribution, troubleshooting, and revocation.
4. For each requested source, call `create_inbound_token(label: "<source label>")`.
5. Give the returned `webhook_url` exactly as returned by the tool. Never invent or hand-type a token URL.
6. If the tool response includes a `?source=` query-string suggestion, include it in setup instructions.
7. Tell the user to configure the external platform to `POST` JSON to the URL.
8. If the user is in onboarding, make sure webhook ingestion is included in the hourly Working-Hours Sales Automation task unless the user explicitly leaves it on demand. If they want a separate webhook task, it must run hourly or slower.

## What To Say

After creating a webhook, say something like:

"Here is the webhook URL for Meta Ads: `[webhook_url]`. Configure Meta to POST each lead as JSON to that URL. One universal webhook can handle all sources, but this source-specific URL makes attribution and revocation cleaner. The webhook only queues the raw payload in CloseDeals. The scheduled or on-demand webhook processor will check the queue, figure out what each payload represents, create or update the right contacts, companies, opportunities, activities, and tasks, then mark the queue item resolved."

## Ingestion Architecture

Claude should describe the architecture this way:

1. External platforms `POST` JSON to the inbound URL the `create_inbound_token` tool returns.
2. The Worker validates the token, checks account access and rate limits, then inserts the raw payload into `inbound_queue` with status `pending`.
3. The hourly Working-Hours Sales Automation task, a separate hourly webhook task, or an on-demand request calls `get_pending_inbound`.
4. Claude inspects the raw payload and decides what data is present.
5. Claude calls the appropriate CloseDeals tools to create or update contacts, companies, deals/opportunities, activities, and tasks.
6. Claude calls `resolve_inbound_item` with `completed`, `failed`, or `skipped` and includes processing notes plus created record IDs.

## Tool Routing

- Existing tokens: `list_inbound_tokens`
- Create a webhook URL: `create_inbound_token`
- Scheduled or on-demand ingestion: `get_pending_inbound` then `resolve_inbound_item`
- Record creation/update: use the normal CloseDeals tools for contacts, companies, deals, activities, and tasks

## Guardrails

- Never claim the webhook itself parses payloads or creates records. It only stores raw payloads in the database.
- Never claim webhook payloads are fully ingested just because a webhook token exists. The queued payloads become useful only after scheduled or on-demand processing calls `get_pending_inbound` and `resolve_inbound_item`.
- Never expose old full token values unless the tool explicitly returns them. Newly created token values are shown once.
- Do not ask the user to choose between universal and source-specific if they clearly asked for a source-specific webhook. Just create it.
