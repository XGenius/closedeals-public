import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const { getUserProfileMock, updateUserProfileMock } = vi.hoisted(() => ({
  getUserProfileMock: vi.fn(),
  updateUserProfileMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    getUserProfile: getUserProfileMock,
    updateUserProfile: updateUserProfileMock,
  },
}));
vi.mock("../../services/briefGenerator", () => ({ generateMorningBrief: vi.fn() }));
vi.mock("../../services/postMeetingProcessor", () => ({ processPostMeetingNotes: vi.fn() }));
vi.mock("../../services/hybridSearch", () => ({ searchWithContext: vi.fn() }));

import { registerIntelligenceActionTools } from "./intelligence-tools";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function scrapeHandler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, handler: ToolHandler) {
      handlers.set(name, handler);
    },
  };
  registerIntelligenceActionTools(server as unknown as McpServer, "user-1");
  return handlers.get("scrape_and_populate")!;
}

const businesses = [{ product_key: "brightline-forecast", name: "Brightline Forecast" }];

describe("scrape_and_populate company_overview merge", () => {
  beforeEach(() => {
    getUserProfileMock.mockReset();
    updateUserProfileMock.mockReset();
    updateUserProfileMock.mockResolvedValue({});
  });

  it("keeps saved keys the call does not set", async () => {
    getUserProfileMock.mockResolvedValue({
      companyOverview: { name: "Old", businesses, emailSignature: "Best, Sam", domain: "old.com" },
    });
    const result = await scrapeHandler()({
      url: "https://brightline.example",
      data: { description: "Forecasting software" },
    });
    const saved = updateUserProfileMock.mock.calls[0][1].companyOverview;
    expect(saved).toMatchObject({
      name: "Old",
      businesses,
      emailSignature: "Best, Sam",
      domain: "old.com",
      description: "Forecasting software",
      website: "https://brightline.example",
    });
    expect(JSON.parse(result.content[0].text).company_overview.businesses).toEqual(businesses);
  });

  it("saves businesses, domain and demo_account when passed", async () => {
    getUserProfileMock.mockResolvedValue({ companyOverview: {} });
    await scrapeHandler()({
      url: "https://brightline.example",
      data: {
        company_name: "Brightline",
        domain: "brightline.example",
        businesses,
        demo_account: true,
      },
    });
    expect(updateUserProfileMock.mock.calls[0][1].companyOverview).toMatchObject({
      name: "Brightline",
      domain: "brightline.example",
      businesses,
      demo_account: true,
    });
  });

  it("works when no profile exists yet", async () => {
    getUserProfileMock.mockResolvedValue(undefined);
    await scrapeHandler()({ url: "https://x.example", data: {} });
    expect(updateUserProfileMock.mock.calls[0][1].companyOverview).toEqual({ website: "https://x.example" });
  });
});
