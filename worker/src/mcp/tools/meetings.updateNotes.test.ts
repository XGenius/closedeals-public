import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const { updateMeetingMock, getDealMock, createActivityMock, getMeetingAttendeesMock, processMock } = vi.hoisted(() => ({
  updateMeetingMock: vi.fn(),
  getDealMock: vi.fn(),
  createActivityMock: vi.fn(),
  getMeetingAttendeesMock: vi.fn(),
  processMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    updateMeeting: updateMeetingMock,
    getDeal: getDealMock,
    createActivity: createActivityMock,
    getMeetingAttendees: getMeetingAttendeesMock,
  },
}));

vi.mock("../../services/postMeetingProcessor", () => ({
  processPostMeetingNotes: processMock,
}));

import { registerMeetingTools } from "./meetings";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function handler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, h: ToolHandler) {
      handlers.set(name, h);
    },
  };
  registerMeetingTools(server as unknown as McpServer, "user-1");
  return handlers.get("update_meeting_notes")!;
}

describe("update_meeting_notes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateMeetingMock.mockImplementation(async (_id, _uid, patch) => ({
      id: "m1",
      dealId: patch.dealId ?? null,
      data: patch.data,
    }));
    getDealMock.mockResolvedValue({ id: "d1" });
    getMeetingAttendeesMock.mockResolvedValue([{ id: "c1" }]);
  });

  it("process=false saves data only: no flag, no activity, no workflow", async () => {
    const res = await handler()({ id: "m1", data: { notes: "hi" }, process: false });
    expect(updateMeetingMock.mock.calls[0][2].data).toEqual({ notes: "hi" });
    expect(createActivityMock).not.toHaveBeenCalled();
    expect(processMock).not.toHaveBeenCalled();
    expect(JSON.parse(res.content[0].text).post_meeting_completed).toBeUndefined();
  });

  it("data.deal_id sets the dealId column and is not stored in data", async () => {
    const res = await handler()({ id: "m1", data: { deal_id: "d1", notes: "n" }, process: false });
    const patch = updateMeetingMock.mock.calls[0][2];
    expect(patch.dealId).toBe("d1");
    expect(patch.data).toEqual({ notes: "n" });
    const body = JSON.parse(res.content[0].text);
    expect(body.dealId).toBe("d1");
    expect(body.deal_id).toBeUndefined();
  });

  it("deal_id parameter sets dealId and rejects an unknown deal", async () => {
    await handler()({ id: "m1", data: {}, deal_id: "d1", process: false });
    expect(updateMeetingMock.mock.calls[0][2].dealId).toBe("d1");

    getDealMock.mockResolvedValue(undefined);
    const res = await handler()({ id: "m1", data: {}, deal_id: "nope", process: false });
    expect(res.isError).toBe(true);
    expect(updateMeetingMock).toHaveBeenCalledTimes(1);
  });

  it("process default still marks the meeting completed and runs the workflow", async () => {
    processMock.mockResolvedValue({ tasksCreated: 0, followUpDraft: null, dealStageSuggestion: null, activitiesLogged: 1 });
    await handler()({ id: "m1", data: { notes: "hi" } });
    expect(updateMeetingMock.mock.calls[0][2].data.post_meeting_completed).toBe(true);
    expect(processMock).toHaveBeenCalled();
  });
});
