/**
 * The pipeline-review skill, served over MCP as skill://closedeals/pipeline-review/.
 * Model-facing workflow; the visual contract stays in get_artifact_style.
 */
export const PIPELINE_REVIEW_SKILL_FILES: Record<string, string> = {
  "SKILL.md": `---
name: pipeline-review
description: Review the user's or their team's sales pipeline and report on it. Use when they ask how the pipeline looks, what is slipping or stalled, what will close this month or quarter, for a forecast, a weekly review, a win/loss review, an activity or revenue report, or a team report.
---

# Pipeline review

Numbers tell the user where the pipeline is. The review tells them which deals to act on this week and why. Every recommendation names a deal or a number.

## 1. Scope it

- Call get_company_hub. With several businesses, decide whether the user means one product_key or all of them, and pass product_key to every tool that takes one.
- Pick the period from what was asked: this week, this month, this quarter. generate_report covers the last 30 days unless you pass date_range_start and date_range_end.
- A single number, such as open pipeline value or deals in one stage, gets a short chat answer from get_pipeline_summary. When the user wants to click through deals themselves, use show_pipeline_dashboard. Build the review for everything else.

## 2. Gather

Run these in parallel.

- get_pipeline_summary for open deals by stage.
- generate_report with type pipeline for win rate, movement and stale deals in the period. Add type activity when the question is about effort or engagement, type contacts for list growth and cold contacts, type revenue when Stripe is connected, and type custom with custom_query for anything else.
- detect_stale_items for deals and contacts that have gone quiet past the user's thresholds.
- search_tasks with an empty query and status pending for overdue commitments.
- get_deal_context for the three to five deals that matter most: the largest, the closest to closing and the most at risk.

## 3. Think before you write

- Which deals are real this period? Judge each against the user's own sales_process: a named decision-maker, an agreed next step with a date, and activity inside the stale threshold.
- What moved since the last review, and what did not move that should have?
- Where does the pipeline leak: which stage holds deals the longest, and where are they lost?
- Is there enough early-stage pipeline to cover the later stages three months out?
- Which two to four actions this week change the outcome the most?

When a figure was not returned by a tool, do not estimate it. Leave it out or say it is not tracked.

## 4. Render

Call get_artifact_style with kind report and follow it exactly. Show only the metrics the tools returned. Never link export_urls. After publishing, say at most two lines in chat: the finding that matters most and the first action.

## 5. Afterwards

A review changes nothing by itself. When the user agrees to an action, do it then: create_task for a follow-up, update_deal_stage or close_deal for a deal they confirm has moved, the follow-ups skill for drafts to quiet prospects, or the call-prep skill for the next meeting.
`,
};
