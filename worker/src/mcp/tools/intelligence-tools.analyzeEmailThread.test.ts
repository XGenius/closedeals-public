import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const storageMock = vi.hoisted(() => ({
  createActivity: vi.fn(),
  getOpenDealIdsForContact: vi.fn(),
  getDeal: vi.fn(),
}));

vi.mock("../../storage", () => ({ storage: storageMock }));
vi.mock("../../services/briefGenerator", () => ({ generateMorningBrief: vi.fn() }));
vi.mock("../../services/postMeetingProcessor", () => ({ processPostMeetingNotes: vi.fn() }));
vi.mock("../../services/hybridSearch", () => ({ searchWithContext: vi.fn() }));

import { registerIntelligenceActionTools } from "./intelligence-tools";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function handler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, h: ToolHandler) {
      handlers.set(name, h);
    },
  };
  registerIntelligenceActionTools(server as unknown as McpServer, "user-1");
  return handlers.get("analyze_email_thread")!;
}

const thread_data = [{ from: "a@x.com", date: "2026-10-01", subject: "Pricing", body: "hi" }];

describe("analyze_email_thread deal linking", () => {
  beforeEach(() => {
    Object.values(storageMock).forEach((m) => m.mockReset());
    storageMock.createActivity.mockResolvedValue({});
  });

  it("links to the contact's only open deal", async () => {
    storageMock.getOpenDealIdsForContact.mockResolvedValue(["deal-1"]);
    await handler()({ thread_data, contact_id: "c1", analysis: { sentiment: "positive" } });
    expect(storageMock.createActivity.mock.calls[0][0]).toMatchObject({ contactId: "c1", dealId: "deal-1" });
  });

  it("stays unlinked with several open deals", async () => {
    storageMock.getOpenDealIdsForContact.mockResolvedValue(["deal-1", "deal-2"]);
    await handler()({ thread_data, contact_id: "c1", analysis: {} });
    expect(storageMock.createActivity.mock.calls[0][0].dealId).toBeNull();
  });

  it("uses an explicit deal_id the caller owns", async () => {
    storageMock.getDeal.mockResolvedValue({ id: "deal-9" });
    await handler()({ thread_data, contact_id: "c1", deal_id: "deal-9", analysis: {} });
    expect(storageMock.createActivity.mock.calls[0][0].dealId).toBe("deal-9");
  });

  it("rejects a deal_id that is not the caller's without writing", async () => {
    storageMock.getDeal.mockResolvedValue(undefined);
    const result = await handler()({ thread_data, contact_id: "c1", deal_id: "nope", analysis: {} });
    expect(result.isError).toBe(true);
    expect(storageMock.createActivity).not.toHaveBeenCalled();
  });
});
