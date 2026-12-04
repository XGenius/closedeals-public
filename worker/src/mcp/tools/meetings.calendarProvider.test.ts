// worker/src/mcp/tools/meetings.calendarProvider.test.ts
//
// sync_calendar_event used to `.default("google_calendar")`. On a
// Microsoft 365 account that silently filed the event under a provider the
// account does not have.
//
// The damage is to IDENTITY, not just labelling: calendar_provider is folded
// into the calendar source key, so a mismatch means (a) a later sync of the same
// event with the correct provider creates a SECOND meeting row, and (b) a
// cancellation sent with the correct provider cannot match the row written under
// the wrong one, leaving cancelled meetings live in briefs.
//
// These tests pin the replacement: infer from the account's registered inventory
// when that is unambiguous, refuse otherwise, and never fall back to a constant.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const {
  findMeetingByCalendarEventIdMock,
  createMeetingMock,
  getUserProfileMock,
  getConnectorExpectationsMock,
} = vi.hoisted(() => ({
  findMeetingByCalendarEventIdMock: vi.fn(),
  createMeetingMock: vi.fn(),
  getUserProfileMock: vi.fn(),
  getConnectorExpectationsMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    // Mirrors the real normalizer closely enough for identity assertions: it
    // must NOT invent a default, which is the whole point of this fix.
    normalizeCalendarProvider: (provider?: string) => provider ?? "unknown",
    buildCalendarSourceKey: (eventId: string, identity: { calendarProvider?: string }) =>
      `${identity.calendarProvider ?? "unknown"}:${eventId}`,
    findMeetingByCalendarEventId: findMeetingByCalendarEventIdMock,
    createMeeting: createMeetingMock,
    findContactByEmail: vi.fn(),
    createContact: vi.fn(),
    addMeetingAttendee: vi.fn(),
    reconcileMeetingAttendees: vi.fn(),
    updateMeeting: vi.fn(),
    getUserProfile: getUserProfileMock,
  },
}));

vi.mock("../../services/postMeetingProcessor", () => ({
  processPostMeetingNotes: vi.fn(),
}));

vi.mock("../../services/connectorExpectations", () => ({
  getConnectorExpectations: getConnectorExpectationsMock,
}));

import { registerMeetingTools } from "./meetings";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function syncHandler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, handler: ToolHandler) {
      handlers.set(name, handler);
    },
  };
  registerMeetingTools(server as unknown as McpServer, "user-1");
  return handlers.get("sync_calendar_event")!;
}

function args(overrides: Record<string, unknown> = {}) {
  return {
    calendar_event_id: "event-1",
    title: "Intro call",
    start: "2026-08-22T17:00:00Z",
    end: "2026-08-22T17:30:00Z",
    ...overrides,
  };
}

/** Shape returned by getConnectorExpectations, trimmed to what this path reads. */
function inventory(calendarProviders: string[]) {
  return {
    calendar: calendarProviders.map((provider) => ({ provider })),
    email: [],
    transcripts: [],
    documents: [],
    inventory: {
      calendar: { complete: true, status: "complete" },
      email: { complete: true, status: "complete" },
      transcripts: { complete: true, status: "complete" },
      documents: { complete: true, status: "complete" },
    },
  };
}

function payload(result: ToolResult) {
  return JSON.parse(result.content[0].text);
}

describe("sync_calendar_event calendar_provider resolution", () => {
  beforeEach(() => {
    findMeetingByCalendarEventIdMock.mockReset().mockResolvedValue(undefined);
    createMeetingMock.mockReset().mockImplementation(async (m: Record<string, unknown>) => ({
      id: "m-1",
      ...m,
    }));
    getUserProfileMock.mockReset().mockResolvedValue({ scheduledTaskPreferences: {} });
    getConnectorExpectationsMock.mockReset();
  });

  it("uses the supplied provider verbatim and does not consult the inventory", async () => {
    getConnectorExpectationsMock.mockReturnValue(inventory(["google_calendar"]));

    const result = await syncHandler()(args({ calendar_provider: "microsoft_365" }));

    expect(result.isError).toBeFalsy();
    expect(payload(result).calendar_provider_inferred).toBeUndefined();
    // An explicit value must never be second-guessed against the inventory.
    expect(getConnectorExpectationsMock).not.toHaveBeenCalled();
    expect(findMeetingByCalendarEventIdMock).toHaveBeenCalledWith(
      "event-1",
      "user-1",
      expect.objectContaining({ calendarProvider: "microsoft_365" }),
    );
  });

  it("infers the provider when the account has exactly one, and flags that it did", async () => {
    getConnectorExpectationsMock.mockReturnValue(inventory(["microsoft_365"]));

    const result = await syncHandler()(args());

    expect(result.isError).toBeFalsy();
    const body = payload(result);
    expect(body.calendar_provider_inferred).toBe(true);
    expect(body.calendar_provider_inferred_warning).toContain("microsoft_365");
    // Critically: it resolved to the account's real provider, NOT the old
    // google_calendar constant.
    expect(findMeetingByCalendarEventIdMock).toHaveBeenCalledWith(
      "event-1",
      "user-1",
      expect.objectContaining({ calendarProvider: "microsoft_365" }),
    );
  });

  it("refuses when the account has no registered calendar inventory", async () => {
    getConnectorExpectationsMock.mockReturnValue(inventory([]));

    const result = await syncHandler()(args());

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/calendar_provider is required/);
    expect(result.content[0].text).toMatch(/no registered calendar provider/);
    // Nothing may be written on the refusal path.
    expect(createMeetingMock).not.toHaveBeenCalled();
  });

  it("refuses when the account has more than one calendar provider", async () => {
    getConnectorExpectationsMock.mockReturnValue(
      inventory(["google_calendar", "microsoft_365"]),
    );

    const result = await syncHandler()(args());

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/more than one registered calendar provider/);
    expect(result.content[0].text).toContain("google_calendar");
    expect(result.content[0].text).toContain("microsoft_365");
    expect(createMeetingMock).not.toHaveBeenCalled();
  });

  it("never falls back to google_calendar when the provider is unknown", async () => {
    // The regression that started this: a Microsoft-365-only account must never
    // end up with a google_calendar-keyed row just because the caller omitted
    // the argument.
    getConnectorExpectationsMock.mockReturnValue(inventory([]));

    const result = await syncHandler()(args());

    expect(result.isError).toBe(true);
    expect(JSON.stringify(result)).not.toContain("google_calendar:");
    expect(findMeetingByCalendarEventIdMock).not.toHaveBeenCalled();
  });

  it("deduplicates repeated providers in the inventory before deciding", async () => {
    // Two registered calendars on the same provider is still unambiguous.
    getConnectorExpectationsMock.mockReturnValue(
      inventory(["microsoft_365", "microsoft_365"]),
    );

    const result = await syncHandler()(args());

    expect(result.isError).toBeFalsy();
    expect(payload(result).calendar_provider_inferred).toBe(true);
  });

  it("refuses rather than throwing when the profile lookup fails", async () => {
    getUserProfileMock.mockRejectedValue(new Error("db down"));
    getConnectorExpectationsMock.mockReturnValue(inventory([]));

    const result = await syncHandler()(args());

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/calendar_provider is required/);
  });
});
