/**
 * CloseDeals artifact style: the design contract for every deliverable Claude
 * renders from CloseDeals data (call prep, debriefs, morning briefs, account
 * briefs, reports, follow-up drafts and long-form documents).
 *
 * Claude reads it through the get_artifact_style tool, and the tools that
 * produce a deliverable point at it in their output. One stylesheet and one
 * skeleton keep every artifact looking like the same product. Morning brief
 * email delivery is separate and unchanged: send_email still takes simple
 * semantic HTML and wraps it in the branded email shell.
 */

export const ARTIFACT_STYLE_VERSION = "2026-10-13.1";

export const ARTIFACT_KINDS = [
  "call_prep",
  "debrief",
  "morning_brief",
  "account_brief",
  "report",
  "email_drafts",
  "document",
] as const;

export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

const KIND_LABELS: Record<ArtifactKind, string> = {
  call_prep: "call prep",
  debrief: "debrief",
  morning_brief: "morning brief",
  account_brief: "account brief",
  report: "report",
  email_drafts: "set of follow-up drafts",
  document: "document",
};

/** Paste verbatim into the artifact's single <style> tag. */
export const ARTIFACT_STYLESHEET = `@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Space+Mono:wght@400;700&display=swap');
:root{--page:#F5F7FA;--surface:#FFFFFF;--raised:#EEF2F6;--ink:#0F172A;--slate:#475569;--dim:#64748B;--line:#E2E8F0;--accent:#0B8E79;--accent-soft:#E6F5F1;--signal:#B42318;--signal-soft:#FDEEEC;--warm:#A15C07;--warm-soft:#FDF3DC;--sans:'DM Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--mono:'Space Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--page:#0A0F1C;--surface:#111827;--raised:#1A2236;--ink:#E5E7EB;--slate:#9CA3AF;--dim:#6B7280;--line:#243044;--accent:#0FB395;--accent-soft:#0E2A2C;--signal:#F87171;--signal-soft:#2B1A22;--warm:#FBBF24;--warm-soft:#2A2416;color-scheme:dark}}
:root[data-theme="dark"]{--page:#0A0F1C;--surface:#111827;--raised:#1A2236;--ink:#E5E7EB;--slate:#9CA3AF;--dim:#6B7280;--line:#243044;--accent:#0FB395;--accent-soft:#0E2A2C;--signal:#F87171;--signal-soft:#2B1A22;--warm:#FBBF24;--warm-soft:#2A2416;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--ink);font:400 15px/1.6 var(--sans);-webkit-font-smoothing:antialiased}
.cd{max-width:780px;margin:0 auto;padding:28px 16px 40px}
.cd-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-bottom:14px;border-bottom:1px solid var(--line)}
.cd-wm{font:700 15px/1 var(--mono);letter-spacing:-.02em;color:var(--ink)}.cd-wm b{font-weight:700}.cd-wm i{font-style:normal;color:var(--accent)}
.cd-eyebrow{font:700 11px/1.2 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
.cd-title{margin:22px 0 4px;font:700 clamp(26px,5vw,34px)/1.15 var(--sans);letter-spacing:-.02em;text-wrap:balance}
.cd-sub{margin:0;color:var(--slate);font-size:15px}
.cd-chips{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0;padding:0;list-style:none}
.cd-chip{display:inline-flex;align-items:baseline;gap:6px;padding:5px 10px;border:1px solid var(--line);border-radius:999px;background:var(--surface);font:400 12px/1.3 var(--mono);color:var(--ink)}
.cd-chip .k{font:500 11px/1.3 var(--sans);color:var(--dim);text-transform:uppercase;letter-spacing:.06em}
.cd-chip.warn{border-color:var(--signal);background:var(--signal-soft);color:var(--signal)}
.cd-lead{margin:26px 0 8px;padding:20px 22px;border-radius:14px;background:var(--accent-soft);border:1px solid color-mix(in srgb,var(--accent) 40%,transparent)}
.cd-lead .cd-eyebrow{margin-bottom:8px}
.cd-lead h2{margin:0 0 8px;font:700 20px/1.3 var(--sans);letter-spacing:-.01em;text-wrap:balance}
.cd-lead p{margin:0}.cd-lead p+p{margin-top:8px}
.cd-sec{margin:30px 0 0}
.cd-sec>h2{margin:0 0 12px;padding-top:14px;border-top:1px solid var(--line);font:700 18px/1.3 var(--sans);letter-spacing:-.01em;text-wrap:balance}
.cd-sec h3{margin:18px 0 6px;font:600 14px/1.4 var(--sans);color:var(--slate);text-transform:uppercase;letter-spacing:.06em}
.cd-sec p{margin:0 0 10px}
.cd-card{padding:16px 18px;border:1px solid var(--line);border-radius:12px;background:var(--surface)}
.cd-card+.cd-card{margin-top:10px}
.cd-two>.cd-card,.cd-people>.cd-card{margin-top:0}
.cd-card>strong{display:block}.cd-card>p{margin:6px 0 0;color:var(--slate)}.cd-card>.cd-list{margin-top:8px}
.cd-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
.cd-stat{padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--surface)}
.cd-stat .k{display:block;font:500 11px/1.3 var(--sans);text-transform:uppercase;letter-spacing:.07em;color:var(--dim)}
.cd-stat .v{display:block;margin-top:6px;font:700 20px/1.2 var(--mono);letter-spacing:-.02em}
.cd-stat .d{display:block;margin-top:4px;font-size:13px;color:var(--slate)}
.cd-people{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px}
.cd-person h4{margin:0;font:700 16px/1.3 var(--sans)}
.cd-person .role{margin:2px 0 10px;color:var(--slate);font-size:14px}
.cd-badge{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;font:700 10px/1.5 var(--mono);letter-spacing:.08em;text-transform:uppercase;vertical-align:2px;background:var(--raised);color:var(--slate)}
.cd-badge.hot{background:var(--accent-soft);color:var(--accent)}.cd-badge.warm{background:var(--warm-soft);color:var(--warm)}.cd-badge.stale{background:var(--signal-soft);color:var(--signal)}
.cd-list{margin:0;padding:0;list-style:none}
.cd-list li{position:relative;padding:0 0 8px 18px}
.cd-list li::before{content:"";position:absolute;left:2px;top:.62em;width:6px;height:6px;border-radius:2px;background:var(--accent)}
.cd-src{margin-left:4px;font:400 11px/1 var(--mono);color:var(--dim);white-space:nowrap}
.cd-inf{margin-left:4px;padding:1px 6px;border:1px dashed var(--dim);border-radius:6px;font:400 10px/1.4 var(--mono);color:var(--dim);text-transform:uppercase;letter-spacing:.06em;white-space:nowrap}
.cd-quote{margin:0 0 10px;padding:4px 0 4px 14px;border-left:2px solid var(--accent);color:var(--ink);font-style:italic}
.cd-plan{margin:0;padding:0;list-style:none;border-left:2px solid var(--line)}
.cd-plan li{position:relative;display:grid;grid-template-columns:96px 1fr;gap:12px;padding:0 0 14px 16px}
.cd-plan li::before{content:"";position:absolute;left:-6px;top:.45em;width:10px;height:10px;border-radius:50%;background:var(--surface);border:2px solid var(--accent)}
.cd-plan .t{font:700 12px/1.6 var(--mono);color:var(--accent)}
.cd-plan strong{display:block}
.cd-qs{margin:0;padding:0 0 0 22px}.cd-qs li{padding:0 0 8px 4px}.cd-qs li::marker{font:700 12px var(--mono);color:var(--accent)}
.cd-check{margin:0;padding:0;list-style:none}
.cd-check li{position:relative;padding:10px 12px 10px 40px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}
.cd-check li+li{margin-top:8px}
.cd-check li::before{content:"";position:absolute;left:13px;top:13px;width:14px;height:14px;border:2px solid var(--accent);border-radius:4px}
.cd-check li.done::before{background:var(--accent)}
.cd-check .due{float:right;margin-left:10px;font:400 12px/1.6 var(--mono);color:var(--slate)}
.cd-check .due.late{color:var(--signal)}
.cd-warn{padding:18px 20px;border-radius:14px;background:var(--signal-soft);border:1px solid color-mix(in srgb,var(--signal) 40%,transparent)}
.cd-warn>h2{padding-top:0;border-top:0;color:var(--signal)}.cd-warn .cd-eyebrow{color:var(--signal)}
.cd-warn .cd-list li::before{background:var(--signal)}
.cd-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
.cd-msg{border:1px solid var(--line);border-radius:12px;background:var(--surface);overflow:hidden}
.cd-msg .hd{padding:12px 16px;border-bottom:1px solid var(--line);background:var(--raised);font-size:14px}
.cd-msg .hd span{display:block}.cd-msg .hd .k{display:inline-block;width:64px;font:500 11px/1.8 var(--sans);text-transform:uppercase;letter-spacing:.07em;color:var(--dim)}
.cd-msg .bd{padding:16px;white-space:pre-wrap}
.cd-bars{margin:0;padding:0;list-style:none}
.cd-bars li{display:grid;grid-template-columns:minmax(90px,140px) 1fr auto;align-items:center;gap:12px;padding:6px 0}
.cd-bars .lbl{font-size:14px}.cd-bars .val{font:400 13px/1 var(--mono);text-align:right}
.cd-bars .track{height:10px;border-radius:999px;background:var(--raised);overflow:hidden}
.cd-bars .fill{display:block;height:100%;border-radius:999px;background:var(--accent)}
.cd-table{width:100%;border-collapse:collapse;font-size:14px}
.cd-table th{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;font:500 11px/1.3 var(--sans);text-transform:uppercase;letter-spacing:.07em;color:var(--dim)}
.cd-table td{padding:10px;border-bottom:1px solid var(--line);vertical-align:top}
.cd-table .num{font-family:var(--mono);text-align:right;white-space:nowrap}
.cd-scroll{overflow-x:auto}
.mono{font-family:var(--mono);font-size:.92em}
.cd-chip,.cd-stat .v,.cd-plan .t,.cd-check .due,.cd-bars .val,.cd-table .num,.mono{font-variant-numeric:tabular-nums}
.cd-two>*,.cd-people>*,.cd-stats>*{min-width:0}
a{color:var(--accent);text-underline-offset:2px}
.cd-foot{margin-top:36px;padding-top:16px;border-top:1px solid var(--line);color:var(--dim);font-size:13px}
.cd-foot p{margin:0 0 6px}.cd-foot .cd-wm{font-size:12px;color:var(--slate)}
@media (max-width:520px){.cd-plan li{grid-template-columns:1fr;gap:2px}.cd-check .due{float:none;display:block;margin:2px 0 0}}`;

/** Every component once, in the order a call prep uses them. */
export const ARTIFACT_SKELETON = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Maya Chen Call Prep</title>
<style>/* ARTIFACT_STYLESHEET, verbatim */</style>
</head>
<body>
<main class="cd">
  <header class="cd-top">
    <span class="cd-wm"><b>Close</b><i>DEALS</i></span>
    <span class="cd-eyebrow">Call prep · Proposal review</span>
  </header>
  <h1 class="cd-title">Maya Chen, Lumen Freight</h1>
  <p class="cd-sub">Brightline Forecast: proposal walkthrough</p>
  <ul class="cd-chips">
    <li class="cd-chip"><span class="k">Date</span>Wed Oct 14</li>
    <li class="cd-chip"><span class="k">Time</span>2:00 PM PT</li>
    <li class="cd-chip"><span class="k">Value</span>$48,000/yr</li>
    <li class="cd-chip warn"><span class="k">Email</span>Partial</li>
  </ul>

  <section class="cd-lead">
    <div class="cd-eyebrow">The lead finding</div>
    <h2>The CFO joins for the first time, and he wants payback math, not a demo</h2>
    <p>Maya added Daniel Ortiz to the invite yesterday. <span class="cd-src">Email · Oct 12</span></p>
  </section>

  <section class="cd-sec">
    <h2>Where the deal stands</h2>
    <div class="cd-stats">
      <div class="cd-stat"><span class="k">Stage</span><span class="v">Proposal</span><span class="d">12 days in stage</span></div>
      <div class="cd-stat"><span class="k">Value</span><span class="v">$48,000</span><span class="d">Annual, 40 members</span></div>
    </div>
    <h3>Open commitments</h3>
    <div class="cd-two">
      <div class="cd-card"><strong>Theirs</strong><ul class="cd-list"><li>Confirm the member count</li></ul></div>
      <div class="cd-card"><strong>Yours</strong><ul class="cd-list"><li>Send the SOC 2 report</li></ul></div>
    </div>
  </section>

  <section class="cd-sec">
    <h2>Who you're talking to</h2>
    <div class="cd-people">
      <div class="cd-card cd-person">
        <h4>Maya Chen <span class="cd-badge hot">Champion</span></h4>
        <p class="role">VP Revenue Operations</p>
        <ul class="cd-list">
          <li>Ran the pilot herself. <span class="cd-src">Call · Oct 2</span></li>
          <li>Measures this against hiring an analyst. <span class="cd-inf">Inferred</span></li>
        </ul>
      </div>
    </div>
  </section>

  <section class="cd-sec">
    <h2>Risks and likely objections</h2>
    <div class="cd-card"><strong>"Can this start next quarter?"</strong><p>Offer a December start with the contract signed in October.</p></div>
  </section>

  <section class="cd-sec">
    <h2>What they want</h2>
    <p class="cd-quote">"I need a number I can defend to the board." <span class="cd-src">Maya · Call Oct 2</span></p>
  </section>

  <section class="cd-sec">
    <h2>The 30-minute plan</h2>
    <ol class="cd-plan">
      <li><span class="t">00–05</span><div><strong>Reset</strong>Confirm the goal for the call.</div></li>
    </ol>
  </section>

  <section class="cd-sec">
    <h2>The questions</h2>
    <h3>Business case</h3>
    <ol class="cd-qs"><li>What is a 10-point drop in forecast error worth?</li></ol>
    <h3>Timeline</h3>
    <ol class="cd-qs" start="2"><li>What has to be true for a December start?</li></ol>
  </section>

  <section class="cd-sec">
    <h2>Leave the call with</h2>
    <ul class="cd-check">
      <li>A signature review on the calendar <span class="due">by Oct 26</span></li>
      <li class="done">Security questionnaire sent <span class="due">Oct 10</span></li>
      <li>Follow up on pricing <span class="due late">2 days late</span></li>
    </ul>
  </section>

  <section class="cd-sec cd-warn">
    <h2>Do NOT</h2>
    <ul class="cd-list"><li>Demo features to the CFO.</li></ul>
  </section>

  <section class="cd-sec">
    <h2>Pipeline by stage</h2>
    <ul class="cd-bars">
      <li><span class="lbl">Proposal</span><span class="track"><span class="fill" style="width:100%"></span></span><span class="val">$148,000</span></li>
      <li><span class="lbl">Negotiation</span><span class="track"><span class="fill" style="width:41%"></span></span><span class="val">$61,000</span></li>
    </ul>
    <div class="cd-scroll">
      <table class="cd-table">
        <thead><tr><th>Deal</th><th>Stage</th><th class="num">Value</th></tr></thead>
        <tbody><tr><td>Lumen Freight</td><td>Proposal</td><td class="num">$48,000</td></tr></tbody>
      </table>
    </div>
  </section>

  <section class="cd-sec">
    <h2>Follow-up draft</h2>
    <div class="cd-msg">
      <div class="hd"><span><span class="k">To</span>Maya Chen, Lumen Freight</span><span><span class="k">Subject</span>Payback math from today</span></div>
      <div class="bd">Hi Maya,

Thanks for today.</div>
    </div>
  </section>

  <footer class="cd-foot">
    <p>Read for this prep: Google Calendar, Gmail (3 threads, fully read), the Oct 2 call transcript, CloseDeals records. Outlook mail: partial.</p>
    <p><span class="cd-wm"><b>Close</b><i>DEALS</i></span></p>
  </footer>
</main>
</body>
</html>`;

const BASE_GUIDE = `# CloseDeals artifact style

Style version ${ARTIFACT_STYLE_VERSION}. This is the design contract for every CloseDeals deliverable. Follow it every time so every artifact looks like the same product.

## When to render
- A deliverable is an artifact, not chat text: call prep, debriefs, morning briefs, account and contact briefs, reports and pipeline reviews, sets of follow-up drafts, and long-form documents such as an ICP, a sales process or an objection playbook.
- Chat stays for a direct question that a few sentences answer, a one-line confirmation that something was saved, setup and onboarding questions, and anything that asks the user to choose.
- Render after the data calls finish and after any write the deliverable reports on has succeeded. The artifact presents what CloseDeals tools and the user's connectors returned, plus your analysis of it.
- After publishing, say at most two lines in chat: the single most important point and the natural next step. Do not repeat the artifact in chat.
- One artifact per deliverable. When you refine or enrich the same deliverable, update that artifact instead of starting a new one.
- When a meeting starts in under 15 minutes, first send the three must-knows in chat and say the full prep is coming, then render the artifact.
- When the client cannot create artifacts, give the same sections in the same order as markdown in chat.
- Email delivery is separate and unchanged. When a scheduled task or the user asks for a brief by email, send_email still takes simple semantic HTML for the body (headings, paragraphs, lists, links), and CloseDeals wraps it in the branded email shell. Never paste the artifact's HTML or stylesheet into send_email.

## Format
- One self-contained HTML artifact. Put the stylesheet below, verbatim, in a single <style> tag in <head>, with the viewport meta tag from the skeleton. Write no other CSS, except style="width:NN%" on a cd-bars fill.
- No scripts, external images, iframes, or stylesheets beyond the Google Fonts import at the top of the stylesheet. The font stacks fall back to system fonts, so a blocked font still looks intentional.
- Light and dark themes come from prefers-color-scheme through the stylesheet's tokens. Never hard-code a color.
- It must read well on a phone: single column, nothing wider than the screen. Wrap any table in <div class="cd-scroll">.
- Title the artifact in two to four words, such as "Maya Chen Call Prep" or "Morning Brief Oct 13".

## Brand
- Open with the skeleton's header: the CloseDeals wordmark (Close plus DEALS in brand green, monospace) and an eyebrow naming the deliverable. Then the headline (cd-title), an optional sub-line (cd-sub) and the chip row (cd-chips).
- Close with the footer: one line naming what was read (connectors and CloseDeals records, with as-of times) and any source that was partial, unavailable or failed, then the wordmark.
- Accent green is for structure and emphasis. Signal red is only for warnings, landmines, overdue items and stale deals. Warm amber is only for warm or at-risk status badges. Introduce no other colors.
- No emoji anywhere, and no decorative icons. Restraint is part of the brand.

## Components
- cd-lead: the lead card. Its h2 is the finding itself, never a label like "Summary" or "Research".
- cd-sec with an h2: each section, in the order the kind sets. Section titles are plain words that name the content, with no numbering.
- cd-stats with cd-stat (k label, v value, d detail): key figures.
- cd-people with cd-card cd-person and a cd-badge (hot, warm, stale, or plain): one card per person, the badge naming their role in the deal.
- cd-list: bullets. A cd-src after a claim names its source and date ("Call · Oct 2", "Email · Oct 12", "Drive · Oct 9", "CloseDeals"). cd-inf marks an inference.
- cd-quote: the prospect's own words, verbatim, followed by a cd-src.
- cd-plan: a timeline. The .t cell holds minute marks or clock times.
- cd-qs: numbered questions grouped under h3 themes; keep the numbering running across groups with start.
- cd-check: commitments and tasks. .due holds the date, .due.late an overdue one, li.done a finished item.
- cd-warn: the Do NOT or warning section, in signal red.
- cd-two: a side-by-side pair, such as theirs and yours.
- cd-msg: an email draft, with To and Subject in .hd and the body in .bd.
- cd-bars: horizontal bars. Each fill's width is its value as a percent of the largest value.
- cd-table with .num cells: tabular data.
- cd-chip, and cd-chip warn for an unverified or failed source.

## Content rules
- Only what CloseDeals tools or the user's connectors returned, plus your analysis of it. Never invent a figure, quote, date, title or commitment.
- A section with nothing real to say is omitted, never padded. The morning brief is the one exception, and its rules say how.
- Separate observation from inference: an observed claim carries a cd-src, an inference a cd-inf.
- Names of people, companies and deals verbatim. Quotes verbatim.
- Figures, dates, times and counts are in the mono face inside chips, cd-stat values, .t, .due and .num. Elsewhere wrap a figure in span.mono when it helps scanning.
- Times are in the user's time zone with its abbreviation, in the user's clock format (default 2:00 PM PT).
- No email addresses, phone numbers, meeting join links, access tokens or internal record IDs on the page, because an artifact can be shared. Link only to connector-supplied source URLs, never to a URL you built or a relative path.
- Short declarative lines, written for a seller scanning between meetings. A briefing, not a brochure.
- CloseDeals is a sales intelligence layer, never a CRM. Say "members", never "seats".
`;

const KIND_GUIDES: Record<ArtifactKind, string> = {
  call_prep: `## Call prep

Eyebrow: "Call prep · " plus the meeting type (Discovery, Demo, Proposal review, Negotiation, Check-in, Renewal, or what the calendar event makes plain).
Headline: the main external attendee's name and company, verbatim. Sub-line: the calendar event title, verbatim.
Chips: date, start time with time zone, length, deal stage, deal value, and "Context as of" with the time the newest source was read. Add a warn chip for any source that was partial, unavailable or failed.

Sections, in order:
1. Lead card: the single most load-bearing finding for this call, named after the finding, and what to do about it.
2. Where the deal stands: cd-stats for stage (with days in stage), value, target close and last touch. Then "Changed since the last conversation" and "Open commitments" as cd-two, theirs and yours.
3. Who you're talking to: one cd-person per external attendee, with a badge for their role in the deal (Champion, Economic buyer, Decision-maker, Evaluator, Skeptic, User, Copied, New contact), title, background, what they care about, and their history with the user. Colleagues of the user get one line, not a card.
4. What they want: needs and pains in their own words (cd-quote), each sourced.
5. Their company: what stored intelligence and research established, each claim sourced, including recent triggers such as funding, hiring or a leadership change.
6. Risks and likely objections: each one with the response to give.
7. The call plan: cd-plan segments with minute marks that add up to the meeting's actual length. Name the section after the length, such as "The 30-minute plan".
8. The questions: grouped by theme, in the order they should come up.
9. Leave the call with: cd-check of the commitments to secure, such as the next meeting booked, the decision process confirmed, or the champion's next step.
10. Do NOT: cd-warn with the landmines specific to this call.
11. After the call: the follow-through, such as the debrief from the transcript, the recap to send, and what CloseDeals will update.

Verified internal-only meetings get no call prep.`,

  debrief: `## Debrief

Eyebrow: "Debrief · " plus the meeting type.
Headline: the main external attendee's name and company. Sub-line: the meeting title, verbatim.
Chips: date, time, length, current stage, suggested stage when there is one, deal value.

Sections, in order:
1. Lead card: the outcome of the call in one sentence and what it means for the deal.
2. What they told you: cd-quote for the most important verbatim lines, with the transcript timestamp when there is one, then needs, pains and decision criteria.
3. Commitments: cd-two, theirs and yours, each with a date when one was said.
4. Action items: cd-check of the tasks process_meeting_notes created, with due dates.
5. Deal movement: the stage suggestion with its reasoning and confidence, and any value or close-date change the call implies. A stage change stays a suggestion unless it was applied.
6. Buying signals and risks: signals as a cd-list, risks as a cd-warn.
7. Follow-up draft: cd-msg with To (name and company only), Subject and the body exactly as drafted. Say whether it was saved as a draft in the user's mailbox.
8. What CloseDeals saved: one short list, such as meeting notes, tasks, activity and the transcript marked processed.`,

  morning_brief: `## Morning brief

Eyebrow: "Morning brief".
Headline: the weekday and date, such as "Tuesday, October 13". Sub-line: one line on the shape of the day.
Chips: meetings today, tasks due, open pipeline value, and calendar status. Show "Calendar verified" only when calendar_verification.is_complete is true; otherwise show a warn chip, "Calendar not verified".

Sections, in this order. Here every section other than the calendar stays even when it is empty and says "Nothing here".
1. Lead card: the one thing that matters most today.
2. Today: a cd-plan of timed meetings (time in .t, then title, attendees and company, and one line of prep). Internal-only meetings stay listed and counted, with no sales prep. Then overdue tasks and follow-ups due today as cd-check, with .due.late for overdue items. Then unanswered emails tied to opportunities.
3. Tomorrow: the calendar preview and the tasks due.
4. This week: pipeline by stage as cd-bars with values, cold contacts to re-engage, and approaching deadlines.
5. Horizon: deals expected to close this month or this quarter, as a cd-table.
6. Data gaps: a cd-warn, only when a calendar or email source was partial, unavailable or failed, naming the source and what is missing.

Empty-calendar wording follows the morning brief rules exactly. Say "No meetings scheduled today" only when calendar_verification.empty_day_verified is true. Say "No meetings scheduled tomorrow" only when calendar_verification.is_complete is true and the query returned no events for tomorrow. Otherwise say "Calendar not verified". Those sentences use the literal words today and tomorrow, never a weekday name or a date.

When the brief is also emailed, send_email still takes the brief body as simple semantic HTML plus the exact calendar_verification. The artifact never replaces or feeds the email.`,

  account_brief: `## Account brief

Eyebrow: "Account brief" for a company, "Contact brief" for a person.
Headline: the name, verbatim. Sub-line: title and company for a person, industry and size for a company.
Chips: deal stage, deal value, last touch, and the briefing's age (such as "Briefing 3 days old"), as a warn chip when it is_expired.

Sections, in order:
1. Lead card: the most actionable point.
2. Relationship: cd-stats for first touch, last touch, open deals and days in pipeline, then the last five interactions as a cd-plan with dates in .t.
3. Deals: a cd-table of open deals (name, stage, value, close date).
4. Fit and pains: fit against each of the user's products and the likely pain points, each sourced.
5. Likely objections: each with its rebuttal.
6. Intelligence: funding, hiring, tech stack, news and leadership changes, each sourced and dated.
7. Open loops: cd-check of what each side owes.
8. Next best move: one or two lines.`,

  report: `## Report

Eyebrow: the report type, such as "Pipeline report", "Activity report", "Win/loss review", "Stale deals" or "Team report".
Headline: the report title, or the question it answers. Sub-line: the date range and product filter.
Chips: date range, generated at, product, deal count.

Sections, in order:
1. Headline metrics: a cd-stats row with only the metrics the report returned, such as open pipeline, weighted value, win rate with its period, deals won and average cycle.
2. Lead card: the most important finding in the numbers.
3. Breakdown: cd-bars by stage or category, then a cd-table for detail. A team report adds one row per member.
4. What moved: deals won, lost, advanced or added in the period.
5. Slipping: stale or at-risk deals in a cd-warn, with days since last touch.
6. What to do next: two to four recommendations, each tied to a named deal or number.

Never link the report's export_urls; they are relative app paths that break inside an artifact. Interactive pipeline exploration stays with show_pipeline_dashboard.`,

  email_drafts: `## Follow-up drafts

Eyebrow: "Follow-up drafts", or "Reply drafts" for replies.
Headline: what is ready, such as "3 follow-ups ready to review". Sub-line: where they went, such as saved as drafts in Gmail, or not saved yet.
Chips: drafts, saved to mailbox, sent.

For each draft, most urgent first: an h3 with the person and company, one context line with a cd-src (why now, and the last touch), then a cd-msg with To (name and company only), Subject and the body exactly as written. Say whether it was saved as a mailbox draft or sent.

A single short draft the user asked for in passing can stay in chat.`,

  document: `## Document

For an ICP, a sales process, an objection playbook, a pitch, a win/loss analysis, email templates, a battle card, or any other long-form deliverable.

Eyebrow: the document type. Headline: its title. Sub-line: the product or business it covers.
Chips: product, date, and status ("Draft" until the user confirms it and it is saved with update_company_hub, then "Saved").

Sections: a lead card with the core idea in two or three lines, then the sections that fit the document. Use cd-table for criteria and stages, cd-list for rules, cd-two for contrasts (do and don't, a fit and not a fit), and cd-warn for disqualifiers and landmines.`,
};

export function isArtifactKind(value: string): value is ArtifactKind {
  return (ARTIFACT_KINDS as readonly string[]).includes(value);
}

/** The full contract for one kind, as markdown Claude can follow directly. */
export function buildArtifactStyleGuide(kind: ArtifactKind): string {
  return [
    BASE_GUIDE,
    KIND_GUIDES[kind],
    "## Stylesheet\n\nPaste this verbatim into the artifact's single <style> tag.\n\n```css\n" + ARTIFACT_STYLESHEET + "\n```",
    "## Skeleton\n\nEvery component once. Keep the header, section and footer markup; fill it with this deliverable's content and leave out components it does not need.\n\n```html\n" + ARTIFACT_SKELETON + "\n```",
  ].join("\n\n");
}

/**
 * One line appended to a deliverable tool's output, so Claude renders it as a
 * CloseDeals artifact even when the session never read the server
 * instructions.
 */
export function artifactPresentationNote(kind: ArtifactKind): string {
  return (
    `Presentation: show this ${KIND_LABELS[kind]} to the user as a CloseDeals artifact, not chat text. ` +
    `Call get_artifact_style with kind "${kind}" and follow it exactly. ` +
    `If the user only asked a direct question, answer it in chat in a few sentences instead. ` +
    `If it feeds a larger deliverable you are already building, such as a call prep, use it inside that one artifact.`
  );
}
