import { describe, expect, it } from "vitest";
import { splitPendingTasks, taskDueDate } from "./briefGenerator";

const task = (data: Record<string, unknown>) => ({ id: String(data.description), data });

describe("Morning Brief task buckets", () => {
  it("reads the snake_case due_date that create_task stores", () => {
    expect(taskDueDate(task({ due_date: "2026-10-16" }))).toBe("2026-10-16");
    expect(taskDueDate(task({ dueDate: "2026-10-16" }))).toBe("2026-10-16");
    expect(taskDueDate(task({ description: "x" }))).toBeUndefined();
  });

  it("buckets dated, undated and follow-up tasks", () => {
    const dated = task({ description: "dated", due_date: "2026-10-16", status: "pending" });
    const undated = task({ description: "undated", status: "pending" });
    const today = task({ description: "today", due_date: "2026-10-10" });
    const followUp = task({ description: "fu", due_date: "2026-10-10", type: "follow_up" });
    const tomorrow = task({ description: "tomorrow", due_date: "2026-10-11" });
    const later = task({ description: "later", due_date: "2026-10-30" });

    const out = splitPendingTasks(
      [dated, undated, today, followUp, tomorrow, later],
      "2026-10-10",
      "2026-10-11",
      "2026-10-17",
    );

    expect(out.weekTasks).toEqual([dated, tomorrow]);
    expect(out.undatedTasks).toEqual([undated]);
    expect(out.todayTasks).toEqual([today]);
    expect(out.followUpsDueToday).toEqual([followUp]);
    expect(out.tomorrowTasks).toEqual([tomorrow]);
  });
});
