// worker/src/services/hybridSearch.degraded.test.ts
//
// when embeddings are unavailable, `search` silently falls back
// to full-text only. Callers got results and no signal that recall had dropped.
//
// That is most dangerous on a NEGATIVE result: the scheduled routines use search
// as a duplicate-deal / duplicate-contact guard before writing records, so
// "nothing found" with vectors offline can mean "duplicate not detected" rather
// than "no duplicate exists".
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, generateEmbeddingMock } = vi.hoisted(() => {
  const rpc = vi.fn();
  return { rpcMock: rpc, generateEmbeddingMock: vi.fn() };
});

vi.mock("../db", () => ({
  supabaseAdmin: vi.fn(() => ({ rpc: rpcMock })),
}));

vi.mock("./embeddingAdapter", async () => {
  const actual = await vi.importActual<typeof import("./embeddingAdapter")>("./embeddingAdapter");
  return { ...actual, generateEmbedding: generateEmbeddingMock };
});

import { degradedNote, hybridSearch } from "./hybridSearch";
import { EmbeddingProviderError } from "./embeddingAdapter";

describe("hybridSearch degraded signalling", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    generateEmbeddingMock.mockReset();
    vi.restoreAllMocks();
  });

  it("reports degraded and uses the FTS RPC when embeddings fail", async () => {
    generateEmbeddingMock.mockRejectedValue(new EmbeddingProviderError(401));
    rpcMock.mockResolvedValue({ data: [{ id: "c1" }], error: null });
    vi.spyOn(console, "error").mockImplementation(() => {});

    const { hits, degraded } = await hybridSearch("u-1", "contacts", "acme");

    expect(degraded).toBe(true);
    expect(hits).toHaveLength(1);
    expect(rpcMock).toHaveBeenCalledWith("fts_only_search", expect.anything());
    expect(rpcMock).not.toHaveBeenCalledWith("hybrid_search", expect.anything());
  });

  it("reports degraded even when the fallback itself finds nothing", async () => {
    // The empty case is the one that matters most, and the one that was
    // indistinguishable from a healthy miss before this flag existed.
    generateEmbeddingMock.mockRejectedValue(new EmbeddingProviderError(401));
    rpcMock.mockResolvedValue({ data: [], error: null });
    vi.spyOn(console, "error").mockImplementation(() => {});

    const { hits, degraded } = await hybridSearch("u-1", "contacts", "acme");
    expect(hits).toEqual([]);
    expect(degraded).toBe(true);
  });

  it("is not degraded on the healthy path", async () => {
    generateEmbeddingMock.mockResolvedValue([0.1, 0.2]);
    rpcMock.mockResolvedValue({ data: [{ id: "c1", rrf_score: 0.5 }], error: null });

    const { hits, degraded } = await hybridSearch("u-1", "contacts", "acme");

    expect(degraded).toBe(false);
    expect(hits).toEqual([{ id: "c1", rrfScore: 0.5 }]);
    expect(rpcMock).toHaveBeenCalledWith("hybrid_search", expect.anything());
  });

  it("is not degraded when the vector RPC itself errors", async () => {
    // An RPC error is a different failure from "no vector recall available";
    // conflating them would cry wolf on every transient database blip.
    generateEmbeddingMock.mockResolvedValue([0.1]);
    rpcMock.mockResolvedValue({ data: null, error: { message: "boom" } });
    vi.spyOn(console, "error").mockImplementation(() => {});

    const { hits, degraded } = await hybridSearch("u-1", "contacts", "acme");
    expect(hits).toEqual([]);
    expect(degraded).toBe(false);
  });
});

describe("degradedNote", () => {
  it("adds nothing on the healthy path, so responses are unchanged", () => {
    expect(degradedNote(false)).toEqual({});
  });

  it("warns against trusting an empty result as a duplicate check", () => {
    const note = degradedNote(true);
    expect(note.degraded).toBe(true);
    expect(note.degraded_reason).toBe("semantic_search_unavailable");
    expect(String(note.degraded_detail)).toMatch(/duplicate check/i);
    expect(String(note.degraded_detail)).toMatch(/inconclusive/i);
  });
});
