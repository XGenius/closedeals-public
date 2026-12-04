import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import type { z } from "zod";

const { getUserProfileMock, mergeScheduledTaskPreferencesMock, updateUserProfileMock } = vi.hoisted(() => ({
  getUserProfileMock: vi.fn(),
  mergeScheduledTaskPreferencesMock: vi.fn(),
  updateUserProfileMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    getUserProfile: getUserProfileMock,
    mergeScheduledTaskPreferences: mergeScheduledTaskPreferencesMock,
    updateUserProfile: updateUserProfileMock,
    createEmailExclusion: vi.fn(),
    deleteEmailExclusion: vi.fn(),
    getEmailExclusions: vi.fn(),
  },
}));

import { getConnectorExpectations } from "../../services/connectorExpectations";
import { registerSettingsTools } from "./settings";

type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;
type ToolConfig = { description: string; inputSchema: z.ZodObject };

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
  registerSettingsTools(server as unknown as McpServer, "user-1");
  return { handlers, configs };
}

function inventoryHandler(): ToolHandler {
  return registeredTools().handlers.get("set_connector_inventory")!;
}

/** Resolve the write with the document the storage merge would have produced. */
function resolveMergedWith(preferences: Record<string, unknown>) {
  mergeScheduledTaskPreferencesMock.mockImplementation(
    async (_userId: string, patch: Record<string, unknown>) => ({
      scheduledTaskPreferences: {
        ...preferences,
        ...patch,
        connector_expectations: {
          ...(preferences.connector_expectations as Record<string, unknown> | undefined),
          ...(patch.connector_expectations as Record<string, unknown> | undefined),
        },
      },
    }),
  );
}

function payloadOf(result: ToolResult): Record<string, unknown> {
  expect(result.isError).not.toBe(true);
  return JSON.parse(result.content[0].text) as Record<string, unknown>;
}

function writtenPatchLane(lane: string): unknown {
  const patch = mergeScheduledTaskPreferencesMock.mock.calls[0][1] as Record<string, unknown>;
  return (patch.connector_expectations as Record<string, unknown>)[lane];
}

beforeEach(() => {
  vi.clearAllMocks();
  getUserProfileMock.mockResolvedValue({ scheduledTaskPreferences: {} });
  resolveMergedWith({});
});

describe("set_connector_inventory registration", () => {
  it("registers the declaration tool with its documented inputs", () => {
    const { configs } = registeredTools();
    const config = configs.get("set_connector_inventory");

    expect(config).toBeDefined();
    expect(Object.keys(config!.inputSchema.shape).sort()).toEqual(["lane", "replace_sources", "sources"]);
    expect(config!.description).toContain("expected_source_inventory_unverified");
    expect(config!.description).toContain("connector_expectations");
  });

  it("keeps update_company_hub as the completion-flag write path", () => {
    const { configs } = registeredTools();
    expect(configs.get("update_company_hub")!.description).toContain("set_connector_inventory");
    expect(configs.get("update_company_hub")!.description).toContain("scheduled_tasks");
  });
});

describe("set_connector_inventory writes", () => {
  it("declares the lane through the scoped preferences merge", async () => {
    const result = await inventoryHandler()({
      lane: "calendar",
      sources: [{ provider: "outlook", account_id: "acct-m" }],
    });

    expect(mergeScheduledTaskPreferencesMock).toHaveBeenCalledTimes(1);
    expect(mergeScheduledTaskPreferencesMock.mock.calls[0][0]).toBe("user-1");
    expect(writtenPatchLane("calendar")).toEqual([
      { provider: "microsoft_365", account_id: "acct-m" },
    ]);
    expect(payloadOf(result)).toMatchObject({
      success: true,
      lane: "calendar",
      inventory: { complete: true, status: "complete" },
    });
  });

  it("reaches a complete inventory when the written document is read back", async () => {
    await inventoryHandler()({
      lane: "calendar",
      sources: [{ provider: "microsoft_365", account_id: "acct-m" }],
    });

    const persisted = {
      connector_expectations: { calendar: writtenPatchLane("calendar") },
    };
    const expectations = getConnectorExpectations(persisted);

    expect(expectations.inventory.calendar).toEqual({ complete: true, status: "complete" });
    expect(expectations.calendar).toEqual([{ provider: "microsoft_365", account_id: "acct-m" }]);
  });

  it("confirms from the written row rather than a second read", async () => {
    getUserProfileMock.mockResolvedValue({ scheduledTaskPreferences: {} });
    mergeScheduledTaskPreferencesMock.mockResolvedValue({
      scheduledTaskPreferences: {
        connector_expectations: {
          calendar: [
            { provider: "microsoft_365", account_id: "acct-m" },
            { provider: "google_calendar", account_id: "acct-g" },
          ],
        },
      },
    });

    const payload = payloadOf(await inventoryHandler()({
      lane: "calendar",
      sources: [{ provider: "microsoft_365", account_id: "acct-m" }],
    }));

    // The concurrently landed google_calendar row is in the resolved document but
    // not in the patch this call computed, so it can only come from the write.
    expect(payload.declared_sources).toEqual([
      { provider: "microsoft_365", account_id: "acct-m" },
      { provider: "google_calendar", account_id: "acct-g" },
    ]);
    expect(getUserProfileMock).toHaveBeenCalledTimes(1);
  });

  it("keeps declared resource IDs on the expected source", async () => {
    await inventoryHandler()({
      lane: "calendar",
      sources: [{
        provider: "microsoft_365",
        account_id: "acct-m",
        resources_queried: ["calendar-1", " calendar-2 ", "calendar-1", ""],
      }],
    });

    expect(writtenPatchLane("calendar")).toEqual([
      { provider: "microsoft_365", account_id: "acct-m", resources_queried: ["calendar-1", "calendar-2"] },
    ]);
    expect(getConnectorExpectations({
      connector_expectations: { calendar: writtenPatchLane("calendar") },
    }).calendar).toEqual([
      { provider: "microsoft_365", account_id: "acct-m", resources_queried: ["calendar-1", "calendar-2"] },
    ]);
  });

  it("declares the documents lane through the files capability lane", async () => {
    const result = await inventoryHandler()({
      lane: "documents",
      sources: [
        { provider: "google_drive", account_id: "acct-g" },
        { provider: "sharepoint", account_id: "acct-m" },
      ],
    });

    expect(writtenPatchLane("documents")).toEqual([
      { provider: "google_drive", account_id: "acct-g" },
      { provider: "microsoft_365", account_id: "acct-m" },
    ]);
    expect(payloadOf(result)).toMatchObject({ lane: "documents" });
    expect(getConnectorExpectations({
      connector_expectations: { documents: writtenPatchLane("documents") },
    }).inventory.documents).toEqual({ complete: true, status: "complete" });
  });
});

describe("set_connector_inventory on a fresh account", () => {
  it("declares a lane when no profile exists yet", async () => {
    getUserProfileMock.mockResolvedValue(undefined);

    const result = await inventoryHandler()({
      lane: "email",
      sources: [{ provider: "gmail", account_id: "acct-g" }],
    });

    expect(writtenPatchLane("email")).toEqual([{ provider: "gmail", account_id: "acct-g" }]);
    expect(payloadOf(result)).toMatchObject({ success: true, lane: "email" });
  });

  it("declares a lane when saved preferences are null", async () => {
    getUserProfileMock.mockResolvedValue({ scheduledTaskPreferences: null });

    const result = await inventoryHandler()({
      lane: "email",
      sources: [{ provider: "gmail" }],
    });

    expect(writtenPatchLane("email")).toEqual([{ provider: "gmail" }]);
    expect(payloadOf(result)).toMatchObject({ success: true });
  });
});

describe("set_connector_inventory merge semantics", () => {
  beforeEach(() => {
    getUserProfileMock.mockResolvedValue({
      scheduledTaskPreferences: {
        connector_expectations: {
          calendar: [{ provider: "google_calendar", account_id: "acct-g" }],
        },
      },
    });
  });

  it("preserves a previously declared source by default", async () => {
    await inventoryHandler()({
      lane: "calendar",
      sources: [{ provider: "microsoft_365", account_id: "acct-m" }],
    });

    expect(writtenPatchLane("calendar")).toEqual([
      { provider: "google_calendar", account_id: "acct-g" },
      { provider: "microsoft_365", account_id: "acct-m" },
    ]);
  });

  it("updates a source in place when provider and account match", async () => {
    await inventoryHandler()({
      lane: "calendar",
      sources: [{ provider: "gcal", account_id: "acct-g", resources_queried: ["cal-1"] }],
    });

    expect(writtenPatchLane("calendar")).toEqual([
      { provider: "google_calendar", account_id: "acct-g", resources_queried: ["cal-1"] },
    ]);
  });

  it("drops the previous declaration when replace_sources is true", async () => {
    await inventoryHandler()({
      lane: "calendar",
      replace_sources: true,
      sources: [{ provider: "microsoft_365", account_id: "acct-m" }],
    });

    expect(writtenPatchLane("calendar")).toEqual([
      { provider: "microsoft_365", account_id: "acct-m" },
    ]);
  });
});

describe("set_connector_inventory rejections", () => {
  for (const provider of ["unknown", "all", "", "   "]) {
    it(`refuses the provider ${JSON.stringify(provider)} without writing`, async () => {
      const result = await inventoryHandler()({
        lane: "calendar",
        sources: [{ provider }],
      });

      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain("not a recognized calendar provider");
      expect(mergeScheduledTaskPreferencesMock).not.toHaveBeenCalled();
      expect(updateUserProfileMock).not.toHaveBeenCalled();
    });
  }

  it("refuses an empty sources array without writing", async () => {
    const result = await inventoryHandler()({ lane: "calendar", sources: [] });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("at least one expected calendar provider");
    expect(mergeScheduledTaskPreferencesMock).not.toHaveBeenCalled();
    expect(updateUserProfileMock).not.toHaveBeenCalled();
  });

  it("refuses the whole call when one of several providers is unrecognized", async () => {
    const result = await inventoryHandler()({
      lane: "calendar",
      sources: [{ provider: "microsoft_365" }, { provider: "unknown" }],
    });

    expect(result.isError).toBe(true);
    expect(mergeScheduledTaskPreferencesMock).not.toHaveBeenCalled();
  });

  it("surfaces a concurrent-write failure rather than reporting success", async () => {
    mergeScheduledTaskPreferencesMock.mockRejectedValue(
      new Error("Unable to merge scheduled task preferences after concurrent updates; retry the request"),
    );

    const result = await inventoryHandler()({
      lane: "calendar",
      sources: [{ provider: "microsoft_365" }],
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("retry the request");
  });
});
