import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const {
  findMeetingByCalendarEventIdMock,
  createMeetingMock,
  updateMeetingMock,
  findContactByEmailMock,
  createContactMock,
  addMeetingAttendeeMock,
  reconcileMeetingAttendeesMock,
} = vi.hoisted(() => ({
  findMeetingByCalendarEventIdMock: vi.fn(),
  createMeetingMock: vi.fn(),
  updateMeetingMock: vi.fn(),
  findContactByEmailMock: vi.fn(),
  createContactMock: vi.fn(),
  addMeetingAttendeeMock: vi.fn(),
  reconcileMeetingAttendeesMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    normalizeCalendarProvider: (provider?: string) => provider ?? "google_calendar",
    buildCalendarSourceKey: (eventId: string, identity: { calendarProvider?: string }) =>
      `${identity.calendarProvider ?? "google_calendar"}:${eventId}`,
    findMeetingByCalendarEventId: findMeetingByCalendarEventIdMock,
    createMeeting: createMeetingMock,
    updateMeeting: updateMeetingMock,
    findContactByEmail: findContactByEmailMock,
    createContact: createContactMock,
    addMeetingAttendee: addMeetingAttendeeMock,
    reconcileMeetingAttendees: reconcileMeetingAttendeesMock,
  },
}));

vi.mock("../../services/postMeetingProcessor", () => ({
  processPostMeetingNotes: vi.fn(),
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

function baseArgs(overrides: Record<string, unknown> = {}) {
  return {
    calendar_event_id: "event-1",
    calendar_provider: "microsoft_365",
    title: "Customer review",
    start: "2026-08-20T16:00:00Z",
    end: "2026-08-20T17:00:00Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  findMeetingByCalendarEventIdMock.mockResolvedValue(undefined);
  createMeetingMock.mockImplementation(async (input: Record<string, unknown>) => ({
    id: "meeting-1",
    dealId: null,
    data: input.data,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    createdAt: new Date("2026-08-20T00:00:00Z"),
  }));
  findContactByEmailMock.mockResolvedValue(undefined);
  createContactMock.mockResolvedValue({
    id: "contact-1",
    data: { name: "Customer", email: "customer@example.com" },
  });
  addMeetingAttendeeMock.mockResolvedValue({});
  reconcileMeetingAttendeesMock.mockResolvedValue(0);
});

describe("sync_calendar_event lifecycle safety", () => {
  it("preserves an unknown internal-only classification instead of writing false", async () => {
    const result = await syncHandler()(baseArgs());

    expect(result.isError).toBeFalsy();
    expect(createMeetingMock).toHaveBeenCalledOnce();
    expect(createMeetingMock.mock.calls[0][0].data).not.toHaveProperty("is_internal_only");
    expect(JSON.parse(result.content[0].text)).toMatchObject({ is_internal_only: null });
  });

  it.each([
    ["cancelled", { calendar_status: "cancelled" }],
    ["declined", { user_response_status: "DECLINED" }],
    ["all-day", { is_all_day: true }],
  ])("does not create sales contacts for a %s calendar event", async (_label, lifecycle) => {
    const result = await syncHandler()(baseArgs({
      ...lifecycle,
      attendees: [{ email: "customer@example.com", name: "Customer", is_internal: false }],
      attendees_complete: true,
    }));

    expect(result.isError).toBeFalsy();
    expect(findContactByEmailMock).not.toHaveBeenCalled();
    expect(createContactMock).not.toHaveBeenCalled();
    expect(addMeetingAttendeeMock).not.toHaveBeenCalled();
    expect(reconcileMeetingAttendeesMock).toHaveBeenCalledWith("meeting-1", []);
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      contacts_created: 0,
      attendees_reconciled: true,
    });
  });

  it("does not create or retain sales contacts for an internal-only event", async () => {
    const result = await syncHandler()(baseArgs({
      is_internal_only: true,
      attendees: [{ email: "coworker@example.com", name: "Coworker", is_internal: true }],
      attendees_complete: true,
    }));

    expect(result.isError).toBeFalsy();
    expect(findContactByEmailMock).not.toHaveBeenCalled();
    expect(createContactMock).not.toHaveBeenCalled();
    expect(reconcileMeetingAttendeesMock).toHaveBeenCalledWith("meeting-1", []);
  });
});
