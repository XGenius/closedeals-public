import { beforeEach, describe, expect, it, vi } from "vitest";

// Rows each table "contains". A select().eq().eq().maybeSingle() lookup matches on id and user_id.
const state = vi.hoisted(() => ({
  rows: {} as Record<string, Array<Record<string, unknown>>>,
  links: {} as Record<string, Array<Record<string, unknown>>>,
  upserts: [] as Array<{ table: string; payload: unknown }>,
}));

vi.mock("../db", () => ({
  supabaseAdmin: () => ({
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const builder: any = {
        select: () => builder,
        eq: (col: string, val: unknown) => {
          filters[col] = val;
          return builder;
        },
        maybeSingle: async () => {
          const hit = (state.rows[table] ?? []).find((r) =>
            Object.entries(filters).every(([k, v]) => r[k] === v),
          );
          return { data: hit ? { id: hit.id } : null, error: null };
        },
        upsert: (payload: unknown) => {
          state.upserts.push({ table, payload });
          return { select: () => ({ maybeSingle: async () => ({ data: payload, error: null }) }) };
        },
        // Awaited link-table select: returns joined contact rows for the filtered parent id
        then(resolve: (v: unknown) => void) {
          resolve({ data: state.links[table] ?? [], error: null });
        },
      };
      return builder;
    },
  }),
}));

vi.mock("../services/embeddingSync", () => ({ syncEmbeddingAsync: vi.fn() }));

import { addContactToDeal, getDealContacts, removeContactFromDeal } from "./deals";
import { addMeetingAttendee, getMeetingAttendees } from "./meetings";

beforeEach(() => {
  state.upserts.length = 0;
  state.rows = {
    contacts: [
      { id: "c-mine", user_id: "u1" },
      { id: "c-foreign", user_id: "u2" },
    ],
    deals: [{ id: "d1", user_id: "u1" }],
    meetings: [{ id: "m1", user_id: "u1" }],
  };
  state.links = {
    deal_contacts: [
      { contact: { id: "c-mine", user_id: "u1", deleted_at: null, data: {} } },
      { contact: { id: "c-foreign", user_id: "u2", deleted_at: null, data: {} } },
    ],
    meeting_attendees: [
      { contact: { id: "c-mine", user_id: "u1", deleted_at: null, data: {} } },
      { contact: { id: "c-foreign", user_id: "u2", deleted_at: null, data: {} } },
    ],
  };
});

describe("addContactToDeal ownership", () => {
  it("rejects a contact owned by another user", async () => {
    await expect(addContactToDeal({ dealId: "d1", contactId: "c-foreign" } as never, "u1")).rejects.toThrow(
      "Contact c-foreign not found",
    );
    expect(state.upserts).toHaveLength(0);
  });

  it("rejects a deal owned by another user", async () => {
    await expect(addContactToDeal({ dealId: "d1", contactId: "c-mine" } as never, "u2")).rejects.toThrow(
      "Contact c-mine not found",
    );
    state.rows.contacts.push({ id: "c-u2", user_id: "u2" });
    await expect(addContactToDeal({ dealId: "d1", contactId: "c-u2" } as never, "u2")).rejects.toThrow(
      "Deal d1 not found",
    );
  });

  it("links an owned contact to an owned deal", async () => {
    await addContactToDeal({ dealId: "d1", contactId: "c-mine" } as never, "u1");
    expect(state.upserts).toHaveLength(1);
  });
});

describe("removeContactFromDeal ownership", () => {
  it("rejects a deal owned by another user", async () => {
    await expect(removeContactFromDeal("d1", "c-mine", "u2")).rejects.toThrow("Deal d1 not found");
  });
});

describe("getDealContacts ownership", () => {
  it("drops contacts owned by another user", async () => {
    const contacts = await getDealContacts("d1", "u1");
    expect(contacts.map((c) => c.id)).toEqual(["c-mine"]);
  });
});

describe("addMeetingAttendee ownership", () => {
  it("rejects a contact owned by another user", async () => {
    await expect(addMeetingAttendee({ meetingId: "m1", contactId: "c-foreign" } as never, "u1")).rejects.toThrow(
      "Contact c-foreign not found",
    );
    expect(state.upserts).toHaveLength(0);
  });

  it("rejects a meeting owned by another user", async () => {
    state.rows.contacts.push({ id: "c-u2", user_id: "u2" });
    await expect(addMeetingAttendee({ meetingId: "m1", contactId: "c-u2" } as never, "u2")).rejects.toThrow(
      "Meeting m1 not found",
    );
  });

  it("links an owned contact to an owned meeting", async () => {
    await addMeetingAttendee({ meetingId: "m1", contactId: "c-mine" } as never, "u1");
    expect(state.upserts).toHaveLength(1);
  });
});

describe("getMeetingAttendees ownership", () => {
  it("drops contacts owned by another user", async () => {
    const contacts = await getMeetingAttendees("m1", "u1");
    expect(contacts.map((c) => c.id)).toEqual(["c-mine"]);
  });
});
