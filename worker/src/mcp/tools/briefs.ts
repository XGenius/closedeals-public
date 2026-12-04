/**
 * MCP Tools: Email Delivery
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { sendEmail as sendViaResend, isResendEnabled } from "../../services/resendClient";
import { renderBrandedCoworkMorningBriefEmail } from "../../services/briefEmailRenderer";

function generateEmailKey(emailType: string, timezone: string, meetingId?: string): string {
  if (emailType === "morning_brief") {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
    return `morning_brief:${today}`;
  }
  if (emailType === "pre_meeting" && meetingId) {
    return `pre_meeting:${meetingId}`;
  }
  if (emailType === "post_meeting" && meetingId) {
    return `post_meeting:${meetingId}`;
  }
  return `${emailType}:${Date.now()}`;
}

export function makesEmptyCalendarClaim(content: string): boolean {
  const plain = content
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
  return /\b(?:no\s+(?:scheduled\s+)?meetings|0\s+(?:known\s+)?meetings)\b/.test(plain);
}

export type EmptyCalendarClaimScope = "none" | "tomorrow_only" | "today_or_unscoped";

function nearestMarkerDistance(
  window: string,
  marker: RegExp,
  matchStart: number,
  matchEnd: number,
): number | null {
  let nearest: number | null = null;
  for (let hit = marker.exec(window); hit; hit = marker.exec(window)) {
    const hitEnd = hit.index + hit[0].length;
    const distance = hit.index >= matchEnd ? hit.index - matchEnd : Math.max(0, matchStart - hitEnd);
    if (nearest === null || distance < nearest) {
      nearest = distance;
    }
  }
  return nearest;
}

export function classifyEmptyCalendarClaim(content: string): {
  scope: EmptyCalendarClaimScope;
  phrase: string | null;
} {
  const plain = content
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
  const claims = /\b(?:no\s+(?:scheduled\s+)?meetings|0\s+(?:known\s+)?meetings)\b/g;
  let tomorrowPhrase: string | null = null;
  for (let match = claims.exec(plain); match; match = claims.exec(plain)) {
    const matchStart = match.index;
    const matchEnd = match.index + match[0].length;
    const windowStart = Math.max(0, matchStart - 80);
    const window = plain.slice(windowStart, Math.min(plain.length, matchEnd + 80));
    const todayDistance = nearestMarkerDistance(window, /\btoday\b/g, matchStart - windowStart, matchEnd - windowStart);
    const tomorrowDistance = nearestMarkerDistance(window, /\btomorrow\b/g, matchStart - windowStart, matchEnd - windowStart);
    if (tomorrowDistance !== null && (todayDistance === null || tomorrowDistance < todayDistance)) {
      tomorrowPhrase = tomorrowPhrase ?? match[0];
    } else {
      return { scope: "today_or_unscoped", phrase: match[0] };
    }
  }
  if (tomorrowPhrase !== null) {
    return { scope: "tomorrow_only", phrase: tomorrowPhrase };
  }
  return { scope: "none", phrase: null };
}

function formatDateLabel(timezone: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: timezone,
    }).format(now);
  } catch {
    return now.toDateString();
  }
}

export function registerBriefTools(server: McpServer, userId: string) {
  server.registerTool(
    "send_email",
    {
      title: "Send Email",
      annotations: { title: "Send Email", readOnlyHint: false, destructiveHint: true, openWorldHint: true },
      description:
        "Send a branded email to the user. Supports morning briefs, pre-meeting briefs, " +
        "and post-meeting follow-ups. For morning_brief, pass the brief body as semantic HTML; " +
        "the server wraps it in the CloseDeals brand shell before sending via Resend. " +
        "The server logs each delivery for audit and dedupe. " +
        "For pre_meeting and post_meeting types, meeting_id is required.",
      inputSchema: z.object({
        email_type: z
          .enum(["morning_brief", "pre_meeting", "post_meeting"])
          .describe("Type of email being sent"),
        subject: z.string().describe('Email subject line, e.g. "CloseDeals Morning Brief - Friday, March 28"'),
        html_body: z.string().describe("Full HTML content for the email body"),
        text_body: z.string().optional().describe("Plain text fallback. Auto-stripped from HTML if omitted."),
        calendar_verification: z.object({
          query_status: z.enum(["complete", "partial", "unavailable", "failed", "unverified"]).optional(),
          is_complete: z.boolean(),
          empty_day_verified: z.boolean(),
          meetings_found: z.number().int().nonnegative().optional(),
        }).optional().describe("Required for morning_brief. Pass calendar_verification returned by generate_morning_brief."),
        meeting_id: z.string().optional().describe("Meeting ID. Required for pre_meeting and post_meeting types."),
      }),
    },
    async (args) => {
      try {
        if ((args.email_type === "pre_meeting" || args.email_type === "post_meeting") && !args.meeting_id) {
          return {
            content: [{
              type: "text" as const,
              text: JSON.stringify({ sent: false, error: `meeting_id is required for ${args.email_type}` }),
            }],
            isError: true,
          };
        }

        if (args.email_type === "morning_brief") {
          if (!args.calendar_verification) {
            return {
              content: [{
                type: "text" as const,
                text: JSON.stringify({ sent: false, error: "calendar_verification from generate_morning_brief is required for morning brief delivery" }),
              }],
              isError: true,
            };
          }
          const briefText = `${args.html_body} ${args.text_body ?? ""}`;
          const claim = classifyEmptyCalendarClaim(briefText);
          if (claim.scope === "today_or_unscoped" && !args.calendar_verification.empty_day_verified) {
            const meetingsFound = args.calendar_verification.meetings_found ?? "not reported";
            return {
              content: [{
                type: "text" as const,
                text: JSON.stringify({
                  sent: false,
                  error: `Morning Brief cannot send an unverified empty-calendar claim. The body says "${claim.phrase}" about today, but calendar_verification reports empty_day_verified false (is_complete ${args.calendar_verification.is_complete}, meetings_found ${meetingsFound}). Say "Calendar not verified" instead, or name the day the sentence describes.`,
                }),
              }],
              isError: true,
            };
          }
          if (claim.scope === "tomorrow_only" && !args.calendar_verification.is_complete) {
            return {
              content: [{
                type: "text" as const,
                text: JSON.stringify({
                  sent: false,
                  error: `Morning Brief cannot send an unverified empty-calendar claim. The body says "${claim.phrase}" about tomorrow, but calendar_verification reports is_complete false, so coverage of the today through day-after-tomorrow window is not verified. Say "Calendar not verified" instead.`,
                }),
              }],
              isError: true,
            };
          }
        }

        if (!isResendEnabled()) {
          return {
            content: [{
              type: "text" as const,
              text: JSON.stringify({ sent: false, error: "Email delivery not configured (RESEND_API_KEY missing)" }),
            }],
            isError: true,
          };
        }

        const user = await storage.getUser(userId);
        if (!user?.email) {
          return {
            content: [{
              type: "text" as const,
              text: JSON.stringify({ sent: false, error: "User has no email address" }),
            }],
            isError: true,
          };
        }

        const profile = await storage.getUserProfile(userId);
        if (profile?.briefEmailEnabled === false) {
          return {
            content: [{
              type: "text" as const,
              text: JSON.stringify({ sent: false, error: "Email delivery is disabled for this user" }),
            }],
          };
        }

        const timezone = (profile as Record<string, unknown>)?.timezone as string || "America/Los_Angeles";
        const emailKey = generateEmailKey(args.email_type, timezone, args.meeting_id);
        const emailContent =
          args.email_type === "morning_brief"
            ? renderBrandedCoworkMorningBriefEmail({
                subject: args.subject,
                htmlBody: args.html_body,
                textBody: args.text_body,
                recipientEmail: user.email,
                dateLabel: formatDateLabel(timezone),
              })
            : {
                html: args.html_body,
                text: args.text_body || args.html_body.replace(/<[^>]*>/g, "").trim(),
              };

        const result = await sendViaResend({
          to: user.email,
          subject: args.subject,
          html: emailContent.html,
          text: emailContent.text,
        });

        if (!result.success) {
          return {
            content: [{
              type: "text" as const,
              text: JSON.stringify({ sent: false, error: result.error }),
            }],
            isError: true,
          };
        }

        try {
          await storage.createEmailSendLog({
            userId,
            emailKey,
            emailType: args.email_type,
            source: "cowork",
            status: "completed",
            sentAt: new Date(),
          });
        } catch {
          console.log(`[SendEmail] Email key ${emailKey} already exists, skipping log`);
        }

        try {
          await storage.createNotification({
            userId,
            type: "morning_brief",
            title: args.subject,
            summary: `${args.email_type} email sent`,
            data: {
              delivery_method: "email",
              resend_id: result.id,
              email_type: args.email_type,
              meeting_id: args.meeting_id,
              server_enforced_branding: args.email_type === "morning_brief",
            },
            emailSent: true,
            emailSentAt: new Date(),
          });
        } catch {
          // Non-fatal
        }

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({ sent: true, message_id: result.id, email_key: emailKey }),
          }],
        };
      } catch (err) {
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({ sent: false, error: err instanceof Error ? err.message : String(err) }),
          }],
          isError: true,
        };
      }
    }
  );
}
