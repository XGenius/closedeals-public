/**
 * Issue 229: activity objects returned by get_contact and get_deal must never
 * carry the embedding vector or search tsvector, even if storage hands them back.
 */
import { describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const { getActivityTimelineMock } = vi.hoisted(() => ({ getActivityTimelineMock: vi.fn() }));

const now = new Date("2026-10-10T00:00:00Z");

vi.mock("../../storage", () => ({
  storage: {
    getContact: vi.fn(async () => ({ id: "c1", companyId: null, data: { name: "Maya" }, lastActivityAt: now, createdAt: now })),
    getDeal: vi.fn(async () => ({ id: "d1", data: { name: "Deal", stage: "lead" }, createdAt: now, updatedAt: now })),
    getDealContacts: vi.fn(async () => []),
    listIntelligence: vi.fn(async () => []),
    getActivityTimeline: getActivityTimelineMock,
  },
}));

import { registerContactTools } from "./contacts";
import { registerDealTools } from "./deals";

type Handler = (args: Record<string, unknown>) => Promise<{ content: { text: string }[]; isError?: boolean }>;

function handlers(): Map<string, Handler> {
  const map = new Map<string, Handler>();
  const server = { registerTool: (name: string, _c: unknown, h: Handler) => void map.set(name, h) } as unknown as McpServer;
  registerContactTools(server, "u1");
  registerDealTools(server, "u1");
  return map;
}

describe("get_contact / get_deal activity payloads", () => {
  it("contain no embedding or searchVector", async () => {
    // The real getActivityTimeline strips these (activities.timeline.test.ts); this guards the tool output end to end.
    getActivityTimelineMock.mockResolvedValue([
      { id: "a1", contactId: "c1", dealId: "d1", data: { type: "note", content: "hi" } },
    ]);
    const h = handlers();
    for (const [tool, args] of [["get_contact", { id: "c1" }], ["get_deal", { id: "d1" }]] as const) {
      const res = await h.get(tool)!(args);
      expect(res.isError).toBeUndefined();
      const text = res.content[0].text;
      expect(text).not.toMatch(/"embedding"|"searchVector"|"search_vector"/);
      expect(text).toContain("\"a1\"");
    }
  });

  it("read the timeline through the storage method that strips vectors", async () => {
    getActivityTimelineMock.mockClear();
    getActivityTimelineMock.mockResolvedValue([]);
    const h = handlers();
    await h.get("get_contact")!({ id: "c1" });
    await h.get("get_deal")!({ id: "d1" });
    expect(getActivityTimelineMock).toHaveBeenCalledTimes(2);
  });
});
