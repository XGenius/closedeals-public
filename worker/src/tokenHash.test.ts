import { describe, expect, it } from "vitest";
import { hashToken, tokenLookupValues, TOKEN_HASH_PREFIX } from "./tokenHash";

describe("token hashing", () => {
  it("produces the same digest Postgres sha256() does", async () => {
    // encode(sha256(convert_to('abc', 'UTF8')), 'hex')
    expect(await hashToken("abc")).toBe(
      "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("matches a presented secret by digest, and by raw value only for legacy rows", async () => {
    const values = await tokenLookupValues("abc");
    expect(values).toEqual([await hashToken("abc"), "abc"]);
  });

  it("never lets a stored digest stand in for the secret", async () => {
    const stored = await hashToken("abc");
    const values = await tokenLookupValues(stored);
    expect(values).toEqual([await hashToken(stored)]);
    expect(values).not.toContain(stored);
    expect(stored.startsWith(TOKEN_HASH_PREFIX)).toBe(true);
  });

  it("keeps a hostile value out of the lookup list", async () => {
    const hostile = 'a","sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(await tokenLookupValues(hostile)).toEqual([await hashToken(hostile)]);
  });
});
