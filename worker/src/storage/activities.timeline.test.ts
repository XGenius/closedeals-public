import { describe, expect, it, vi } from "vitest";

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock("../db", () => ({
  supabaseAdmin: () => ({ from: fromMock }),
}));
vi.mock("../services/entityEmbedding", () => ({ updateEntityEmbedding: vi.fn() }));

import { collapseDuplicateActivities, getActivityTimeline, type TimelineActivity } from "./activities";

describe("getActivityTimeline", () => {
  it("strips embedding and searchVector from every activity", async () => {
    const rows = [
      {
        id: "a1",
        user_id: "u1",
        contact_id: "c1",
        deal_id: null,
        meeting_id: null,
        data: { type: "note", content: "hello" },
        occurred_at: "2026-10-01T00:00:00Z",
        created_at: "2026-10-01T00:00:00Z",
        embedding: Array.from({ length: 1536 }, () => 0.1),
        search_vector: "'hello':1",
      },
    ];
    const query: Record<string, unknown> = {};
    query.select = vi.fn(() => query);
    query.eq = vi.fn(() => query);
    query.order = vi.fn(() => query);
    query.limit = vi.fn().mockResolvedValue({ data: rows, error: null });
    fromMock.mockReturnValue(query);

    const result = await getActivityTimeline("u1", { contactId: "c1", limit: 10 });

    expect(result).toHaveLength(1);
    expect(result[0]).not.toHaveProperty("embedding");
    expect(result[0]).not.toHaveProperty("searchVector");
    expect(result[0]).toMatchObject({ id: "a1", contactId: "c1", data: { content: "hello" } });
    expect(JSON.stringify(result)).not.toContain("0.1,0.1");
  });
});

describe("collapseDuplicateActivities", () => {
  const act = (id: string, contactId: string | null, meetingId: string | null, subject = "Call: Acme") =>
    ({ id, contactId, meetingId, data: { type: "meeting", subject } }) as unknown as TimelineActivity;

  it("collapses same meeting + type + subject into the first, listing contacts", () => {
    const out = collapseDuplicateActivities([
      act("a1", "c1", "m1"),
      act("a2", "c2", "m1"),
      act("a3", "c2", "m1"),
      act("a4", "c3", "m1", "Different subject"),
    ]);
    expect(out.map((a) => a.id)).toEqual(["a1", "a4"]);
    expect(out[0].contactIds).toEqual(["c1", "c2"]);
    expect(out[1].contactIds).toBeUndefined();
  });

  it("leaves activities without a meetingId untouched and keeps order", () => {
    const list = [act("a1", "c1", null), act("a2", "c1", null), act("a3", "c1", "m1")];
    const out = collapseDuplicateActivities(list);
    expect(out.map((a) => a.id)).toEqual(["a1", "a2", "a3"]);
    expect(out[0]).toBe(list[0]);
  });
});
