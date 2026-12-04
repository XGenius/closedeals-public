/**
 * The account-brief skill, served over MCP as skill://closedeals/account-brief/.
 * Model-facing workflow; the visual contract stays in get_artifact_style and
 * the freshness rules stay in get_briefing and store_briefing.
 */
export const ACCOUNT_BRIEF_SKILL_FILES: Record<string, string> = {
  "SKILL.md": `---
name: account-brief
description: Brief the user on one company or one person from everything CloseDeals and their connectors hold. Use when they ask what we know about an account, a prospect or a contact, ask to research or get up to speed on one, or want the history with someone outside a specific meeting.
---

# Account brief

Everything worth knowing about one company or one person, on one page: where the relationship stands, what they want, what is open on both sides and the next best move. For an upcoming meeting use the call-prep skill instead; it builds on the same briefing and adds the call plan.

## 1. Find who this is about

- Call search with the name, email or domain to find the contact and the company. When two records could match, ask which one in a single line.
- Call get_company_hub once for the user's products, ICP, sales_process and connector_expectations. With several businesses, work out which product_key this account belongs to.
- A quick factual question, such as a title, the last touch or a deal value, gets a short chat answer. Build the full brief when the user asks what you know, asks to research the account, or the answer needs more than a few sentences.

## 2. Check the cached briefing

Call get_briefing for the contact and for their company.

- Found and not is_expired: use it, and add only what changed since it was generated.
- Missing or is_expired: gather as below, then save it with store_briefing before you render.

## 3. Gather

Run these in parallel where you can. Track every source as complete, partial, unavailable or failed, and never present a partial read as "no history".

- People: get_contact_profiles for the contact, or by company name for everyone known at the company.
- Deals: get_deal_context for each open deal, for stage, days in stage, value, close date, open tasks and commitments.
- History: get_activity_timeline for calls, emails and stage changes.
- Stored intelligence: get_contact_intelligence for the person and enrich_company for the company.
- Email: search every expected mail connector for threads with the person and the company domain over the last 90 days, and read the most recent threads in full. Note what they asked for and what each side promised.
- Documents: search with entity_types document_chunks for proposals, pricing or a mutual plan tied to the company.
- Research: when stored intelligence is thin or old and you have web search, check the company's site and recent news such as funding, hiring, leadership changes and launches. Date every fact.

## 4. Think before you write

- What does this account want, in their own words?
- How well do they fit the ICP for the product in play, and which criteria do they miss?
- Where does the deal really stand against the user's own sales_process, whatever stage is recorded?
- What does each side owe the other, and is anything overdue?
- Who decides, who influences, and who has never been spoken to?
- What is the one move that advances this account now?

Separate what a source shows from what you infer, and mark the inference.

## 5. Render

Call get_artifact_style with kind account_brief and follow it exactly. Lead with the most actionable point and show how old the briefing is. After publishing, say at most two lines in chat.

## 6. Save what you learned

- store_briefing for each briefing you built or refreshed. Choose expires_in_days from how active the account is, as the tool describes.
- store_intelligence for durable new facts from research or email, such as a funding round, a new decision-maker or a tech stack detail.
- Do not create tasks or change a deal stage from a brief. Offer the next step in chat instead, such as drafting the follow-up or prepping the next call.
`,
};
