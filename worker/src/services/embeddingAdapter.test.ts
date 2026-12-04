// worker/src/services/embeddingAdapter.test.ts
//
// the adapter used to splice the provider's raw error body into
// the thrown message, and that message reached tenants' MCP clients. OpenAI's
// 401 echoes the offending key with only the middle masked, so the prefix and
// trailing characters survived.
//
// These tests pin the boundary: the body is logged server-side where triage
// needs it, and never appears in what the caller can see. All key-shaped strings
// here are fake sentinels.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getEnvMock } = vi.hoisted(() => ({ getEnvMock: vi.fn() }));
vi.mock("../db", () => ({ getEnv: getEnvMock }));

import {
  EmbeddingProviderError,
  generateEmbedding,
  generateEmbeddings,
  isEmbeddingEnabled,
} from "./embeddingAdapter";

const FAKE_KEY = "sk-proj-FAKESENTINELDONOTUSE1234";

/** The real shape of the 401 that took CloseDeals search down, with a fake key. */
const OPENAI_401_BODY = JSON.stringify({
  error: {
    message: `Incorrect API key provided: ${FAKE_KEY}. You can find your API key at https://platform.openai.com/account/api-keys.`,
    type: "invalid_request_error",
    code: "invalid_api_key",
  },
});

describe("generateEmbeddings error handling", () => {
  beforeEach(() => {
    // restoreAllMocks first: it clears implementations, so setting the env mock
    // before it would silently undo the setup.
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    getEnvMock.mockReset();
    getEnvMock.mockReturnValue({ OPENAI_API_KEY: "fake-key-for-test" });
  });

  it("never puts the provider error body in the thrown message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(OPENAI_401_BODY, { status: 401 })),
    );
    // Spy only to keep the expected error off the test output; the "logs the
    // full body server-side" case below is what asserts on it.
    vi.spyOn(console, "error").mockImplementation(() => {});

    let caught: unknown;
    try {
      await generateEmbeddings(["hello"]);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EmbeddingProviderError);
    const message = String((caught as Error).message);
    expect(message).not.toContain(FAKE_KEY);
    expect(message).not.toContain("sk-proj-");
    expect(message).not.toContain("Incorrect API key");
    // Status is the one thing callers legitimately need, to decide on degrading.
    expect((caught as EmbeddingProviderError).status).toBe(401);
  });

  it("still logs the full body server-side, where triage needs it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(OPENAI_401_BODY, { status: 401 })),
    );
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(generateEmbeddings(["hello"])).rejects.toBeInstanceOf(EmbeddingProviderError);

    expect(consoleSpy.mock.calls.flat().join(" ")).toContain(FAKE_KEY);
  });

  it("classifies 401 and 403 as auth failures and 429/500 as not", () => {
    expect(new EmbeddingProviderError(401).isAuthFailure).toBe(true);
    expect(new EmbeddingProviderError(403).isAuthFailure).toBe(true);
    expect(new EmbeddingProviderError(429).isAuthFailure).toBe(false);
    expect(new EmbeddingProviderError(500).isAuthFailure).toBe(false);
  });

  it("survives an unreadable error body rather than masking the real failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        text: () => Promise.reject(new Error("stream closed")),
      }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(generateEmbeddings(["hello"])).rejects.toMatchObject({ status: 502 });
  });

  it("returns the embedding vectors on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            data: [{ embedding: [0.1, 0.2], index: 0, object: "embedding" }],
            model: "text-embedding-3-large",
            usage: { prompt_tokens: 1, total_tokens: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    await expect(generateEmbedding("hello")).resolves.toEqual([0.1, 0.2]);
  });

  it("throws a plain error, not a provider error, when the key is missing", async () => {
    getEnvMock.mockReturnValue({});
    await expect(generateEmbeddings(["hello"])).rejects.toThrow(/OPENAI_API_KEY not set/);
  });

  it("reports embedding disabled outside a request scope instead of throwing", () => {
    getEnvMock.mockImplementation(() => {
      throw new Error("no async local storage scope");
    });
    expect(isEmbeddingEnabled()).toBe(false);
  });
});
