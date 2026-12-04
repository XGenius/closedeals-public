/**
 * HTML + plain-text renderer for the morning brief email.
 *
 * Takes the output of `generateMorningBrief` and produces:
 *   - an email-client-friendly HTML table layout, and
 *   - a plain-text fallback.
 *
 * Keep this intentionally small: no frameworks, just string templating.
 * Email clients are unforgiving, so we stick to `<table>` layout with
 * inline styles and mono fonts that degrade gracefully.
 *
 */

import { ElementType, parseDocument } from "htmlparser2";

// ---------------------------------------------------------------------------
// Types: only what we read off the brief object.
// ---------------------------------------------------------------------------

interface BriefItem {
  type?: string;
  title?: string;
  subtitle?: string;
  action?: string;
  urgency?: "high" | "normal" | "low";
  metadata?: Record<string, unknown>;
}

interface PipelineDeal {
  id?: string;
  name?: string | null;
  stage?: string | null;
  value?: number | string | null;
  days_stale?: number;
  product_key?: string | null;
}

interface PipelineSummary {
  weighted_value?: number;
  total_value?: number;
  open_deal_count?: number;
  win_rate?: number;
  top_active_deals?: PipelineDeal[];
  stale_deals?: PipelineDeal[];
}

interface StageChangeRow {
  deal_name?: string | null;
  old_stage?: string | null;
  new_stage?: string | null;
}

interface RecentActivityRow {
  type?: string | null;
  subject?: string | null;
  sentiment?: string | null;
  sentiment_score?: number | null;
  direction?: string | null;
  occurred_at?: string | Date | null;
}

interface CalendarEventRow {
  title?: string;
  start?: string;
  end?: string;
  location?: string;
}

interface RecentEmailRow {
  from?: string;
  subject?: string;
  date?: string;
  body_preview?: string | null;
  is_unread?: boolean;
}

export interface RenderOptions {
  dateLabel: string;
  recipientEmail: string;
}

export interface BrandedCoworkMorningBriefOptions {
  subject: string;
  htmlBody: string;
  textBody?: string;
  recipientEmail: string;
  dateLabel?: string;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function renderBriefEmail(
  brief: Record<string, unknown>,
  opts: RenderOptions,
): { html: string; text: string } {
  return {
    html: renderHtml(brief, opts),
    text: renderText(brief, opts),
  };
}

/**
 * Wrap the rich Cowork-generated morning brief body in the same
 * CloseDeals-owned email shell used by automated brief delivery.
 *
 * Cowork is still responsible for synthesis, but the Worker owns the
 * customer-visible brand frame so a plain generated HTML body cannot be
 * sent as an unbranded email.
 */
export function renderBrandedCoworkMorningBriefEmail(
  opts: BrandedCoworkMorningBriefOptions,
): { html: string; text: string } {
  const dateLabel = opts.dateLabel ?? formatFallbackDateLabel();
  const bodyHtml = sanitizeGeneratedHtmlBody(opts.htmlBody);
  const textBody = opts.textBody?.trim() || htmlToPlainText(opts.htmlBody);

  return {
    html: renderBrandedMorningBriefShell({
      subject: opts.subject,
      dateLabel,
      recipientEmail: opts.recipientEmail,
      bodyHtml,
    }),
    text: [
      `CLOSEDEALS MORNING BRIEF - ${dateLabel}`,
      "",
      textBody,
      "",
      "---",
      `Sent by CloseDeals to ${opts.recipientEmail}`,
    ]
      .filter((line, index, lines) => line.length > 0 || lines[index - 1] !== "")
      .join("\n"),
  };
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

const COLOR_BG = "#0A0F1C";
const COLOR_CARD = "#111827";
const COLOR_BORDER = "rgba(255,255,255,0.08)";
const COLOR_TEXT = "#E5E7EB";
const COLOR_DIM = "#9CA3AF";
const COLOR_MUTED = "#6B7280";
const COLOR_ACCENT = "#0fb395";
const COLOR_RED = "#EF4444";
const COLOR_AMBER = "#FBBF24";
const FONT_BODY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'DM Sans', sans-serif";
const FONT_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";

function escapeHtml(text: unknown): string {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

function formatFallbackDateLabel(now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(now);
  } catch {
    return now.toDateString();
  }
}

const GENERATED_BODY_ALLOWED_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "hr",
  "i",
  "li",
  "ol",
  "p",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

const GENERATED_BODY_VOID_TAGS = new Set(["br", "hr"]);

// These elements are not merely unstyled: their contents must not reach the
// message. Keeping this separate from the allowlist means an unsupported
// presentational tag loses only its tag, while active/hidden content disappears.
const GENERATED_BODY_DROP_WITH_CONTENT_TAGS = new Set([
  "applet",
  "audio",
  "canvas",
  "embed",
  "form",
  "head",
  "iframe",
  "math",
  "noscript",
  "object",
  "script",
  "style",
  "svg",
  "template",
  "title",
  "video",
]);

const GENERATED_BODY_TAG_STYLES: Record<string, string> = {
  a: `color:${COLOR_ACCENT};text-decoration:underline;`,
  b: "color:#FFFFFF;font-weight:700;",
  blockquote: `color:${COLOR_DIM};margin:16px 0;padding-left:16px;border-left:3px solid ${COLOR_ACCENT};`,
  div: `color:${COLOR_TEXT};`,
  em: `color:${COLOR_TEXT};font-style:italic;`,
  h1: "color:#FFFFFF;font-size:24px;line-height:1.25;margin:0 0 16px;",
  h2: "color:#FFFFFF;font-size:20px;line-height:1.3;margin:20px 0 10px;",
  h3: "color:#FFFFFF;font-size:17px;line-height:1.35;margin:18px 0 8px;",
  h4: `color:${COLOR_TEXT};font-size:15px;line-height:1.4;margin:16px 0 8px;`,
  hr: `border:0;border-top:1px solid ${COLOR_BORDER};margin:20px 0;`,
  i: `color:${COLOR_TEXT};font-style:italic;`,
  li: `color:${COLOR_TEXT};margin:0 0 6px;`,
  ol: `color:${COLOR_TEXT};padding-left:24px;margin:12px 0;`,
  p: `color:${COLOR_TEXT};margin:0 0 12px;`,
  span: `color:${COLOR_TEXT};`,
  strong: "color:#FFFFFF;font-weight:700;",
  table: `color:${COLOR_TEXT};width:100%;border-collapse:collapse;`,
  td: `color:${COLOR_TEXT};padding:6px 8px;vertical-align:top;`,
  th: "color:#FFFFFF;padding:6px 8px;text-align:left;vertical-align:top;",
  u: `color:${COLOR_TEXT};text-decoration:underline;`,
  ul: `color:${COLOR_TEXT};padding-left:24px;margin:12px 0;`,
};

function safeGeneratedHref(value: string): string {
  // htmlparser2 decodes character references before exposing attributes. Strip
  // control/spacing characters so an encoded scheme cannot evade this allowlist.
  const normalized = value.replace(/[\u0000-\u0020\u007f]+/g, "");
  return /^(?:https?:\/\/|mailto:|#)/i.test(normalized) ? normalized : "#";
}

function renderSanitizedOpeningTag(
  tagName: string,
  attributes: Record<string, string>,
): string {
  const style = GENERATED_BODY_TAG_STYLES[tagName];
  const styleAttribute = style ? ` style="${style}"` : "";
  const hrefAttribute =
    tagName === "a" && attributes.href
      ? ` href="${escapeHtml(safeGeneratedHref(attributes.href))}"`
      : "";
  const tableCellAttributes =
    tagName === "td" || tagName === "th"
      ? ["colspan", "rowspan"]
          .flatMap((name) =>
            /^(?:[1-9]|[1-9]\d|100)$/.test(attributes[name] ?? "")
              ? [` ${name}="${attributes[name]}"`]
              : [],
          )
          .join("")
      : "";
  const scopeAttribute =
    tagName === "th" && /^(?:col|row|colgroup|rowgroup)$/.test(attributes.scope ?? "")
      ? ` scope="${attributes.scope}"`
      : "";
  return `<${tagName}${hrefAttribute}${tableCellAttributes}${scopeAttribute}${styleAttribute}>`;
}

type ParsedHtmlNode = ReturnType<typeof parseDocument>["children"][number];

function renderSanitizedNodes(nodes: ParsedHtmlNode[]): string {
  return nodes
    .map((node): string => {
      if (node.type === ElementType.Text) return escapeHtml(node.data);
      if (node.type === ElementType.Root || node.type === ElementType.CDATA) {
        return renderSanitizedNodes(node.children);
      }
      if (
        node.type !== ElementType.Tag &&
        node.type !== ElementType.Script &&
        node.type !== ElementType.Style
      ) {
        return "";
      }

      const tagName = node.name.toLowerCase();
      if (GENERATED_BODY_DROP_WITH_CONTENT_TAGS.has(tagName)) return "";

      const children = renderSanitizedNodes(node.children);
      if (!GENERATED_BODY_ALLOWED_TAGS.has(tagName)) return children;

      const openingTag = renderSanitizedOpeningTag(tagName, node.attribs);
      return GENERATED_BODY_VOID_TAGS.has(tagName)
        ? openingTag
        : `${openingTag}${children}</${tagName}>`;
    })
    .join("");
}

function sanitizeGeneratedHtmlBody(html: string): string {
  const sanitized = renderSanitizedNodes(parseDocument(html).children).trim();
  return sanitized || `<p style="${GENERATED_BODY_TAG_STYLES.p}">No brief content was provided.</p>`;
}

function htmlToPlainText(html: string): string {
  return sanitizeGeneratedHtmlBody(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/(?:h1|h2|h3|h4|h5|h6)>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "- ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function renderBrandedMorningBriefShell(opts: {
  subject: string;
  dateLabel: string;
  recipientEmail: string;
  bodyHtml: string;
}): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(opts.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR_BG};font-family:${FONT_BODY};color:${COLOR_TEXT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_BG};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;">
        <tr>
          <td style="padding:0 0 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:middle;font-family:${FONT_MONO};font-size:22px;font-weight:800;letter-spacing:-0.04em;color:#FFFFFF;">
                  Close<span style="color:${COLOR_ACCENT};">Deals</span>
                </td>
                <td align="right" style="vertical-align:middle;font-family:${FONT_MONO};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${COLOR_MUTED};">
                  Morning Brief
                </td>
              </tr>
            </table>
            <div style="margin-top:16px;height:1px;background:${COLOR_BORDER};"></div>
          </td>
        </tr>
        <tr>
          <td style="padding:0 0 20px;">
            <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_ACCENT};margin:0 0 8px;">${escapeHtml(opts.dateLabel)}</p>
            <h1 style="font-family:${FONT_BODY};font-size:28px;font-weight:900;color:#FFFFFF;margin:0;letter-spacing:-0.02em;line-height:1.15;">Daily Brief</h1>
          </td>
        </tr>
        <tr>
          <td style="background:${COLOR_CARD};border:1px solid ${COLOR_BORDER};border-radius:14px;padding:24px;font-family:${FONT_BODY};font-size:15px;line-height:1.55;color:${COLOR_TEXT};">
            ${opts.bodyHtml}
          </td>
        </tr>
        <tr>
          <td style="padding:18px 0 0;border-top:1px solid ${COLOR_BORDER};font-family:${FONT_MONO};font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:${COLOR_MUTED};">
            Sent by CloseDeals to ${escapeHtml(opts.recipientEmail)}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function formatCurrency(value: number | string | null | undefined): string {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  if (!isFinite(n)) return "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

function renderHtml(brief: Record<string, unknown>, opts: RenderOptions): string {
  const summary = String(brief.summary ?? "");
  const pipeline = (brief.pipeline ?? {}) as PipelineSummary;
  const meetings = (brief.todays_meetings ?? []) as BriefItem[];
  const openTasks = (brief.open_tasks ?? []) as BriefItem[];
  const stageChanges = (brief.stage_changes ?? []) as StageChangeRow[];
  const recentActivity = (brief.recent_activity ?? []) as RecentActivityRow[];
  const calendarEvents = (brief.calendar_events ?? []) as CalendarEventRow[];
  const recentEmails = (brief.recent_emails ?? []) as RecentEmailRow[];

  const sections: string[] = [];

  sections.push(renderHeaderSection(opts.dateLabel, summary));
  sections.push(renderPipelineSection(pipeline));

  if (meetings.length > 0) {
    sections.push(renderListSection("Today's meetings", meetings));
  }
  if (openTasks.length > 0) {
    sections.push(renderListSection("Open tasks", openTasks));
  }
  if (stageChanges.length > 0) {
    sections.push(renderStageChangesSection(stageChanges));
  }
  if (recentActivity.length > 0) {
    sections.push(renderRecentActivitySection(recentActivity));
  }
  if (calendarEvents.length > 0) {
    sections.push(renderCalendarSection(calendarEvents));
  }
  if (recentEmails.length > 0) {
    sections.push(renderRecentEmailsSection(recentEmails));
  }

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Morning brief</title>
</head>
<body style="margin:0;padding:0;background:${COLOR_BG};font-family:${FONT_BODY};color:${COLOR_TEXT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_BG};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        ${sections.join("\n")}
        <tr>
          <td style="padding:16px 0 0;border-top:1px solid ${COLOR_BORDER};font-family:${FONT_MONO};font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:${COLOR_MUTED};">
            CloseDeals &middot; sent to ${escapeHtml(opts.recipientEmail)}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function renderHeaderSection(dateLabel: string, summary: string): string {
  return `<tr>
    <td style="padding:0 0 24px;">
      <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_ACCENT};margin:0 0 6px;">${escapeHtml(dateLabel)}</p>
      <h1 style="font-family:${FONT_BODY};font-size:24px;font-weight:800;color:#FFFFFF;margin:0 0 12px;letter-spacing:-0.01em;line-height:1.2;">Your morning brief</h1>
      <p style="font-family:${FONT_BODY};font-size:15px;line-height:1.5;color:${COLOR_TEXT};margin:0;">${escapeHtml(summary)}</p>
    </td>
  </tr>`;
}

function renderPipelineSection(pipeline: PipelineSummary): string {
  const weighted = formatCurrency(pipeline.weighted_value ?? 0);
  const total = formatCurrency(pipeline.total_value ?? 0);
  const winRate = `${Math.round(pipeline.win_rate ?? 0)}%`;
  const openCount = String(pipeline.open_deal_count ?? 0);

  const statRow = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;">
    <tr>
      ${renderStatCell("Weighted", weighted)}
      ${renderStatCell("Open pipeline", total)}
      ${renderStatCell("Open deals", openCount)}
      ${renderStatCell("Win rate", winRate)}
    </tr>
  </table>`;

  const topDeals = pipeline.top_active_deals ?? [];
  const topDealsHtml =
    topDeals.length > 0
      ? `<p style="font-family:${FONT_MONO};font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:${COLOR_DIM};margin:16px 0 8px;">Top active deals</p>
         <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
         ${topDeals
           .map(
             (d) => `<tr>
             <td style="padding:4px 0;font-family:${FONT_BODY};font-size:14px;color:${COLOR_TEXT};">${escapeHtml(d.name ?? "Unnamed deal")}</td>
             <td align="right" style="padding:4px 0;font-family:${FONT_MONO};font-size:12px;color:${COLOR_DIM};">${escapeHtml(d.stage ?? "")}</td>
             <td align="right" style="padding:4px 0 4px 12px;font-family:${FONT_MONO};font-size:13px;color:${COLOR_ACCENT};">${escapeHtml(formatCurrency(d.value ?? 0))}</td>
           </tr>`,
           )
           .join("")}
         </table>`
      : "";

  const staleDeals = pipeline.stale_deals ?? [];
  const staleHtml =
    staleDeals.length > 0
      ? `<p style="font-family:${FONT_MONO};font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:${COLOR_DIM};margin:16px 0 8px;">Stale deals</p>
         <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
         ${staleDeals
           .map(
             (d) => `<tr>
             <td style="padding:4px 0;font-family:${FONT_BODY};font-size:14px;color:${COLOR_RED};">${escapeHtml(d.name ?? "Unnamed deal")}</td>
             <td align="right" style="padding:4px 0;font-family:${FONT_MONO};font-size:12px;color:${COLOR_DIM};">${escapeHtml(d.stage ?? "")}</td>
             <td align="right" style="padding:4px 0 4px 12px;font-family:${FONT_MONO};font-size:12px;color:${COLOR_RED};">${d.days_stale ?? 0}d stale</td>
           </tr>`,
           )
           .join("")}
         </table>`
      : "";

  return `<tr>
    <td style="padding:0 0 20px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_CARD};border:1px solid ${COLOR_BORDER};border-radius:12px;">
        <tr>
          <td style="padding:20px 24px;">
            <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_DIM};margin:0;">Pipeline</p>
            ${statRow}
            ${topDealsHtml}
            ${staleHtml}
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}

function renderStatCell(label: string, value: string): string {
  return `<td align="left" style="padding:0 8px 0 0;font-family:${FONT_BODY};">
    <p style="font-family:${FONT_MONO};font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:${COLOR_DIM};margin:0;">${escapeHtml(label)}</p>
    <p style="font-family:${FONT_BODY};font-size:18px;font-weight:700;color:#FFFFFF;margin:4px 0 0;">${escapeHtml(value)}</p>
  </td>`;
}

function renderListSection(title: string, items: BriefItem[]): string {
  const rows = items
    .map((item) => {
      const urgencyColor =
        item.urgency === "high"
          ? COLOR_RED
          : item.urgency === "low"
            ? COLOR_MUTED
            : COLOR_AMBER;
      return `<tr>
      <td style="padding:12px 16px;border-bottom:1px solid ${COLOR_BORDER};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="font-family:${FONT_BODY};font-size:14px;font-weight:600;color:${COLOR_TEXT};">${escapeHtml(item.title ?? "")}</td>
            <td align="right" style="font-family:${FONT_MONO};font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:${urgencyColor};">${escapeHtml(item.urgency ?? "")}</td>
          </tr>
          ${
            item.subtitle
              ? `<tr><td colspan="2" style="font-family:${FONT_BODY};font-size:13px;color:${COLOR_DIM};padding-top:4px;">${escapeHtml(item.subtitle)}</td></tr>`
              : ""
          }
        </table>
      </td>
    </tr>`;
    })
    .join("");

  return `<tr>
    <td style="padding:0 0 20px;">
      <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_DIM};margin:0 0 8px;">${escapeHtml(title)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_CARD};border:1px solid ${COLOR_BORDER};border-radius:12px;overflow:hidden;">
        ${rows}
      </table>
    </td>
  </tr>`;
}

function renderStageChangesSection(changes: StageChangeRow[]): string {
  const rows = changes
    .map(
      (c) => `<tr>
    <td style="padding:10px 16px;border-bottom:1px solid ${COLOR_BORDER};font-family:${FONT_BODY};font-size:14px;color:${COLOR_TEXT};">
      ${escapeHtml(c.deal_name ?? "Unknown deal")}
      <span style="color:${COLOR_DIM};font-family:${FONT_MONO};font-size:12px;"> &middot; ${escapeHtml(c.old_stage ?? "?")} &rarr; ${escapeHtml(c.new_stage ?? "?")}</span>
    </td>
  </tr>`,
    )
    .join("");

  return `<tr>
    <td style="padding:0 0 20px;">
      <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_DIM};margin:0 0 8px;">Recent stage changes</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_CARD};border:1px solid ${COLOR_BORDER};border-radius:12px;overflow:hidden;">
        ${rows}
      </table>
    </td>
  </tr>`;
}

function renderRecentActivitySection(rows: RecentActivityRow[]): string {
  const body = rows
    .slice(0, 10)
    .map((a) => {
      const sentiment = a.sentiment ? ` &middot; ${escapeHtml(a.sentiment)}` : "";
      const subject = a.subject ?? "(no subject)";
      const when = formatRelativeDate(a.occurred_at);
      return `<tr>
      <td style="padding:10px 16px;border-bottom:1px solid ${COLOR_BORDER};font-family:${FONT_BODY};font-size:14px;color:${COLOR_TEXT};">
        <span style="font-weight:600;">${escapeHtml(a.type ?? "activity")}</span>
        <span style="color:${COLOR_DIM};"> &middot; ${escapeHtml(subject)}</span>
        <span style="color:${COLOR_MUTED};font-family:${FONT_MONO};font-size:12px;"> &middot; ${escapeHtml(when)}${sentiment}</span>
      </td>
    </tr>`;
    })
    .join("");

  return `<tr>
    <td style="padding:0 0 20px;">
      <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_DIM};margin:0 0 8px;">Recent activity</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_CARD};border:1px solid ${COLOR_BORDER};border-radius:12px;overflow:hidden;">
        ${body}
      </table>
    </td>
  </tr>`;
}

function renderCalendarSection(events: CalendarEventRow[]): string {
  const rows = events
    .slice(0, 10)
    .map((ev) => {
      const when = ev.start ? formatRelativeDate(ev.start) : "";
      const where = ev.location ? ` @ ${ev.location}` : "";
      return `<tr>
      <td style="padding:10px 16px;border-bottom:1px solid ${COLOR_BORDER};font-family:${FONT_BODY};font-size:14px;color:${COLOR_TEXT};">
        ${escapeHtml(ev.title ?? "Untitled event")}
        <span style="color:${COLOR_DIM};font-family:${FONT_MONO};font-size:12px;"> &middot; ${escapeHtml(when)}${escapeHtml(where)}</span>
      </td>
    </tr>`;
    })
    .join("");

  return `<tr>
    <td style="padding:0 0 20px;">
      <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_DIM};margin:0 0 8px;">Calendar (from connector)</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_CARD};border:1px solid ${COLOR_BORDER};border-radius:12px;overflow:hidden;">
        ${rows}
      </table>
    </td>
  </tr>`;
}

function renderRecentEmailsSection(emails: RecentEmailRow[]): string {
  const rows = emails
    .slice(0, 10)
    .map((e) => {
      const unreadBadge = e.is_unread
        ? `<span style="color:${COLOR_ACCENT};font-family:${FONT_MONO};font-size:11px;text-transform:uppercase;letter-spacing:0.1em;">UNREAD</span>`
        : "";
      return `<tr>
      <td style="padding:10px 16px;border-bottom:1px solid ${COLOR_BORDER};font-family:${FONT_BODY};font-size:14px;color:${COLOR_TEXT};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="font-weight:600;">${escapeHtml(e.subject ?? "(no subject)")}</td>
            <td align="right">${unreadBadge}</td>
          </tr>
          <tr>
            <td colspan="2" style="color:${COLOR_DIM};font-family:${FONT_MONO};font-size:12px;padding-top:4px;">${escapeHtml(e.from ?? "")}</td>
          </tr>
          ${
            e.body_preview
              ? `<tr><td colspan="2" style="color:${COLOR_MUTED};font-size:13px;padding-top:4px;">${escapeHtml(truncate(e.body_preview, 140))}</td></tr>`
              : ""
          }
        </table>
      </td>
    </tr>`;
    })
    .join("");

  return `<tr>
    <td style="padding:0 0 20px;">
      <p style="font-family:${FONT_MONO};font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:${COLOR_DIM};margin:0 0 8px;">Recent emails (from connector)</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR_CARD};border:1px solid ${COLOR_BORDER};border-radius:12px;overflow:hidden;">
        ${rows}
      </table>
    </td>
  </tr>`;
}

function truncate(text: string, n: number): string {
  if (text.length <= n) return text;
  return text.slice(0, n - 1).trimEnd() + "\u2026";
}

function formatRelativeDate(dt: string | Date | null | undefined): string {
  if (!dt) return "";
  const d = dt instanceof Date ? dt : new Date(String(dt));
  if (isNaN(d.getTime())) return "";
  try {
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return d.toISOString();
  }
}

// ---------------------------------------------------------------------------
// Plain text
// ---------------------------------------------------------------------------

function renderText(brief: Record<string, unknown>, opts: RenderOptions): string {
  const summary = String(brief.summary ?? "");
  const pipeline = (brief.pipeline ?? {}) as PipelineSummary;
  const meetings = (brief.todays_meetings ?? []) as BriefItem[];
  const openTasks = (brief.open_tasks ?? []) as BriefItem[];
  const stageChanges = (brief.stage_changes ?? []) as StageChangeRow[];
  const recentActivity = (brief.recent_activity ?? []) as RecentActivityRow[];
  const calendarEvents = (brief.calendar_events ?? []) as CalendarEventRow[];
  const recentEmails = (brief.recent_emails ?? []) as RecentEmailRow[];

  const lines: string[] = [];
  lines.push(`YOUR MORNING BRIEF - ${opts.dateLabel}`);
  lines.push("");
  if (summary) {
    lines.push(summary);
    lines.push("");
  }

  lines.push("PIPELINE");
  lines.push(`  Weighted: ${formatCurrency(pipeline.weighted_value ?? 0)}`);
  lines.push(`  Open pipeline: ${formatCurrency(pipeline.total_value ?? 0)}`);
  lines.push(`  Open deals: ${pipeline.open_deal_count ?? 0}`);
  lines.push(`  Win rate: ${Math.round(pipeline.win_rate ?? 0)}%`);
  lines.push("");

  if ((pipeline.top_active_deals ?? []).length > 0) {
    lines.push("TOP ACTIVE DEALS");
    for (const d of pipeline.top_active_deals ?? []) {
      lines.push(`  - ${d.name ?? "Unnamed"} [${d.stage ?? "?"}] ${formatCurrency(d.value ?? 0)}`);
    }
    lines.push("");
  }

  if ((pipeline.stale_deals ?? []).length > 0) {
    lines.push("STALE DEALS");
    for (const d of pipeline.stale_deals ?? []) {
      lines.push(`  - ${d.name ?? "Unnamed"} [${d.stage ?? "?"}] ${d.days_stale ?? 0}d stale`);
    }
    lines.push("");
  }

  if (meetings.length > 0) {
    lines.push("TODAY'S MEETINGS");
    for (const m of meetings) {
      lines.push(`  - ${m.title ?? ""}${m.subtitle ? ` (${m.subtitle})` : ""}`);
    }
    lines.push("");
  }

  if (openTasks.length > 0) {
    lines.push("OPEN TASKS");
    for (const t of openTasks) {
      lines.push(`  - [${t.urgency ?? "normal"}] ${t.title ?? ""}${t.subtitle ? ` - ${t.subtitle}` : ""}`);
    }
    lines.push("");
  }

  if (stageChanges.length > 0) {
    lines.push("STAGE CHANGES");
    for (const c of stageChanges) {
      lines.push(`  - ${c.deal_name ?? "Unknown"}: ${c.old_stage ?? "?"} -> ${c.new_stage ?? "?"}`);
    }
    lines.push("");
  }

  if (recentActivity.length > 0) {
    lines.push("RECENT ACTIVITY");
    for (const a of recentActivity.slice(0, 10)) {
      const when = formatRelativeDate(a.occurred_at);
      const sentiment = a.sentiment ? ` (${a.sentiment})` : "";
      lines.push(`  - ${a.type ?? "activity"} - ${a.subject ?? "(no subject)"} - ${when}${sentiment}`);
    }
    lines.push("");
  }

  if (calendarEvents.length > 0) {
    lines.push("CALENDAR EVENTS");
    for (const ev of calendarEvents.slice(0, 10)) {
      const when = ev.start ? formatRelativeDate(ev.start) : "";
      lines.push(`  - ${ev.title ?? "Untitled"} - ${when}${ev.location ? ` @ ${ev.location}` : ""}`);
    }
    lines.push("");
  }

  if (recentEmails.length > 0) {
    lines.push("RECENT EMAILS");
    for (const e of recentEmails.slice(0, 10)) {
      const flag = e.is_unread ? " [UNREAD]" : "";
      lines.push(`  - ${e.subject ?? "(no subject)"} from ${e.from ?? ""}${flag}`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push(`Sent by CloseDeals to ${opts.recipientEmail}`);

  return lines.join("\n");
}
