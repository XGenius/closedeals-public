/**
 * The inbound-leads skill, served over MCP as skill://closedeals/inbound-leads/.
 * Model-facing workflow for the universal inbound queue (webhooks from ad
 * platforms, forms and lead tools).
 */
export const INBOUND_LEADS_SKILL_FILES: Record<string, string> = {
  "SKILL.md": `---
name: inbound-leads
description: Connect lead sources to CloseDeals by webhook and work the leads that arrive. Use when the user wants leads from ads, forms, Zapier, Make or another tool sent into CloseDeals, asks for a webhook URL, asks about new or pending inbound leads, or a scheduled run processes the inbound queue.
---

# Inbound leads

Anything that can send a webhook can feed CloseDeals: ad platforms, forms, scheduling tools and automation tools. Each payload waits in a queue until Claude reads it, works out who the lead is and what they want, and saves it.

## Connecting a source

1. Call list_inbound_tokens to see what exists. Reuse a token for a source that already has one.
2. Otherwise call create_inbound_token with a label naming the source, such as "Facebook Ads" or "Website contact form". A separate token per source keeps attribution clean and lets one source be revoked alone.
3. Give the user the webhook URL and tell them where it goes in that tool. The full URL is shown once, so have them paste it straight away. The URL is the only credential: never repeat it in a later message, an artifact or an email.
4. Have them send a test lead, then run the queue below to confirm it arrived.
5. To turn a source off, call revoke_inbound_token.

## Working the queue

1. Call get_company_hub for the user's products, ICP and sales_process. With several businesses, each lead needs a product_key.
2. Call get_pending_inbound. It claims the items it returns, so every item it hands you must end with resolve_inbound_item in the same run.
3. For each item, read the raw payload and work out who this is: name, email, company, what they asked for, and the source and campaign.
   - Call search by email, then by name and company, to see whether they are already known.
   - upsert_company, then upsert_contact, updating the existing records when they are known.
   - Judge fit against the ICP. When the lead is a plausible buyer, upsert_deal at the first stage of the right product's sales_process, tagged with its product_key and the source.
   - log_activity with what they submitted, in their own words.
   - create_task for the first response when one is needed, due today for anyone who asked to talk.
4. Call resolve_inbound_item for each one: completed with records_created listing what you saved, skipped for spam, tests and duplicates with the reason in processing_notes, or failed with the error when something broke. Failed items are offered again on a later run.

Never invent a field the payload does not hold. A lead with no email or phone is still saved, with what is known.

## Reporting

In chat, give one line per new lead that fits: who, from where, what they want and the first step. Count the rest. Offer to draft the first reply for the best ones. On a scheduled run, stay silent when the queue was empty.
`,
};
