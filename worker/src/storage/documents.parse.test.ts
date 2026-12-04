import { beforeEach, describe, expect, it, vi } from "vitest";

const { invokeMock, maybeSingleMock, singleMock, updateMock, supabaseMock } =
  vi.hoisted(() => {
    const invoke = vi.fn();
    const maybeSingle = vi.fn();
    const single = vi.fn();
    const update = vi.fn();
    const chain: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const method of [
      "from",
      "select",
      "insert",
      "delete",
      "eq",
      "is",
      "contains",
      "order",
      "limit",
    ]) {
      chain[method] = vi.fn(() => chain);
    }
    chain.update = update.mockImplementation(() => chain);
    chain.maybeSingle = maybeSingle;
    chain.single = single;

    return {
      invokeMock: invoke,
      maybeSingleMock: maybeSingle,
      singleMock: single,
      updateMock: update,
      supabaseMock: {
        ...chain,
        functions: { invoke },
      },
    };
  });

vi.mock("../db", () => ({
  supabaseAdmin: () => supabaseMock,
}));

vi.mock("../services/entityEmbedding", () => ({
  updateEntityEmbedding: vi.fn(),
}));

import { triggerDocumentParse } from "./documents";
import {
  DOCX_DOCUMENT_MIME_TYPE,
  UNSUPPORTED_DOCUMENT_TYPE_ERROR,
} from "../services/documentMime";

function row(
  status: string,
  processingError: string | null = null,
  overrides: Record<string, unknown> = {},
) {
  return {
    id: "doc-1",
    user_id: "user-1",
    filename: "deck.pdf",
    storage_path: "documents/user-1/deck.pdf",
    mime_type: "application/pdf",
    file_size: 100,
    description: null,
    tags: [],
    processing_status: status,
    processing_error: processingError,
    chunk_count: status === "ready" ? 2 : 0,
    created_at: "2026-08-20T00:00:00Z",
    updated_at: "2026-08-20T00:00:00Z",
    deleted_at: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("triggerDocumentParse", () => {
  it("uses the edge function's camelCase contract and verifies ready state", async () => {
    maybeSingleMock
      .mockResolvedValueOnce({ data: row("pending"), error: null })
      .mockResolvedValueOnce({ data: row("ready"), error: null });
    singleMock.mockResolvedValue({ data: row("processing"), error: null });
    invokeMock.mockResolvedValue({
      data: { success: true, chunkCount: 2 },
      error: null,
    });

    await expect(triggerDocumentParse("doc-1", "user-1")).resolves.toEqual({
      success: true,
    });
    expect(invokeMock).toHaveBeenCalledWith("documents-parse", {
      body: {
        documentId: "doc-1",
        userId: "user-1",
        storagePath: "documents/user-1/deck.pdf",
        mimeType: "application/pdf",
        filename: "deck.pdf",
      },
    });
  });

  it("treats a structured parser failure as failure even without a transport error", async () => {
    maybeSingleMock.mockResolvedValueOnce({ data: row("pending"), error: null });
    singleMock.mockResolvedValue({ data: row("processing"), error: null });
    invokeMock.mockResolvedValue({
      data: { success: false, error: "Parsed document is empty" },
      error: null,
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(triggerDocumentParse("doc-1", "user-1")).resolves.toEqual({
      success: false,
      error: "Parsed document is empty",
    });
    expect(updateMock).toHaveBeenLastCalledWith(expect.objectContaining({
      processing_status: "error",
      processing_error: "Parsed document is empty",
    }));
    errorSpy.mockRestore();
  });

  it("infers and persists the DOCX MIME type before invoking the parser", async () => {
    const pendingDocx = row("pending", null, {
      filename: "proposal.DOCX",
      mime_type: null,
      storage_path: "documents/user-1/proposal.DOCX",
    });
    maybeSingleMock
      .mockResolvedValueOnce({ data: pendingDocx, error: null })
      .mockResolvedValueOnce({
        data: row("ready", null, {
          filename: "proposal.DOCX",
          mime_type: DOCX_DOCUMENT_MIME_TYPE,
          storage_path: "documents/user-1/proposal.DOCX",
        }),
        error: null,
      });
    singleMock.mockResolvedValue({ data: row("processing"), error: null });
    invokeMock.mockResolvedValue({ data: { success: true, chunkCount: 1 }, error: null });

    await expect(triggerDocumentParse("doc-1", "user-1")).resolves.toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({
      processing_status: "processing",
      mime_type: DOCX_DOCUMENT_MIME_TYPE,
    }));
    expect(invokeMock).toHaveBeenCalledWith("documents-parse", {
      body: expect.objectContaining({
        mimeType: DOCX_DOCUMENT_MIME_TYPE,
        filename: "proposal.DOCX",
      }),
    });
  });

  it("rejects an unknown document type before any parse mutation or invocation", async () => {
    maybeSingleMock.mockResolvedValueOnce({
      data: row("pending", null, {
        filename: "notes.txt",
        mime_type: null,
        storage_path: "documents/user-1/notes.txt",
      }),
      error: null,
    });

    await expect(triggerDocumentParse("doc-1", "user-1")).resolves.toEqual({
      success: false,
      error: UNSUPPORTED_DOCUMENT_TYPE_ERROR,
    });
    expect(updateMock).not.toHaveBeenCalled();
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
