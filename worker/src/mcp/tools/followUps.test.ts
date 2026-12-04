import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const m = vi.hoisted(() => ({
  getUserProfile: vi.fn(),
  mergeScheduledTaskPreferences: vi.fn(),
  listFollowUpSourceActivities: vi.fn(),
  getEmailExclusions: vi.fn(),
  getContact: vi.fn(),
  getDeal: vi.fn(),
  createActivity: vi.fn(),
  advanceContactLastActivity: vi.fn(),
  advanceDealLastActivity: vi.fn(),
}));

vi.mock("../../storage", () => ({ storage: m }));

import { registerFollowUpTools } from "./followUps";
import { FOLLOW_UP_SCHEDULED_TASK_PROMPT } from "../skills/followUps";

type Result = { content: Array<{ text: string }>; isError?: boolean };
type Handler = (args: Record<string, unknown>) => Promise<Result>;

function tools() {
  const handlers = new Map<string, Handler>();
  registerFollowUpTools(
    { registerTool: (name: string, _c: unknown, h: Handler) => handlers.set(name, h) } as unknown as McpServer,
    "user-1",
  );
  return handlers;
}
const json = (r: Result) => JSON.parse(r.content[0].text);
const prefs = (fu: Record<string, unknown>) => ({ timezone: "UTC", scheduledTaskPreferences: { follow_up_automation: fu } });

beforeEach(() => {
  vi.clearAllMocks();
  m.getEmailExclusions.mockResolvedValue([]);
});

describe("set_follow_up_automation", () => {
  it("refuses send mode without confirm_send", async () => {
    m.getUserProfile.mockResolvedValue(null);
    const r = await tools().get("set_follow_up_automation")!({ mode: "send" });
    expect(r.isError).toBe(true);
    expect(m.mergeScheduledTaskPreferences).not.toHaveBeenCalled();
  });

  it("stores the confirmation when send is confirmed", async () => {
    m.getUserProfile.mockResolvedValue(null);
    m.mergeScheduledTaskPreferences.mockImplementation(async (_u: string, patch: { follow_up_automation: object }) => ({
      scheduledTaskPreferences: patch,
    }));
    const r = await tools().get("set_follow_up_automation")!({ mode: "send", confirm_send: true, max_per_day: 6 });
    expect(json(r).settings.mode).toBe("send");
    expect(json(r).settings.max_per_day).toBe(6);
    const patch = m.mergeScheduledTaskPreferences.mock.calls[0][1].follow_up_automation;
    expect(patch.send_confirmed_at).toEqual(expect.any(String));
    expect(patch).not.toHaveProperty("confirm_send");
  });

  it("clears the confirmation when switching back to draft", async () => {
    m.getUserProfile.mockResolvedValue(null);
    m.mergeScheduledTaskPreferences.mockResolvedValue({ scheduledTaskPreferences: { follow_up_automation: { mode: "draft" } } });
    await tools().get("set_follow_up_automation")!({ mode: "draft" });
    expect(m.mergeScheduledTaskPreferences.mock.calls[0][1].follow_up_automation.send_confirmed_at).toBeNull();
  });

  it("reads settings with no fields", async () => {
    m.getUserProfile.mockResolvedValue(prefs({ mode: "draft" }));
    const r = await tools().get("set_follow_up_automation")!({});
    expect(json(r).settings.mode).toBe("draft");
    expect(json(r).schedule.suggested_run_times.length).toBeGreaterThan(0);
    expect(json(r).scheduled_task_prompt).toBe(FOLLOW_UP_SCHEDULED_TASK_PROMPT);
    expect(m.mergeScheduledTaskPreferences).not.toHaveBeenCalled();
  });
});

describe("get_follow_up_queue", () => {
  it("returns nothing when off", async () => {
    m.getUserProfile.mockResolvedValue(null);
    const r = json(await tools().get("get_follow_up_queue")!({}));
    expect(r.mode).toBe("off");
    expect(r.candidates).toEqual([]);
    expect(m.listFollowUpSourceActivities).not.toHaveBeenCalled();
  });

  it("returns enriched candidates and drops excluded, closed and address-less ones", async () => {
    m.getUserProfile.mockResolvedValue(prefs({ mode: "draft" }));
    const old = new Date(Date.now() - 9 * 86_400_000);
    const act = (contactId: string, dealId: string) => ({
      contactId,
      dealId,
      occurredAt: old,
      data: { type: "email", direction: "outbound", subject: "Quote", thread_id: `t-${contactId}` },
    });
    m.listFollowUpSourceActivities.mockResolvedValue([act("c1", "d1"), act("c2", "d2"), act("c3", "d3"), act("c4", "d4")]);
    m.getEmailExclusions.mockResolvedValue([{ domain: "blocked.com", email: null }]);
    m.getContact.mockImplementation(async (id: string) => ({
      id,
      data: {
        name: id,
        email: id === "c2" ? "x@blocked.com" : id === "c3" ? undefined : `${id}@acme.com`,
      },
    }));
    m.getDeal.mockImplementation(async (id: string) => ({
      id,
      data: { name: `Deal ${id}`, stage: id === "d4" ? "closed_lost" : "proposal" },
    }));
    const r = json(await tools().get("get_follow_up_queue")!({}));
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0]).toMatchObject({ contact_id: "c1", email: "c1@acme.com", kind: "follow_up", thread_id: "t-c1" });
    expect(r.candidates[0].deal).toMatchObject({ id: "d1", stage: "proposal" });
    expect(r.instructions).toMatch(/Never send/);
  });
});

describe("record_follow_up_action", () => {
  it("rejects sent unless send mode is on", async () => {
    m.getUserProfile.mockResolvedValue(prefs({ mode: "draft" }));
    const r = await tools().get("record_follow_up_action")!({ contact_id: "c1", action: "sent", kind: "follow_up" });
    expect(r.isError).toBe(true);
    expect(m.createActivity).not.toHaveBeenCalled();
  });

  it("logs a draft without advancing last activity", async () => {
    m.getUserProfile.mockResolvedValue(prefs({ mode: "draft" }));
    m.getContact.mockResolvedValue({ id: "c1" });
    m.createActivity.mockResolvedValue({ id: "a1" });
    m.listFollowUpSourceActivities.mockResolvedValue([
      { occurredAt: new Date(), data: { type: "follow_up_automation", action: "drafted" } },
    ]);
    const r = json(await tools().get("record_follow_up_action")!({ contact_id: "c1", action: "drafted", kind: "reply", thread_id: "t1" }));
    expect(m.createActivity.mock.calls[0][0].data).toMatchObject({ type: "follow_up_automation", action: "drafted", kind: "reply", thread_id: "t1" });
    expect(m.advanceContactLastActivity).not.toHaveBeenCalled();
    expect(r.actions_today).toBe(1);
    expect(r.remaining_today).toBe(14);
  });

  it("advances last activity when sent", async () => {
    m.getUserProfile.mockResolvedValue(prefs({ mode: "send", send_confirmed_at: "2026-10-12T00:00:00Z" }));
    m.getContact.mockResolvedValue({ id: "c1" });
    m.getDeal.mockResolvedValue({ id: "d1" });
    m.createActivity.mockResolvedValue({ id: "a1" });
    m.listFollowUpSourceActivities.mockResolvedValue([]);
    await tools().get("record_follow_up_action")!({ contact_id: "c1", deal_id: "d1", action: "sent", kind: "follow_up" });
    expect(m.advanceContactLastActivity).toHaveBeenCalled();
    expect(m.advanceDealLastActivity).toHaveBeenCalled();
  });
});
