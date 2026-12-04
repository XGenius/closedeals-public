import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import { createHash } from "node:crypto";

const {
  createDocumentMock,
  updateDocumentMock,
  getDocumentMock,
  findDocumentByTagMock,
  findUniqueDocumentByTagsMock,
  createDocumentChunksMock,
  deleteDocumentChunksMock,
  deleteDocumentMock,
  triggerDocumentParseMock,
  uploadFileMock,
} = vi.hoisted(() => ({
  createDocumentMock: vi.fn(),
  updateDocumentMock: vi.fn(),
  getDocumentMock: vi.fn(),
  findDocumentByTagMock: vi.fn(),
  findUniqueDocumentByTagsMock: vi.fn(),
  createDocumentChunksMock: vi.fn(),
  deleteDocumentChunksMock: vi.fn(),
  deleteDocumentMock: vi.fn(),
  triggerDocumentParseMock: vi.fn(),
  uploadFileMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    createDocument: createDocumentMock,
    updateDocument: updateDocumentMock,
    getDocument: getDocumentMock,
    findDocumentByTag: findDocumentByTagMock,
    findUniqueDocumentByTags: findUniqueDocumentByTagsMock,
    createDocumentChunks: createDocumentChunksMock,
    deleteDocumentChunks: deleteDocumentChunksMock,
    deleteDocument: deleteDocumentMock,
    triggerDocumentParse: triggerDocumentParseMock,
    listDocuments: vi.fn(),
  },
}));

vi.mock("../../services/objectStorage", () => ({
  uploadFile: uploadFileMock,
}));

import { registerDocumentTools } from "./documents";

type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function uploadHandler(): ToolHandler {
  const handlers = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, handler: ToolHandler) {
      handlers.set(name, handler);
    },
  };
  registerDocumentTools(server as unknown as McpServer, "user-1");
  return handlers.get("upload_document")!;
}

function document(overrides: Record<string, unknown> = {}) {
  return {
    id: "candidate-1",
    userId: "user-1",
    filename: "playbook.txt",
    storagePath: "documents/user-1/candidate-playbook.txt",
    mimeType: "text/plain",
    fileSize: 10,
    description: null,
    tags: [],
    processingStatus: "pending",
    processingError: null,
    chunkCount: 0,
    createdAt: new Date("2026-08-20T00:00:00Z"),
    updatedAt: new Date("2026-08-20T00:00:00Z"),
    deletedAt: null,
    ...overrides,
  };
}

function sha256(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

let documents: Map<string, ReturnType<typeof document>>;

beforeEach(() => {
  vi.clearAllMocks();
  documents = new Map();
  findDocumentByTagMock.mockResolvedValue(undefined);
  findUniqueDocumentByTagsMock.mockResolvedValue(undefined);
  createDocumentMock.mockImplementation(async (input: Record<string, unknown>) => {
    const created = document({ ...input, id: "candidate-1" });
    documents.set(created.id, created);
    return created;
  });
  updateDocumentMock.mockImplementation(
    async (id: string, _userId: string, patch: Record<string, unknown>) => {
      const updated = document({ ...documents.get(id), ...patch, id });
      documents.set(id, updated);
      return updated;
    },
  );
  getDocumentMock.mockImplementation(async (id: string) => documents.get(id));
  createDocumentChunksMock.mockResolvedValue([]);
  deleteDocumentChunksMock.mockResolvedValue(undefined);
  deleteDocumentMock.mockImplementation(async (id: string) => {
    documents.delete(id);
  });
  uploadFileMock.mockResolvedValue({ success: true });
  triggerDocumentParseMock.mockImplementation(async (id: string) => {
    documents.set(id, document({ ...documents.get(id), id, processingStatus: "ready" }));
    return { success: true };
  });
});

describe("upload_document replacement safety", () => {
  it.each(["ready", "processing"])(
    "short-circuits an unchanged checksum revision in %s state",
    async (processingStatus) => {
      const content = "unchanged content";
      const old = document({
        id: "old-1",
        processingStatus,
        tags: [
          "connector_key:v1%7Cmicrosoft_365%7Ctenant-1%7Clibrary-1%7Cobject-1",
          `connector_content_sha256:${sha256(content)}`,
        ],
      });
      findDocumentByTagMock.mockResolvedValue(old);

      const result = await uploadHandler()({
        filename: "playbook.txt",
        content_text: content,
        source_provider: "m365",
        source_account_id: "tenant-1",
        source_namespace_id: "library-1",
        source_container_id: "folder-1",
        source_object_id: "object-1",
      });

      expect(result.isError).toBeFalsy();
      expect(JSON.parse(result.content[0].text)).toMatchObject({
        duplicate: true,
        in_progress: processingStatus === "processing",
      });
      expect(createDocumentMock).not.toHaveBeenCalled();
    },
  );

  it("finds and upgrades one legacy container-keyed row after a folder move", async () => {
    const content = "unchanged moved content";
    const legacyKey = "v1|microsoft_365|tenant-1|old-folder|object-1";
    const canonicalKey = "v1|microsoft_365|tenant-1|library-1|object-1";
    const old = document({
      id: "old-1",
      processingStatus: "ready",
      tags: [
        `connector_key:${encodeURIComponent(legacyKey)}`,
        "connector_provider:microsoft_365",
        "connector_account_id:tenant-1",
        "connector_container_id:old-folder",
        "connector_object_id:object-1",
        "connector_version:v1",
      ],
    });
    documents.set(old.id, old);
    findUniqueDocumentByTagsMock.mockResolvedValue(old);

    const result = await uploadHandler()({
      filename: "playbook.txt",
      content_text: content,
      source_provider: "m365",
      source_account_id: "tenant-1",
      source_namespace_id: "library-1",
      source_container_id: "new-folder",
      source_object_id: "object-1",
      source_version: "v1",
    });

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      duplicate: true,
      identity_upgraded: true,
      source: {
        key: canonicalKey,
        namespace_id: "library-1",
        source_namespace_id: "library-1",
        container_id: "new-folder",
      },
    });
    expect(createDocumentMock).not.toHaveBeenCalled();
    expect(findUniqueDocumentByTagsMock).toHaveBeenCalledWith(
      "user-1",
      expect.arrayContaining([
        "connector_provider:microsoft_365",
        "connector_account_id:tenant-1",
        "connector_object_id:object-1",
      ]),
    );
    const upgradedTags = updateDocumentMock.mock.calls[0][2].tags as string[];
    expect(upgradedTags).toContain(`connector_key:${encodeURIComponent(canonicalKey)}`);
    expect(upgradedTags).toContain("connector_namespace_id:library-1");
    expect(upgradedTags).toContain("connector_source_namespace_id:library-1");
    expect(upgradedTags).toContain("connector_container_id:new-folder");
    expect(upgradedTags).not.toContain(`connector_key:${encodeURIComponent(legacyKey)}`);
    expect(upgradedTags).not.toContain("connector_container_id:old-folder");
  });

  it("normalizes the Google Workspace suite alias to the file lane", async () => {
    const result = await uploadHandler()({
      filename: "playbook.txt",
      content_text: "sales context",
      source_provider: "google_workspace",
      source_account_id: "account-1",
      source_namespace_id: "drive-1",
      source_container_id: "folder-1",
      source_object_id: "file-1",
      source_version: "v1",
    });

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      source: {
        provider: "google_drive",
        key: "v1|google_drive|account-1|drive-1|file-1",
        namespace_id: "drive-1",
        source_namespace_id: "drive-1",
        container_id: "folder-1",
      },
    });
  });

  it("refreshes a mutable source when its checksum changes", async () => {
    const old = document({
      id: "old-1",
      processingStatus: "ready",
      tags: [
        "connector_key:v1%7Cmicrosoft_365%7Ctenant-1%7Clibrary-1%7Cobject-1",
        `connector_content_sha256:${sha256("old content")}`,
      ],
    });
    documents.set(old.id, old);
    findDocumentByTagMock.mockResolvedValue(old);

    const result = await uploadHandler()({
      filename: "playbook.txt",
      content_text: "new content",
      source_provider: "m365",
      source_account_id: "tenant-1",
      source_namespace_id: "library-1",
      source_container_id: "folder-1",
      source_object_id: "object-1",
    });

    expect(result.isError).toBeFalsy();
    expect(createDocumentMock).toHaveBeenCalledTimes(1);
    const promotedTags = (updateDocumentMock.mock.calls.find(
      (call) => (call[2] as Record<string, unknown>).tags,
    )?.[2] as { tags: string[] }).tags;
    expect(promotedTags).toContain(
      `connector_content_sha256:${sha256("new content")}`,
    );
    expect(deleteDocumentMock).toHaveBeenCalledWith("old-1", "user-1");
  });

  it("retries a canonical source whose first ingestion ended in error", async () => {
    const content = "retry content";
    const failed = document({
      id: "old-1",
      processingStatus: "error",
      processingError: "previous parser failure",
      tags: [
        "keep-me",
        "connector_key:v1%7Cmicrosoft_365%7Ctenant-1%7Clibrary-1%7Cobject-1",
        `connector_content_sha256:${sha256(content)}`,
      ],
    });
    documents.set(failed.id, failed);
    findDocumentByTagMock.mockResolvedValue(failed);

    const result = await uploadHandler()({
      filename: "playbook.txt",
      content_text: content,
      source_provider: "m365",
      source_account_id: "tenant-1",
      source_namespace_id: "library-1",
      source_container_id: "folder-1",
      source_object_id: "object-1",
    });

    expect(result.isError).toBeFalsy();
    expect(createDocumentMock).toHaveBeenCalledTimes(1);
    expect(deleteDocumentMock).toHaveBeenCalledWith("old-1", "user-1");
    const createdTags = createDocumentMock.mock.calls[0][0].tags as string[];
    expect(createdTags).toContain("keep-me");
  });

  it("invokes the binary parser before reporting a ready upload", async () => {
    const result = await uploadHandler()({
      filename: "deck.pdf",
      content_base64: btoa("pdf bytes"),
    });

    expect(result.isError).toBeFalsy();
    expect(uploadFileMock).toHaveBeenCalledTimes(1);
    expect(triggerDocumentParseMock).toHaveBeenCalledWith("candidate-1", "user-1");
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      document: { processing_status: "ready" },
      message: "Document uploaded, parsed, and ready for RAG",
    });
  });

  it("keeps the old revision and its custom tags until the replacement is ready", async () => {
    const sourceKey = "v1|microsoft_365|tenant-1|library-1|object-1";
    const keyTag = `connector_key:${encodeURIComponent(sourceKey)}`;
    const old = document({
      id: "old-1",
      filename: "old.txt",
      description: "Existing description",
      processingStatus: "ready",
      tags: [
        "sales-playbook",
        keyTag,
        "connector_provider:microsoft_365",
        "connector_version:v1",
      ],
    });
    documents.set(old.id, old);
    findDocumentByTagMock.mockResolvedValue(old);

    const result = await uploadHandler()({
      filename: "new.txt",
      content_text: "replacement content",
      tags: ["reviewed"],
      source_provider: "m365",
      source_account_id: "tenant-1",
      source_namespace_id: "library-1",
      source_container_id: "folder-1",
      source_object_id: "object-1",
      source_version: "v2",
    });

    expect(result.isError).toBeFalsy();
    const stagedTags = createDocumentMock.mock.calls[0][0].tags as string[];
    expect(stagedTags).toEqual(expect.arrayContaining([
      "sales-playbook",
      "reviewed",
      "connector_version:v2",
    ]));
    expect(stagedTags).not.toContain(keyTag);
    expect(stagedTags).not.toContain("connector_version:v1");

    const promotion = updateDocumentMock.mock.calls.find(
      (call) => (call[2] as Record<string, unknown>).tags,
    );
    expect((promotion?.[2] as { tags: string[] }).tags).toContain(keyTag);
    expect(deleteDocumentChunksMock).toHaveBeenCalledWith("old-1");
    expect(deleteDocumentMock).toHaveBeenCalledWith("old-1", "user-1");
  });

  it("does not touch the searchable old revision when replacement chunking fails", async () => {
    const old = document({
      id: "old-1",
      processingStatus: "ready",
      tags: [
        "sales-playbook",
        "connector_key:v1%7Cmicrosoft_365%7Ctenant-1%7Clibrary-1%7Cobject-1",
        "connector_version:v1",
      ],
    });
    documents.set(old.id, old);
    findDocumentByTagMock.mockResolvedValue(old);
    createDocumentChunksMock.mockRejectedValue(new Error("embedding failed"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await uploadHandler()({
      filename: "new.txt",
      content_text: "replacement content",
      source_provider: "m365",
      source_account_id: "tenant-1",
      source_namespace_id: "library-1",
      source_container_id: "folder-1",
      source_object_id: "object-1",
      source_version: "v2",
    });

    expect(result.isError).toBe(true);
    expect(documents.get("old-1")).toEqual(old);
    expect(deleteDocumentChunksMock).not.toHaveBeenCalledWith("old-1");
    expect(deleteDocumentMock).not.toHaveBeenCalledWith("old-1", "user-1");
    expect(deleteDocumentChunksMock).toHaveBeenCalledWith("candidate-1");
    expect(deleteDocumentMock).toHaveBeenCalledWith("candidate-1", "user-1");
    errorSpy.mockRestore();
  });

  it("does not touch the searchable old revision when binary parsing fails", async () => {
    const old = document({
      id: "old-1",
      filename: "old.pdf",
      mimeType: "application/pdf",
      processingStatus: "ready",
      tags: [
        "customer-facing",
        "connector_key:v1%7Cmicrosoft_365%7Ctenant-1%7Clibrary-1%7Cobject-1",
        "connector_version:v1",
      ],
    });
    documents.set(old.id, old);
    findDocumentByTagMock.mockResolvedValue(old);
    triggerDocumentParseMock.mockResolvedValue({
      success: false,
      error: "parser unavailable",
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await uploadHandler()({
      filename: "new.pdf",
      content_base64: btoa("replacement pdf"),
      source_provider: "m365",
      source_account_id: "tenant-1",
      source_namespace_id: "library-1",
      source_container_id: "folder-1",
      source_object_id: "object-1",
      source_version: "v2",
    });

    expect(result.isError).toBe(true);
    expect(documents.get("old-1")).toEqual(old);
    expect(deleteDocumentChunksMock).not.toHaveBeenCalledWith("old-1");
    expect(deleteDocumentMock).not.toHaveBeenCalledWith("old-1", "user-1");
    expect(deleteDocumentChunksMock).toHaveBeenCalledWith("candidate-1");
    expect(deleteDocumentMock).toHaveBeenCalledWith("candidate-1", "user-1");
    errorSpy.mockRestore();
  });

  it("does not touch the searchable old revision when binary upload fails", async () => {
    const old = document({
      id: "old-1",
      filename: "old.pdf",
      mimeType: "application/pdf",
      processingStatus: "ready",
      tags: [
        "customer-facing",
        "connector_key:v1%7Cmicrosoft_365%7Ctenant-1%7Clibrary-1%7Cobject-1",
        "connector_version:v1",
      ],
    });
    documents.set(old.id, old);
    findDocumentByTagMock.mockResolvedValue(old);
    uploadFileMock.mockResolvedValue({ success: false, error: "storage unavailable" });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await uploadHandler()({
      filename: "new.pdf",
      content_base64: btoa("replacement pdf"),
      source_provider: "m365",
      source_account_id: "tenant-1",
      source_namespace_id: "library-1",
      source_container_id: "folder-1",
      source_object_id: "object-1",
      source_version: "v2",
    });

    expect(result.isError).toBe(true);
    expect(triggerDocumentParseMock).not.toHaveBeenCalled();
    expect(documents.get("old-1")).toEqual(old);
    expect(deleteDocumentChunksMock).not.toHaveBeenCalledWith("old-1");
    expect(deleteDocumentMock).not.toHaveBeenCalledWith("old-1", "user-1");
    expect(deleteDocumentChunksMock).toHaveBeenCalledWith("candidate-1");
    expect(deleteDocumentMock).toHaveBeenCalledWith("candidate-1", "user-1");
    errorSpy.mockRestore();
  });
});

describe("delete_document", () => {
  function deleteTool() {
    const tools = new Map<string, { config: { description?: string; annotations?: Record<string, unknown> }; handler: ToolHandler }>();
    const server = {
      registerTool(name: string, config: never, handler: ToolHandler) {
        tools.set(name, { config, handler });
      },
    };
    registerDocumentTools(server as unknown as McpServer, "user-1");
    return tools.get("delete_document")!;
  }

  it("says the delete is permanent and is annotated destructive", () => {
    const { config } = deleteTool();
    expect(config.description).toMatch(/permanently/i);
    expect(config.description).toContain("restore_record");
    expect(config.annotations?.destructiveHint).toBe(true);
  });

  it("reports the delete as irreversible", async () => {
    documents.set("doc-1", document({ id: "doc-1" }));
    const result = await deleteTool().handler({ document_id: "doc-1" });
    const body = JSON.parse(result.content[0].text);
    expect(body.success).toBe(true);
    expect(body.reversible).toBe(false);
    expect(deleteDocumentChunksMock).toHaveBeenCalledWith("doc-1");
  });
});
