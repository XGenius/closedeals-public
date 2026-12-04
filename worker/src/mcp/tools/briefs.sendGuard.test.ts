// worker/src/mcp/tools/briefs.sendGuard.test.ts
//
// Handler-level coverage for the send_email empty-calendar guard. Storage,
// Resend, and the branded renderer are mocked, so these assertions cover the
// day-scoping contract that lives in the tool layer: a claim about today still
// needs empty_day_verified, a claim about tomorrow needs the two-day
// is_complete, and an unscoped claim is treated as a claim about today.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const {
  getUserMock,
  getUserProfileMock,
  createEmailSendLogMock,
  createNotificationMock,
  sendEmailMock,
  renderBrandedCoworkMorningBriefEmailMock,
} = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  getUserProfileMock: vi.fn(),
  createEmailSendLogMock: vi.fn(),
  createNotificationMock: vi.fn(),
  sendEmailMock: vi.fn(),
  renderBrandedCoworkMorningBriefEmailMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    getUser: getUserMock,
    getUserProfile: getUserProfileMock,
    createEmailSendLog: createEmailSendLogMock,
    createNotification: createNotificationMock,
  },
}));

vi.mock("../../services/resendClient", () => ({
  isResendEnabled: () => true,
  sendEmail: sendEmailMock,
}));

vi.mock("../../services/briefEmailRenderer", () => ({
  renderBrandedCoworkMorningBriefEmail: renderBrandedCoworkMorningBriefEmailMock,
}));

import { registerBriefTools } from "./briefs";

type ToolHandler = (args: Record<string, unknown>) => Promise<{
  content: { type: "text"; text: string }[];
  isError?: boolean;
}>;

function registerAndCollect(userId: string): Map<string, ToolHandler> {
  const handlers = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, handler: ToolHandler) {
      handlers.set(name, handler);
    },
  };
  registerBriefTools(server as unknown as McpServer, userId);
  return handlers;
}

const USER = "u-1";

/** Parse a handler's JSON payload. */
function payload(result: { content: { text: string }[] }): Record<string, unknown> {
  return JSON.parse(result.content[0].text);
}

interface CalendarVerification {
  query_status?: string;
  is_complete: boolean;
  empty_day_verified: boolean;
  meetings_found?: number;
}

function morningBrief(
  htmlBody: string,
  calendarVerification: CalendarVerification | null,
): Record<string, unknown> {
  const args: Record<string, unknown> = {
    email_type: "morning_brief",
    subject: "CloseDeals Morning Brief",
    html_body: htmlBody,
  };
  if (calendarVerification) {
    args.calendar_verification = calendarVerification;
  }
  return args;
}

let tools: Map<string, ToolHandler>;

beforeEach(() => {
  getUserMock.mockReset();
  getUserProfileMock.mockReset();
  createEmailSendLogMock.mockReset();
  createNotificationMock.mockReset();
  sendEmailMock.mockReset();
  renderBrandedCoworkMorningBriefEmailMock.mockReset();

  getUserMock.mockResolvedValue({ email: "rep@example.com" });
  getUserProfileMock.mockResolvedValue({ briefEmailEnabled: true, timezone: "America/Los_Angeles" });
  createEmailSendLogMock.mockResolvedValue(undefined);
  createNotificationMock.mockResolvedValue(undefined);
  sendEmailMock.mockResolvedValue({ success: true, id: "resend-1" });
  renderBrandedCoworkMorningBriefEmailMock.mockReturnValue({ html: "<html></html>", text: "text" });

  tools = registerAndCollect(USER);
});

describe("send_email Morning Brief empty-calendar guard", () => {
  it("refuses a today-scoped claim when empty_day_verified is false", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<p>No meetings today.</p>", {
        is_complete: false,
        empty_day_verified: false,
        meetings_found: 6,
      }),
    );

    expect(result.isError).toBe(true);
    expect(payload(result).sent).toBe(false);
    expect(String(payload(result).error)).toContain("empty_day_verified false");
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("sends a tomorrow-only claim when the two-day coverage is complete", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<h3>Tomorrow</h3><ul><li>No meetings scheduled</li></ul>", {
        is_complete: true,
        empty_day_verified: false,
        meetings_found: 6,
      }),
    );

    expect(result.isError).toBeUndefined();
    expect(payload(result).sent).toBe(true);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
  });

  it("refuses a tomorrow-only claim when coverage is incomplete and names is_complete", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<h3>Tomorrow</h3><ul><li>No meetings scheduled</li></ul>", {
        query_status: "partial",
        is_complete: false,
        empty_day_verified: false,
        meetings_found: 6,
      }),
    );

    expect(result.isError).toBe(true);
    expect(String(payload(result).error)).toContain("is_complete false");
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("refuses an unscoped claim even when coverage is complete", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<p>You have no meetings.</p>", {
        is_complete: true,
        empty_day_verified: false,
        meetings_found: 6,
      }),
    );

    expect(result.isError).toBe(true);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("sends a today-scoped claim when empty_day_verified is true", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<p>No meetings today.</p>", {
        is_complete: true,
        empty_day_verified: true,
        meetings_found: 0,
      }),
    );

    expect(payload(result).sent).toBe(true);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
  });

  it("sends a brief that claims meetings even when coverage is incomplete", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<p>6 known meetings today.</p>", {
        query_status: "partial",
        is_complete: false,
        empty_day_verified: false,
        meetings_found: 6,
      }),
    );

    expect(payload(result).sent).toBe(true);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
  });

  it("still requires calendar_verification for a morning brief", async () => {
    const result = await tools.get("send_email")!(morningBrief("<p>Good morning.</p>", null));

    expect(result.isError).toBe(true);
    expect(payload(result).error).toBe(
      "calendar_verification from generate_morning_brief is required for morning brief delivery",
    );
  });

  it("keeps the refusal payload shape unchanged", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<p>No meetings today.</p>", {
        is_complete: false,
        empty_day_verified: false,
        meetings_found: 6,
      }),
    );

    expect(result.isError).toBe(true);
    expect(Object.keys(payload(result)).sort()).toEqual(["error", "sent"]);
  });

  it("renders a missing meetings_found as not reported", async () => {
    const result = await tools.get("send_email")!(
      morningBrief("<p>No meetings today.</p>", {
        is_complete: false,
        empty_day_verified: false,
      }),
    );

    const error = String(payload(result).error);
    expect(result.isError).toBe(true);
    expect(error).toContain("meetings_found not reported");
    expect(error).not.toContain("undefined");
  });
});
