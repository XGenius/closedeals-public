import { beforeEach, describe, expect, it, vi } from "vitest";

const storageMock = vi.hoisted(() => ({
  getOpenDealIdsForContact: vi.fn(),
  getDeal: vi.fn(),
}));

vi.mock("../../storage", () => ({ storage: storageMock }));

import { assertEmailDealsExist, createEmailDealResolver } from "./import";

describe("email to deal linking", () => {
  beforeEach(() => {
    storageMock.getOpenDealIdsForContact.mockReset();
    storageMock.getDeal.mockReset();
  });

  it("links to the contact's only open deal", async () => {
    storageMock.getOpenDealIdsForContact.mockResolvedValue(["deal-1"]);
    const resolve = createEmailDealResolver("user-1");
    expect(await resolve("contact-1")).toBe("deal-1");
    expect(await resolve("contact-1")).toBe("deal-1");
    expect(storageMock.getOpenDealIdsForContact).toHaveBeenCalledTimes(1);
  });

  it("leaves the email unlinked when the contact has none or several open deals", async () => {
    storageMock.getOpenDealIdsForContact
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(["deal-1", "deal-2"]);
    const resolve = createEmailDealResolver("user-1");
    expect(await resolve("no-deals")).toBeNull();
    expect(await resolve("two-deals")).toBeNull();
  });

  it("prefers an explicit deal_id without looking up open deals", async () => {
    const resolve = createEmailDealResolver("user-1");
    expect(await resolve("contact-1", "deal-9")).toBe("deal-9");
    expect(storageMock.getOpenDealIdsForContact).not.toHaveBeenCalled();
  });

  it("rejects the batch when an explicit deal_id is not the caller's", async () => {
    storageMock.getDeal.mockResolvedValueOnce({ id: "deal-1" }).mockResolvedValueOnce(undefined);
    await expect(
      assertEmailDealsExist("user-1", [{ deal_id: "deal-1" }, {}, { deal_id: "nope" }]),
    ).rejects.toThrow("Deal nope not found");
    await expect(assertEmailDealsExist("user-1", [{}])).resolves.toBeUndefined();
  });
});
