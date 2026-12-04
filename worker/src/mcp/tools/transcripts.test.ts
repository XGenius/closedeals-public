import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";

const {
  checkProcessedTranscriptMock,
  findUniqueProcessedTranscriptBySourceMock,
  logProcessedTranscriptMock,
  updateProcessedTranscriptMock,
  getUserProfileMock,
  createUserProfileMock,
  updateUserProfileMock,
} = vi.hoisted(() => ({
  checkProcessedTranscriptMock: vi.fn(),
  findUniqueProcessedTranscriptBySourceMock: vi.fn(),
  logProcessedTranscriptMock: vi.fn(),
  updateProcessedTranscriptMock: vi.fn(),
  getUserProfileMock: vi.fn(),
  createUserProfileMock: vi.fn(),
  updateUserProfileMock: vi.fn(),
}));

vi.mock("../../storage", () => ({
  storage: {
    getUserProfile: getUserProfileMock,
    createUserProfile: createUserProfileMock,
    updateUserProfile: updateUserProfileMock,
    checkProcessedTranscript: checkProcessedTranscriptMock,
    findUniqueProcessedTranscriptBySource: findUniqueProcessedTranscriptBySourceMock,
    logProcessedTranscript: logProcessedTranscriptMock,
    updateProcessedTranscript: updateProcessedTranscriptMock,
  },
}));

import { registerTranscriptTools } from "./transcripts";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function handlers(): Map<string, ToolHandler> {
  const registered = new Map<string, ToolHandler>();
  const server = {
    registerTool(name: string, _config: unknown, handler: ToolHandler) {
      registered.set(name, handler);
    },
  };
  registerTranscriptTools(server as unknown as McpServer, "user-1");
  return registered;
}

function processedRecord(status: string, overrides: Record<string, unknown> = {}) {
  return {
    id: "record-1",
    userId: "user-1",
    driveFileId: "v1|microsoft_365|tenant-1|library-1|artifact-1",
    driveFilename: "call.txt",
    matchedMeetingId: null,
    processingStatus: status,
    processingNotes: "prior attempt",
    recordsCreated: {
      items: [],
      attempt_count: 1,
      source_namespace_id: "library-1",
      source: {
        provider: "microsoft_365",
        account_id: "tenant-1",
        namespace_id: "library-1",
        source_namespace_id: "library-1",
        container_id: "folder-1",
        object_id: "artifact-1",
      },
    },
    createdAt: new Date("2026-08-20T00:00:00Z"),
    processedAt: new Date("2026-08-20T00:00:00Z"),
    ...overrides,
  };
}

const identity = {
  source_provider: "microsoft_365",
  source_account_id: "tenant-1",
  source_namespace_id: "library-1",
  source_container_id: "folder-1",
  source_object_id: "artifact-1",
};

function revisionMetadata(version: string, modifiedAt: string) {
  return {
    items: [],
    attempt_count: 1,
    source_version: version,
    source_modified_at: modifiedAt,
    source_namespace_id: "library-1",
    source: {
      provider: "microsoft_365",
      account_id: "tenant-1",
      namespace_id: "library-1",
      source_namespace_id: "library-1",
      container_id: "folder-1",
      object_id: "artifact-1",
      source_version: version,
      source_modified_at: modifiedAt,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  findUniqueProcessedTranscriptBySourceMock.mockResolvedValue(undefined);
});

describe("transcript retry semantics", () => {
  it("returns failed attempts as retryable rather than processed", async () => {
    checkProcessedTranscriptMock.mockResolvedValue(processedRecord("failed"));

    const result = await handlers().get("check_processed_transcript")!(identity);

    expect(JSON.parse(result.content[0].text)).toMatchObject({
      processed: false,
      retryable: true,
      record: { processing_status: "failed" },
    });
  });

  it("returns skipped attempts as retryable rather than terminal", async () => {
    checkProcessedTranscriptMock.mockResolvedValue(processedRecord("skipped"));

    const result = await handlers().get("check_processed_transcript")!(identity);

    expect(JSON.parse(result.content[0].text)).toMatchObject({
      processed: false,
      retryable: true,
      record: { processing_status: "skipped" },
    });
  });

  it.each(["failed", "skipped"])("updates a %s record when a later retry completes", async (status) => {
    const priorAttempt = processedRecord(status);
    checkProcessedTranscriptMock.mockResolvedValue(priorAttempt);
    updateProcessedTranscriptMock.mockImplementation(async (
      id: string,
      _userId: string,
      patch: Record<string, unknown>,
    ) => ({ ...priorAttempt, ...patch, id }));

    const result = await handlers().get("log_processed_transcript")!({
      ...identity,
      source_name: "call.txt",
      status: "completed",
      processing_notes: "retry succeeded",
      records_created: [{ type: "meeting", id: "meeting-1" }],
    });

    expect(result.isError).toBeFalsy();
    expect(updateProcessedTranscriptMock).toHaveBeenCalledWith(
      "record-1",
      "user-1",
      expect.objectContaining({ processingStatus: "completed" }),
    );
    expect(logProcessedTranscriptMock).not.toHaveBeenCalled();
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      success: true,
      updated_retry: true,
      record: { processing_status: "completed", attempt_count: 2 },
    });
  });

  it("keeps a completed matching revision deduplicated", async () => {
    checkProcessedTranscriptMock.mockResolvedValue(processedRecord("completed", {
      recordsCreated: revisionMetadata("v1", "2026-08-20T00:00:00.000Z"),
    }));

    const result = await handlers().get("log_processed_transcript")!({
      ...identity,
      source_name: "call.txt",
      source_version: "v1",
      source_modified_at: "2026-08-19T17:00:00-07:00",
      status: "completed",
      processing_notes: "duplicate",
    });

    expect(JSON.parse(result.content[0].text)).toMatchObject({
      success: true,
      already_processed: true,
    });
    expect(updateProcessedTranscriptMock).not.toHaveBeenCalled();
  });

  it("reports a completed matching revision as processed", async () => {
    checkProcessedTranscriptMock.mockResolvedValue(processedRecord("completed", {
      recordsCreated: revisionMetadata("v1", "2026-08-20T00:00:00.000Z"),
    }));

    const result = await handlers().get("check_processed_transcript")!({
      ...identity,
      source_version: "v1",
      source_modified_at: "2026-08-19T17:00:00-07:00",
    });

    expect(JSON.parse(result.content[0].text)).toMatchObject({
      processed: true,
      retryable: false,
      revision_matches: true,
      record: { processing_status: "completed" },
    });
  });

  it("treats a completed older revision as retryable", async () => {
    checkProcessedTranscriptMock.mockResolvedValue(processedRecord("completed", {
      recordsCreated: revisionMetadata("v1", "2026-08-20T00:00:00.000Z"),
    }));

    const result = await handlers().get("check_processed_transcript")!({
      ...identity,
      source_version: "v2",
      source_modified_at: "2026-08-20T01:00:00Z",
    });

    expect(JSON.parse(result.content[0].text)).toMatchObject({
      processed: false,
      retryable: true,
      revision_matches: false,
      record: {
        processing_status: "completed",
        source_version: "v1",
        source_modified_at: "2026-08-20T00:00:00.000Z",
      },
    });
  });

  it("reprocesses and records a newer revision after an older completion", async () => {
    const completed = processedRecord("completed", {
      recordsCreated: revisionMetadata("v1", "2026-08-20T00:00:00.000Z"),
    });
    checkProcessedTranscriptMock.mockResolvedValue(completed);
    updateProcessedTranscriptMock.mockImplementation(async (
      id: string,
      _userId: string,
      patch: Record<string, unknown>,
    ) => ({ ...completed, ...patch, id }));

    const result = await handlers().get("log_processed_transcript")!({
      ...identity,
      source_name: "call.txt",
      source_version: "v2",
      source_modified_at: "2026-08-20T01:00:00Z",
      status: "completed",
      processing_notes: "new revision processed",
    });

    expect(updateProcessedTranscriptMock).toHaveBeenCalledWith(
      "record-1",
      "user-1",
      expect.objectContaining({
        processingStatus: "completed",
        recordsCreated: expect.objectContaining({
          source_version: "v2",
          source_modified_at: "2026-08-20T01:00:00.000Z",
          source: expect.objectContaining({
            source_version: "v2",
            source_modified_at: "2026-08-20T01:00:00.000Z",
          }),
        }),
      }),
    );
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      success: true,
      updated_retry: true,
      revision_matches: true,
      source: {
        source_version: "v2",
        source_modified_at: "2026-08-20T01:00:00.000Z",
      },
      record: { processing_status: "completed", attempt_count: 2 },
    });
  });

  it("preserves legacy object-level deduplication when no revision is supplied", async () => {
    checkProcessedTranscriptMock.mockResolvedValue(processedRecord("completed"));

    const result = await handlers().get("log_processed_transcript")!({
      ...identity,
      source_name: "call.txt",
      status: "completed",
      processing_notes: "legacy duplicate",
    });

    expect(JSON.parse(result.content[0].text)).toMatchObject({
      success: true,
      already_processed: true,
      revision_matches: true,
    });
    expect(updateProcessedTranscriptMock).not.toHaveBeenCalled();
  });

  it("finds and upgrades a legacy container-keyed completion after a folder move", async () => {
    const legacy = processedRecord("completed", {
      driveFileId: "v1|microsoft_365|tenant-1|old-folder|artifact-1",
      recordsCreated: {
        ...revisionMetadata("v1", "2026-08-20T00:00:00.000Z"),
        source_namespace_id: null,
        source: {
          provider: "microsoft_365",
          account_id: "tenant-1",
          container_id: "old-folder",
          object_id: "artifact-1",
          source_version: "v1",
          source_modified_at: "2026-08-20T00:00:00.000Z",
        },
      },
    });
    checkProcessedTranscriptMock.mockResolvedValue(undefined);
    findUniqueProcessedTranscriptBySourceMock.mockResolvedValue(legacy);
    updateProcessedTranscriptMock.mockImplementation(async (
      id: string,
      _userId: string,
      patch: Record<string, unknown>,
    ) => ({ ...legacy, ...patch, id }));

    const result = await handlers().get("check_processed_transcript")!({
      ...identity,
      source_container_id: "new-folder",
      source_version: "v1",
      source_modified_at: "2026-08-20T00:00:00Z",
    });

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      processed: true,
      retryable: false,
      source_key: "v1|microsoft_365|tenant-1|library-1|artifact-1",
      source_namespace_id: "library-1",
      matched_legacy_id: true,
      identity_upgraded: true,
      record: {
        source: {
          provider: "microsoft_365",
          namespace_id: "library-1",
          source_namespace_id: "library-1",
          container_id: "new-folder",
          object_id: "artifact-1",
        },
      },
    });
    expect(updateProcessedTranscriptMock).toHaveBeenCalledWith(
      "record-1",
      "user-1",
      expect.objectContaining({
        driveFileId: "v1|microsoft_365|tenant-1|library-1|artifact-1",
        recordsCreated: expect.objectContaining({
          source_namespace_id: "library-1",
          source: expect.objectContaining({
            namespace_id: "library-1",
            source_namespace_id: "library-1",
            container_id: "new-folder",
          }),
        }),
      }),
    );
  });

  it("stores stable transcript namespace config and normalizes suite providers", async () => {
    const profile = { scheduledTaskPreferences: {} };
    getUserProfileMock.mockResolvedValue(profile);
    updateUserProfileMock.mockImplementation(async (
      _userId: string,
      patch: { scheduledTaskPreferences: Record<string, unknown> },
    ) => ({ ...profile, scheduledTaskPreferences: patch.scheduledTaskPreferences }));

    const result = await handlers().get("set_transcript_config")!({
      sources: [{
        provider: "google_workspace",
        account_id: "account-1",
        source_namespace_id: "drive-1",
        container_id: "folder-1",
        container_name: "Transcripts",
        container_type: "folder",
        auto_process: true,
      }],
      replace_sources: true,
    });

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      configured_sources: 1,
      sources: [{
        provider: "google_drive",
        account_id: "account-1",
        source_namespace_id: "drive-1",
        container_id: "folder-1",
        auto_process: true,
      }],
    });
    expect(updateUserProfileMock).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({
        scheduledTaskPreferences: expect.objectContaining({
          transcript_sources: [expect.objectContaining({
            provider: "google_drive",
            source_namespace_id: "drive-1",
            container_id: "folder-1",
          })],
        }),
      }),
    );
  });

  it.each([
    { legacyAutoProcess: true, otherAutoProcess: false },
    { legacyAutoProcess: false, otherAutoProcess: true },
  ])(
    "keeps legacy auto_process scoped to Google Drive when it is $legacyAutoProcess",
    async ({ legacyAutoProcess, otherAutoProcess }) => {
      getUserProfileMock.mockResolvedValue({
        scheduledTaskPreferences: {
          transcript_sources: [{
            provider: "google_drive",
            source_namespace_id: "drive-1",
            container_id: "folder-1",
            auto_process: legacyAutoProcess,
          }, {
            provider: "microsoft_365",
            source_namespace_id: "library-1",
            container_id: "folder-2",
            auto_process: otherAutoProcess,
          }],
        },
      });

      const result = await handlers().get("get_transcript_config")!({});

      expect(result.isError).toBeFalsy();
      expect(JSON.parse(result.content[0].text)).toMatchObject({
        configured: true,
        config: {
          drive_folder_id: "folder-1",
          auto_process: legacyAutoProcess,
        },
      });
    },
  );
});
