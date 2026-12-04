import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../env";

const {
  createDocumentMock,
  deleteDocumentMock,
  createSignedUploadUrlMock,
} = vi.hoisted(() => ({
  createDocumentMock: vi.fn(),
  deleteDocumentMock: vi.fn(),
  createSignedUploadUrlMock: vi.fn(),
}));

vi.mock("../middleware/auth", () => ({
  authMiddleware: async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    c.set("userId", "user-1");
    await next();
  },
}));

vi.mock("../storage", () => ({
  storage: {
    createDocument: createDocumentMock,
    deleteDocument: deleteDocumentMock,
    getDocument: vi.fn(),
    triggerDocumentParse: vi.fn(),
  },
}));

vi.mock("../db", () => ({
  supabaseAdmin: () => ({
    storage: {
      from: () => ({ createSignedUploadUrl: createSignedUploadUrlMock }),
    },
  }),
}));

import app from "./documents";
import {
  DOCX_DOCUMENT_MIME_TYPE,
  PDF_DOCUMENT_MIME_TYPE,
  UNSUPPORTED_DOCUMENT_TYPE_ERROR,
} from "../services/documentMime";

const ENV = {} as Env;

function upload(body: Record<string, unknown>) {
  return app.request(
    "/upload",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer test",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    ENV,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  createDocumentMock.mockResolvedValue({ id: "doc-1" });
  createSignedUploadUrlMock.mockResolvedValue({
    data: {
      signedUrl: "https://storage.test/upload",
      token: "upload-token",
      path: "documents/user-1/file",
    },
    error: null,
  });
});

describe("POST /api/documents/upload MIME contract", () => {
  it.each([
    ["deck.PDF", PDF_DOCUMENT_MIME_TYPE],
    ["proposal.docx", DOCX_DOCUMENT_MIME_TYPE],
  ])("infers %s when the browser omits MIME", async (filename, expectedMimeType) => {
    const response = await upload({ filename, fileSize: 42 });

    expect(response.status).toBe(200);
    expect(createDocumentMock).toHaveBeenCalledWith(expect.objectContaining({
      userId: "user-1",
      filename,
      mimeType: expectedMimeType,
      processingStatus: "pending",
    }));
    expect(createSignedUploadUrlMock).toHaveBeenCalledTimes(1);
  });

  it("treats a blank MIME as omitted and infers from the filename", async () => {
    const response = await upload({ filename: "deck.pdf", mimeType: "   " });

    expect(response.status).toBe(200);
    expect(createDocumentMock).toHaveBeenCalledWith(expect.objectContaining({
      mimeType: PDF_DOCUMENT_MIME_TYPE,
    }));
  });

  it.each([
    ["notes.txt", undefined],
    ["deck.pdf", "text/plain"],
    ["deck.pdf", DOCX_DOCUMENT_MIME_TYPE],
  ])("rejects unsupported or conflicting type for %s before row creation", async (filename, mimeType) => {
    const response = await upload({ filename, ...(mimeType ? { mimeType } : {}) });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: UNSUPPORTED_DOCUMENT_TYPE_ERROR,
    });
    expect(createDocumentMock).not.toHaveBeenCalled();
    expect(createSignedUploadUrlMock).not.toHaveBeenCalled();
  });
});
