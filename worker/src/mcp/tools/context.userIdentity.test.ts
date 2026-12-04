import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const { getUserMock, getUserProfileMock, listDocumentsMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  getUserProfileMock: vi.fn(),
  listDocumentsMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    getUser: getUserMock,
    getUserProfile: getUserProfileMock,
    listDocuments: listDocumentsMock,
  },
}));

vi.mock("../../services/hybridSearch", () => ({ searchWithContext: vi.fn() }));
vi.mock("./intelligence", () => ({ stripRawData: vi.fn((value) => value) }));

import { registerContextTools } from "./context";

type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;
type ToolConfig = { description: string };

function registeredTools(): {
  handlers: Map<string, ToolHandler>;
  configs: Map<string, ToolConfig>;
} {
  const handlers = new Map<string, ToolHandler>();
  const configs = new Map<string, ToolConfig>();
  const server = {
    registerTool(name: string, config: ToolConfig, handler: ToolHandler) {
      configs.set(name, config);
      handlers.set(name, handler);
    },
  };
  registerContextTools(server as unknown as McpServer, "user-1");
  return { handlers, configs };
}

function profile(scheduledTaskPreferences: Record<string, unknown> = {}) {
  return {
    companyOverview: { name: "Contoso" },
    productsServices: [],
    icp: {},
    salesProcess: {},
    tonePreferences: {},
    voiceProfile: null,
    scheduledTaskPreferences,
    coldThresholdDays: 14,
    staleDealThresholdDays: 14,
    briefTime: "08:00",
    timezone: "America/Los_Angeles",
    briefEmailEnabled: true,
  };
}

async function companyHub(): Promise<Record<string, unknown>> {
  const handler = registeredTools().handlers.get("get_company_hub")!;
  const result = await handler({});
  expect(result.isError).not.toBe(true);
  return JSON.parse(result.content[0].text) as Record<string, unknown>;
}

beforeEach(() => {
  vi.clearAllMocks();
  listDocumentsMock.mockResolvedValue([]);
});

describe("get_company_hub authenticated identity", () => {
  it("exposes the authenticated corporate email and provider inventories without profile inference", async () => {
    getUserMock.mockResolvedValue({ email: " Seller@Contoso.COM " });
    getUserProfileMock.mockResolvedValue(profile({
      calendar_provider_statuses: {
        "microsoft_365:tenant-1": {
          provider: "outlook_calendar",
          account_id: "tenant-1",
          calendar_id: "calendar-1",
        },
      },
      email_sources: [{
        provider: "outlook_email",
        account_id: "tenant-1",
        mailbox_id: "mailbox-1",
      }],
      transcript_sources: [{
        provider: "microsoft_365",
        account_id: "tenant-1",
        namespace_id: "drive-1",
      }],
      sales_context_provider_statuses: {
        "microsoft_365:tenant-1": {
          provider: "sharepoint",
          account_id: "tenant-1",
          namespace_id: "library-1",
        },
      },
    }));

    const result = await companyHub();

    expect(getUserMock).toHaveBeenCalledWith("user-1");
    expect(result.user_identity).toEqual({
      email: "seller@contoso.com",
      verified_internal_domains: ["contoso.com"],
    });
    expect(result.connector_expectations).toEqual({
      calendar: [{
        provider: "microsoft_365",
        account_id: "tenant-1",
        resources_queried: ["calendar-1"],
      }],
      email: [{
        provider: "microsoft_365",
        account_id: "tenant-1",
        resources_queried: ["mailbox-1"],
      }],
      transcripts: [{
        provider: "microsoft_365",
        account_id: "tenant-1",
        resources_queried: ["drive-1"],
      }],
      documents: [{
        provider: "microsoft_365",
        account_id: "tenant-1",
        resources_queried: ["library-1"],
      }],
      inventory: {
        calendar: { complete: true, status: "complete" },
        email: { complete: true, status: "complete" },
        transcripts: { complete: true, status: "complete" },
        documents: { complete: true, status: "complete" },
      },
    });
    expect(result.company_overview).toEqual({ name: "Contoso" });
  });

  it("does not treat a freemail mailbox domain as an internal organization", async () => {
    getUserMock.mockResolvedValue({ email: "seller@outlook.com" });
    getUserProfileMock.mockResolvedValue(profile());

    await expect(companyHub()).resolves.toMatchObject({
      user_identity: {
        email: "seller@outlook.com",
        verified_internal_domains: [],
      },
    });
  });

  it.each([null, "not-an-email", "seller@bad..example"])(
    "omits user_identity when authenticated email is unsupported: %s",
    async (email) => {
      getUserMock.mockResolvedValue({ email });
      getUserProfileMock.mockResolvedValue(profile({
        connector_expectations: {
          calendar: [{ provider: "microsoft_365" }],
        },
      }));

      const result = await companyHub();

      expect(result).not.toHaveProperty("user_identity");
      expect(result.connector_expectations).toBeDefined();
    },
  );

  it("documents the identity and all provider inventory contracts", () => {
    const description = registeredTools().configs.get("get_company_hub")!.description;

    expect(description).toContain("user_identity");
    expect(description).toContain("authenticated account email");
    expect(description).toContain("calendar, email, transcript, and document");
    expect(description).toContain("inventory verification statuses");
  });
});
