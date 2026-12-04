/**
 * The sales-playbook skill, served over MCP as skill://closedeals/sales-playbook/.
 * Model-facing workflow; the visual contract stays in get_artifact_style.
 */
export const SALES_PLAYBOOK_SKILL_FILES: Record<string, string> = {
  "SKILL.md": `---
name: sales-playbook
description: Write or revise the user's sales playbook documents from their real deals and calls, such as an ideal customer profile, a sales process, an objection playbook, a battle card, a pitch, email templates or a win/loss analysis. Use when they ask to build, update or review one of these.
---

# Sales playbook

A playbook is worth reading only when it comes from what happened in the user's own deals. Build it from their won and lost deals, their calls and their emails, and mark anything that is general advice as general advice.

## 1. Start from what is saved

Call get_company_hub. It holds the current company overview, products, ICP, sales_process, tone preferences and voice profile. With several businesses, ICP and sales_process are keyed by product_key, so settle which product the document covers before writing.

Revise what exists. Do not start from a blank page when a version is saved.

## 2. Gather the evidence

- Outcomes: generate_report with type pipeline over a period long enough to hold closed deals, for win rate and where deals are lost.
- Deals: get_deal_context for recent won and lost deals, for the reason each closed and how long each stage took.
- Calls and emails: get_activity_timeline for those deals, and search for the objections, questions and phrases prospects used. Keep their own words.
- Documents: search with entity_types document_chunks for existing pitches, pricing and proposals.
- Stored intelligence: search_intelligence for patterns across accounts, such as the funding stage, team size or tech stack the won deals share.

When there are fewer than five closed deals, say so in the document and treat its conclusions as a first draft to test.

## 3. Write it

- Ideal customer profile: who buys, who does not, the trigger that makes them look, the titles involved, and disqualifiers. Ground each criterion in a deal.
- Sales process: stages with a plain entry and exit rule for each, the evidence that a deal belongs in the stage, and the usual time spent there. Keep the stage names the user already uses.
- Objection playbook: each objection in the prospect's words, what is behind it, the response that worked, and the deal it came from.
- Battle card: where the user wins and loses against one named alternative, with proof.
- Win/loss analysis: the pattern across won deals, the pattern across lost ones, and what to change.
- Pitch or email templates: written in the user's voice profile, short, with one next step.

## 4. Render

Call get_artifact_style with kind document and follow it exactly. The status chip reads "Draft" until the user confirms it.

## 5. Save it

Ask once, in one line, whether to save it.

- An ICP or a sales process: update_company_hub with section icp or sales_process, keyed by product_key when the account has several businesses. Send the whole section, since other skills read it on every call prep, debrief and review.
- Any other document: upload_document with the text and a clear filename, so later preps and drafts can find it.

Then republish the artifact with the status chip set to "Saved".
`,
};
