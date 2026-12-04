/**
 * Issue 231, tool level: log_email_activity and import_email_batch must pass the
 * resolved deal to createActivity. Auto-link only when the contact has exactly
 * one open deal; an explicit deal_id wins; zero or 2+ open deals stay unlinked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const s = vi.hoisted(() => ({
  getOpenDealIdsForContact: vi.fn(),
  getDeal: vi.fn(),
  findContactByEmail: vi.fn(),
  findActivityBySourceMessageKey: vi.fn(),
  createActivity: vi.fn(),
  advanceContactLastActivity: vi.fn(),
  advanceDealLastActivity: vi.fn(),
  getUserProfile: vi.fn(),
  getEmailExclusions: vi.fn(),
  updateContact: vi.fn(),
}));

vi.mock("../../storage", () => ({ storage: s }));

import { registerImportTools } from "./import";

type Handler = (args: Record<string, unknown>) => Promise<{ content: { text: string }[]; isError?: boolean }>;

function tool(name: string): Handler {
  const map = new Map<string, Handler>();
  const server = { registerTool: (n: string, _c: unknown, h: Handler) => void map.set(n, h) } as unknown as McpServer;
  registerImportTools(server, "u1");
  return map.get(name)!;
}

const email = (extra: Record<string, unknown> = {}) => ({
  from: "maya@northwind.example",
  to: "me@brightline.example",
  subject: "Rollout",
  date: "2026-10-09T10:00:00Z",
  mailbox_email: "me@brightline.example",
  ...extra,
});

describe.each(["log_email_activity", "import_email_batch"])("%s deal linking", (toolName) => {
  beforeEach(() => {
    Object.values(s).forEach((m) => m.mockReset());
    s.getUserProfile.mockResolvedValue({ autoEmailFilterEnabled: false });
    s.getEmailExclusions.mockResolvedValue([]);
    s.findContactByEmail.mockResolvedValue({ id: "c1", companyId: "co1", data: { name: "Maya", email: "maya@northwind.example" } });
    s.findActivityBySourceMessageKey.mockResolvedValue(undefined);
    s.createActivity.mockResolvedValue({ id: "a1" });
    s.getDeal.mockResolvedValue({ id: "d-explicit" });
  });

  const linkedDeal = async (emailExtra: Record<string, unknown> = {}) => {
    const res = await tool(toolName)({ emails: [email(emailExtra)] });
    expect(res.content[0].text).not.toMatch(/^Error/);
    expect(s.createActivity).toHaveBeenCalledTimes(1);
    return s.createActivity.mock.calls[0][0].dealId;
  };

  it("auto-links to the contact's only open deal", async () => {
    s.getOpenDealIdsForContact.mockResolvedValue(["d-only"]);
    expect(await linkedDeal()).toBe("d-only");
    expect(s.advanceDealLastActivity).toHaveBeenCalledWith("d-only", "u1", expect.any(Date));
  });

  it("uses an explicit deal_id over the auto-link", async () => {
    s.getOpenDealIdsForContact.mockResolvedValue(["d-only"]);
    expect(await linkedDeal({ deal_id: "d-explicit" })).toBe("d-explicit");
  });

  it("leaves the activity unlinked with zero open deals", async () => {
    s.getOpenDealIdsForContact.mockResolvedValue([]);
    expect(await linkedDeal()).toBeNull();
    expect(s.advanceDealLastActivity).not.toHaveBeenCalled();
  });

  it("leaves the activity unlinked with two or more open deals", async () => {
    s.getOpenDealIdsForContact.mockResolvedValue(["d1", "d2"]);
    expect(await linkedDeal()).toBeNull();
  });
});
