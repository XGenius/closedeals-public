// worker/src/mcp/tools/records.test.ts
//
// Unit tests for the delete_record / restore_record / list_deleted_records
// handlers. Storage is mocked, so these assertions cover the contract that
// lives in the tool layer:
//   - every call is scoped to the authenticated userId, never a caller-supplied one;
//   - a delete that matched no row reports an error instead of a phantom success;
//   - a company with live deals or contacts is NOT deleted until the caller
//     confirms, and the confirmation path keeps those records;
//   - the audit-log write is best-effort and can never fail the user's delete.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const {
  deleteDealMock,
  restoreDealMock,
  listDeletedDealsMock,
  deleteContactMock,
  restoreContactMock,
  listDeletedContactsMock,
  deleteCompanyMock,
  restoreCompanyMock,
  listDeletedCompaniesMock,
  countCompanyDependentsMock,
  createActivityMock,
} = vi.hoisted(() => ({
  deleteDealMock: vi.fn(),
  restoreDealMock: vi.fn(),
  listDeletedDealsMock: vi.fn(),
  deleteContactMock: vi.fn(),
  restoreContactMock: vi.fn(),
  listDeletedContactsMock: vi.fn(),
  deleteCompanyMock: vi.fn(),
  restoreCompanyMock: vi.fn(),
  listDeletedCompaniesMock: vi.fn(),
  countCompanyDependentsMock: vi.fn(),
  createActivityMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    deleteDeal: deleteDealMock,
    restoreDeal: restoreDealMock,
    listDeletedDeals: listDeletedDealsMock,
    deleteContact: deleteContactMock,
    restoreContact: restoreContactMock,
    listDeletedContacts: listDeletedContactsMock,
    deleteCompany: deleteCompanyMock,
    restoreCompany: restoreCompanyMock,
    listDeletedCompanies: listDeletedCompaniesMock,
    countCompanyDependents: countCompanyDependentsMock,
    createActivity: createActivityMock,
  },
}));

import { registerRecordTools } from "./records";

type ToolHandler = (args: Record<string, unknown>) => Promise<{
  content: { type: "text"; text: string }[];
  isError?: boolean;
}>;

function registerAndCollect(userId: string): Map<string, ToolHandler> {
  const handlers = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, handler: ToolHandler) {
      handlers.set(name, handler);
    },
  };
  registerRecordTools(server as unknown as McpServer, userId);
  return handlers;
}

const USER = "u-1";

/** Parse a handler's JSON payload. */
function payload(result: { content: { text: string }[] }): Record<string, unknown> {
  return JSON.parse(result.content[0].text);
}

let tools: Map<string, ToolHandler>;

beforeEach(() => {
  deleteDealMock.mockReset();
  restoreDealMock.mockReset();
  listDeletedDealsMock.mockReset();
  deleteContactMock.mockReset();
  restoreContactMock.mockReset();
  listDeletedContactsMock.mockReset();
  deleteCompanyMock.mockReset();
  restoreCompanyMock.mockReset();
  listDeletedCompaniesMock.mockReset();
  countCompanyDependentsMock.mockReset();
  createActivityMock.mockReset();
  createActivityMock.mockResolvedValue({ id: "a1" });
  listDeletedDealsMock.mockResolvedValue([]);
  listDeletedContactsMock.mockResolvedValue([]);
  listDeletedCompaniesMock.mockResolvedValue([]);
  tools = registerAndCollect(USER);
});

describe("registration", () => {
  it("registers the three record tools", () => {
    expect([...tools.keys()].sort()).toEqual([
      "delete_record",
      "list_deleted_records",
      "restore_record",
    ]);
  });
});

describe("delete_record: deals", () => {
  it("deletes the deal under the authenticated user and reports retired tasks", async () => {
    deleteDealMock.mockResolvedValue({
      deal: { id: "d1", data: { name: "Acme Expansion" } },
      cascadedTaskIds: ["t1", "t2"],
    });

    const result = await tools.get("delete_record")!({ type: "deal", id: "d1" });

    // Scoped to the session's user, not anything the caller passed.
    expect(deleteDealMock).toHaveBeenCalledWith("d1", USER);
    expect(result.isError).toBeFalsy();
    expect(payload(result)).toMatchObject({
      deleted: { type: "deal", id: "d1", name: "Acme Expansion" },
      tasks_retired: 2,
      reversible: true,
    });
  });

  it("reports an error and logs nothing when the deal matched no row", async () => {
    deleteDealMock.mockResolvedValue(undefined);

    const result = await tools.get("delete_record")!({ type: "deal", id: "nope" });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("not found");
    // No audit line for a delete that never happened.
    expect(createActivityMock).not.toHaveBeenCalled();
  });

  it("records the deletion reason on the timeline", async () => {
    deleteDealMock.mockResolvedValue({
      deal: { id: "d1", data: { name: "Acme" } },
      cascadedTaskIds: [],
    });

    await tools.get("delete_record")!({ type: "deal", id: "d1", reason: "duplicate" });

    expect(createActivityMock).toHaveBeenCalledTimes(1);
    const activity = createActivityMock.mock.calls[0][0];
    expect(activity).toMatchObject({
      userId: USER,
      dealId: "d1",
      contactId: null,
      data: { type: "record_deleted", reason: "duplicate", record_type: "deal" },
    });
  });

  it("still reports success when the audit-log write fails", async () => {
    deleteDealMock.mockResolvedValue({
      deal: { id: "d1", data: { name: "Acme" } },
      cascadedTaskIds: [],
    });
    createActivityMock.mockRejectedValue(new Error("timeline down"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await tools.get("delete_record")!({ type: "deal", id: "d1" });

    // The deal IS deleted; losing the audit line must not surface as a failure.
    expect(result.isError).toBeFalsy();
    expect(payload(result)).toMatchObject({ deleted: { id: "d1" } });
    warn.mockRestore();
  });
});

describe("delete_record: contacts", () => {
  it("deletes the contact and logs against the contact", async () => {
    deleteContactMock.mockResolvedValue({ id: "c1", data: { name: "Dana Lee" } });

    const result = await tools.get("delete_record")!({ type: "contact", id: "c1" });

    expect(deleteContactMock).toHaveBeenCalledWith("c1", USER);
    expect(payload(result)).toMatchObject({
      deleted: { type: "contact", id: "c1", name: "Dana Lee" },
    });
    expect(createActivityMock.mock.calls[0][0]).toMatchObject({
      contactId: "c1",
      dealId: null,
    });
  });

  it("errors when the contact matched no row", async () => {
    deleteContactMock.mockResolvedValue(undefined);

    const result = await tools.get("delete_record")!({ type: "contact", id: "c9" });

    expect(result.isError).toBe(true);
  });
});

describe("delete_record: companies", () => {
  it("refuses to delete a company with live deals or contacts until confirmed", async () => {
    countCompanyDependentsMock.mockResolvedValue({ deals: 3, contacts: 5 });

    const result = await tools.get("delete_record")!({ type: "company", id: "co1" });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("3 live deal(s)");
    expect(result.content[0].text).toContain("5 live contact(s)");
    // The guard must block the write, not just warn after it.
    expect(deleteCompanyMock).not.toHaveBeenCalled();
  });

  it("deletes once confirmed, keeping the attached records", async () => {
    countCompanyDependentsMock.mockResolvedValue({ deals: 3, contacts: 5 });
    deleteCompanyMock.mockResolvedValue({ id: "co1", data: { name: "Acme Inc" } });

    const result = await tools.get("delete_record")!({
      type: "company",
      id: "co1",
      confirm_orphans: true,
    });

    expect(deleteCompanyMock).toHaveBeenCalledWith("co1", USER);
    expect(result.isError).toBeFalsy();
    expect(payload(result)).toMatchObject({
      deleted: { type: "company", id: "co1", name: "Acme Inc" },
      kept: { deals: 3, contacts: 5 },
    });
  });

  it("deletes an unattached company without needing confirmation", async () => {
    countCompanyDependentsMock.mockResolvedValue({ deals: 0, contacts: 0 });
    deleteCompanyMock.mockResolvedValue({ id: "co2", data: { name: "Empty Co" } });

    const result = await tools.get("delete_record")!({ type: "company", id: "co2" });

    expect(result.isError).toBeFalsy();
    expect(deleteCompanyMock).toHaveBeenCalledWith("co2", USER);
  });
});

describe("restore_record", () => {
  it("restores a deal and reports the tasks brought back with it", async () => {
    restoreDealMock.mockResolvedValue({
      deal: { id: "d1", data: { name: "Acme Expansion" } },
      restoredTaskIds: ["t1"],
    });

    const result = await tools.get("restore_record")!({ type: "deal", id: "d1" });

    expect(restoreDealMock).toHaveBeenCalledWith("d1", USER);
    expect(payload(result)).toMatchObject({
      restored: { type: "deal", id: "d1", name: "Acme Expansion" },
      tasks_restored: 1,
    });
  });

  it("restores a contact", async () => {
    restoreContactMock.mockResolvedValue({ id: "c1", data: { name: "Dana Lee" } });

    const result = await tools.get("restore_record")!({ type: "contact", id: "c1" });

    expect(restoreContactMock).toHaveBeenCalledWith("c1", USER);
    expect(payload(result)).toMatchObject({ restored: { type: "contact", id: "c1" } });
  });

  it("errors when the record is not among the deleted", async () => {
    restoreDealMock.mockResolvedValue(undefined);

    const result = await tools.get("restore_record")!({ type: "deal", id: "d9" });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("not found");
  });
});

describe("list_deleted_records", () => {
  it("merges every type and orders newest deletion first", async () => {
    listDeletedDealsMock.mockResolvedValue([
      { id: "d1", data: { name: "Old Deal" }, deletedAt: "2026-07-01T00:00:00Z" },
    ]);
    listDeletedContactsMock.mockResolvedValue([
      { id: "c1", data: { name: "Recent Contact" }, deletedAt: "2026-07-30T00:00:00Z" },
    ]);
    listDeletedCompaniesMock.mockResolvedValue([
      { id: "co1", data: { name: "Mid Company" }, deletedAt: "2026-07-15T00:00:00Z" },
    ]);

    const result = await tools.get("list_deleted_records")!({});
    const body = payload(result) as { count: number; records: { id: string }[] };

    expect(body.count).toBe(3);
    expect(body.records.map((r) => r.id)).toEqual(["c1", "co1", "d1"]);
  });

  it("queries only the requested type", async () => {
    listDeletedDealsMock.mockResolvedValue([
      { id: "d1", data: { name: "Old Deal" }, deletedAt: "2026-07-01T00:00:00Z" },
    ]);

    await tools.get("list_deleted_records")!({ type: "deal", limit: 5 });

    expect(listDeletedDealsMock).toHaveBeenCalledWith(USER, 5);
    expect(listDeletedContactsMock).not.toHaveBeenCalled();
    expect(listDeletedCompaniesMock).not.toHaveBeenCalled();
  });

  it("says so plainly when nothing has been deleted", async () => {
    const result = await tools.get("list_deleted_records")!({});

    expect(payload(result)).toMatchObject({ count: 0, note: "Nothing has been deleted." });
  });

  it("falls back to a placeholder when a record has no name", async () => {
    listDeletedDealsMock.mockResolvedValue([
      { id: "d1", data: {}, deletedAt: "2026-07-01T00:00:00Z" },
    ]);

    const body = payload(await tools.get("list_deleted_records")!({})) as {
      records: { name: string }[];
    };

    expect(body.records[0].name).toBe("(unnamed)");
  });
});
