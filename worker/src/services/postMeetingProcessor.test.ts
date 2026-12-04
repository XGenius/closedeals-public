import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getMeeting: vi.fn(),
  getMeetingAttendees: vi.fn(),
  getDeal: vi.fn(),
  createActivity: vi.fn(),
  createTask: vi.fn(),
  listTasks: vi.fn(),
  getTask: vi.fn(),
  completeTask: vi.fn(),
}));
vi.mock("../storage", () => ({ storage: m }));

import { normalizeDueDate, processPostMeetingNotes } from "./postMeetingProcessor";

const task = (id: string, description: string, extra: Record<string, unknown> = {}) => ({
  id,
  createdAt: new Date("2026-10-01T00:00:00Z"),
  data: { description, status: "pending", due_date: null, ...extra },
});

describe("normalizeDueDate", () => {
  it("accepts dates and ISO date-times, rejects the rest", () => {
    expect(normalizeDueDate("2026-10-05")).toBe("2026-10-05");
    expect(normalizeDueDate("2026-10-05T14:30:00Z")).toBe("2026-10-05");
    expect(normalizeDueDate("2026-02-31")).toBeNull();
    expect(normalizeDueDate("next Friday")).toBeNull();
    expect(normalizeDueDate(undefined)).toBeNull();
  });
});

describe("processPostMeetingNotes tasks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getMeeting.mockResolvedValue({ id: "m1", dealId: "d1", endsAt: new Date("2026-10-01T00:00:00Z"), data: { title: "Call" } });
    m.getMeetingAttendees.mockResolvedValue([{ id: "c1", data: { name: "Maya Chen" } }]);
    m.createActivity.mockResolvedValue({});
    m.createTask.mockImplementation(async (t: { data: Record<string, unknown> }) => ({ id: "new", ...t }));
    m.listTasks.mockResolvedValue([]);
    m.getTask.mockResolvedValue(undefined);
  });

  it("stores ISO date-times as dates and dedupes against pending tasks and within the call", async () => {
    m.listTasks.mockImplementation(async (_u: string, f: { meetingId?: string; dealId?: string }) =>
      f.dealId ? [task("t9", "Send the deck.")] : [],
    );
    const result = await processPostMeetingNotes("m1", "notes", "u1", {
      actionItems: [
        { description: "send  the DECK", due_date: "2026-10-05" },
        { description: "Book follow-up", due_date: "2026-10-09T09:00:00-04:00" },
        { description: "book follow-up!" },
      ],
    });
    expect(result.tasksCreated).toBe(1);
    expect(result.tasksSkippedAsDuplicates).toBe(2);
    expect(m.createTask).toHaveBeenCalledTimes(1);
    expect(m.createTask.mock.calls[0][0].data.due_date).toBe("2026-10-09");
    expect(m.listTasks).toHaveBeenCalledWith("u1", expect.objectContaining({ status: "pending", meetingId: "m1" }));
  });

  it("completes pending or snoozed tasks, ignores unknown or finished ids, before dedupe", async () => {
    const order: string[] = [];
    m.getTask.mockImplementation(async (id: string) => {
      if (id === "a") return task("a", "x");
      if (id === "b") return task("b", "y", { status: "snoozed" });
      if (id === "c") return task("c", "z", { status: "completed" });
      return undefined;
    });
    m.completeTask.mockImplementation(async (id: string) => {
      order.push(`complete:${id}`);
    });
    m.listTasks.mockImplementation(async () => {
      order.push("list");
      return [];
    });
    const result = await processPostMeetingNotes("m1", "n", "u1", {
      completedTaskIds: ["a", "b", "c", "missing"],
      actionItems: [{ description: "Something" }],
    });
    expect(result.tasksCompleted).toEqual(["a", "b"]);
    expect(order.indexOf("complete:b")).toBeLessThan(order.indexOf("list"));
  });

  it("returns up to 15 open deal tasks newest first, none without a deal", async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      ...task(`t${i}`, `Task ${i}`),
      createdAt: new Date(Date.UTC(2026, 9, 1 + i)),
    }));
    m.listTasks.mockResolvedValue(many);
    const result = await processPostMeetingNotes("m1", "n", "u1", {});
    expect(result.openTasksForDeal).toHaveLength(15);
    expect(result.openTasksForDeal[0].id).toBe("t19");

    m.getMeeting.mockResolvedValue({ id: "m2", dealId: null, endsAt: null, data: {} });
    const none = await processPostMeetingNotes("m2", "n", "u1", {});
    expect(none.openTasksForDeal).toEqual([]);
  });
});
