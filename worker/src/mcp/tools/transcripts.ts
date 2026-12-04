/**
 * MCP Tools: Transcript Auto-Ingestion
 *
 * Connector-neutral configuration and deduplication. The persistence table
 * retains its legacy Drive-oriented name until migration history is reconciled,
 * but new records use provider-qualified source keys.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import {
  buildConnectorSourceKey,
  normalizeConnectorProvider,
  normalizeTranscriptConnectorProvider,
} from "../../services/connectorIdentity";

interface TranscriptSourceConfig {
  provider: string;
  account_id?: string | null;
  source_namespace_id?: string | null;
  container_id?: string | null;
  container_name?: string | null;
  container_type?: string | null;
  auto_process: boolean;
  processed_destination?: string | null;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function normalizeSource(value: Record<string, unknown>): TranscriptSourceConfig | null {
  const provider = normalizeTranscriptConnectorProvider(
    typeof value.provider === "string" ? value.provider : undefined,
  );
  if (provider === "unknown") return null;

  return {
    provider,
    account_id: typeof value.account_id === "string" ? value.account_id : null,
    source_namespace_id:
      typeof value.source_namespace_id === "string"
        ? value.source_namespace_id
        : typeof value.namespace_id === "string"
          ? value.namespace_id
          : null,
    container_id: typeof value.container_id === "string" ? value.container_id : null,
    container_name: typeof value.container_name === "string" ? value.container_name : null,
    container_type: typeof value.container_type === "string" ? value.container_type : "folder",
    auto_process: typeof value.auto_process === "boolean" ? value.auto_process : true,
    processed_destination:
      typeof value.processed_destination === "string" ? value.processed_destination : null,
  };
}

function storedSources(profile: unknown): TranscriptSourceConfig[] {
  const profileRecord = record(profile);
  const preferences = record(profileRecord.scheduledTaskPreferences);
  const configured = Array.isArray(preferences.transcript_sources)
    ? preferences.transcript_sources
        .map((source) => normalizeSource(record(source)))
        .filter((source): source is TranscriptSourceConfig => !!source)
    : [];

  if (configured.length > 0) return configured;

  // Read legacy profile properties if an older deployment still exposes them.
  const legacyId = typeof profileRecord.transcriptDriveFolderId === "string"
    ? profileRecord.transcriptDriveFolderId
    : null;
  if (!legacyId) return [];

  return [{
    provider: "google_drive",
    account_id: null,
    source_namespace_id: null,
    container_id: legacyId,
    container_name:
      typeof profileRecord.transcriptDriveFolderName === "string"
        ? profileRecord.transcriptDriveFolderName
        : null,
    container_type: "folder",
    auto_process:
      typeof profileRecord.transcriptAutoProcess === "boolean"
        ? profileRecord.transcriptAutoProcess
        : true,
    processed_destination:
      typeof profileRecord.transcriptProcessedSubfolder === "string"
        ? profileRecord.transcriptProcessedSubfolder
        : null,
  }];
}

function sourceSchema() {
  return z.object({
    provider: z.string().trim().min(1).describe("Connector provider, for example google_drive, microsoft_365, fathom, or zoom"),
    account_id: z.string().optional().describe("Connector account, tenant, or mailbox namespace when available"),
    source_namespace_id: z.string().optional().describe("Stable drive, library, workspace, site, or recorder namespace used for durable item identity"),
    container_id: z.string().optional().describe("Movable folder or container provenance. Never used as durable item identity."),
    container_name: z.string().optional().describe("Human-readable source or container name"),
    container_type: z.string().optional().describe("Source kind such as folder, library, recorder, meeting_artifacts, or workspace"),
    auto_process: z.boolean().optional().default(true),
    processed_destination: z.string().optional().describe("Optional connector destination for processed items, used only when writes are enabled"),
  });
}

function sourceRecordMetadata(value: unknown): Record<string, unknown> | null {
  const metadata = record(value);
  return record(metadata.source).provider ? record(metadata.source) : null;
}

function createdRecords(value: unknown): unknown {
  const metadata = record(value);
  return Array.isArray(metadata.items) ? metadata.items : value;
}

export function isTerminalTranscriptStatus(status: string | null | undefined): boolean {
  // A skipped artifact may become processable later (for example, after the
  // meeting is created or the transcript finishes generating), so only a
  // completed attempt is terminal for idempotency purposes.
  return status === "completed";
}

function normalizeSourceVersion(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized || null;
}

function normalizeSourceModifiedAt(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  if (!normalized) return null;
  const timestamp = new Date(normalized);
  return Number.isNaN(timestamp.getTime()) ? normalized : timestamp.toISOString();
}

function transcriptRevision(value: unknown): {
  sourceVersion: string | null;
  sourceModifiedAt: string | null;
} {
  const metadata = record(value);
  const source = sourceRecordMetadata(value) ?? {};
  return {
    sourceVersion: normalizeSourceVersion(
      typeof source.source_version === "string"
        ? source.source_version
        : typeof metadata.source_version === "string"
          ? metadata.source_version
          : null,
    ),
    sourceModifiedAt: normalizeSourceModifiedAt(
      typeof source.source_modified_at === "string"
        ? source.source_modified_at
        : typeof metadata.source_modified_at === "string"
          ? metadata.source_modified_at
          : null,
    ),
  };
}

function transcriptRevisionMatches(
  value: unknown,
  requestedVersion?: string,
  requestedModifiedAt?: string,
): boolean {
  const sourceVersion = normalizeSourceVersion(requestedVersion);
  const sourceModifiedAt = normalizeSourceModifiedAt(requestedModifiedAt);
  // Preserve compatibility for callers that do not expose a revision. Their
  // provider-qualified object identity remains the best available key.
  if (!sourceVersion && !sourceModifiedAt) return true;

  const stored = transcriptRevision(value);
  return (!sourceVersion || stored.sourceVersion === sourceVersion) &&
    (!sourceModifiedAt || stored.sourceModifiedAt === sourceModifiedAt);
}

function transcriptAttemptCount(value: unknown, hasExistingRecord: boolean): number {
  const metadata = record(value);
  return typeof metadata.attempt_count === "number" && Number.isInteger(metadata.attempt_count)
    ? metadata.attempt_count
    : hasExistingRecord ? 1 : 0;
}

function isUniqueViolation(error: unknown): boolean {
  return record(error).code === "23505";
}

interface TranscriptLookupInput {
  provider: string;
  rawProvider?: string;
  accountId?: string;
  namespaceId?: string;
  containerId?: string;
  objectId: string;
  sourceUrl?: string;
}

function optionalMetadataString(
  value: Record<string, unknown>,
  key: string,
): string | undefined {
  return typeof value[key] === "string" && value[key]
    ? value[key] as string
    : undefined;
}

function mergeTranscriptSourceMetadata(
  value: unknown,
  input: TranscriptLookupInput,
): {
  metadata: Record<string, unknown>;
  accountId?: string;
  namespaceId?: string;
  containerId?: string;
} {
  const existingMetadata = record(value);
  const existingSource = sourceRecordMetadata(value) ?? {};
  const accountId = input.accountId ?? optionalMetadataString(existingSource, "account_id");
  const namespaceId = input.namespaceId ??
    optionalMetadataString(existingSource, "namespace_id") ??
    optionalMetadataString(existingSource, "source_namespace_id") ??
    optionalMetadataString(existingMetadata, "source_namespace_id");
  const containerId = input.containerId ?? optionalMetadataString(existingSource, "container_id");
  const metadata: Record<string, unknown> = {
    ...existingMetadata,
    ...(Array.isArray(value) ? { items: value } : {}),
    source: {
      ...existingSource,
      provider: input.provider,
      account_id: accountId ?? null,
      namespace_id: namespaceId ?? null,
      source_namespace_id: namespaceId ?? null,
      container_id: containerId ?? null,
      object_id: input.objectId,
      ...(input.sourceUrl !== undefined ? { source_url: input.sourceUrl } : {}),
    },
    source_namespace_id: namespaceId ?? null,
  };
  return { metadata, accountId, namespaceId, containerId };
}

async function findProcessedTranscript(
  userId: string,
  input: TranscriptLookupInput,
) {
  const requestedSourceKey = buildConnectorSourceKey({
    provider: input.provider,
    accountId: input.accountId,
    namespaceId: input.namespaceId,
    objectId: input.objectId,
  });
  let recordValue = await storage.checkProcessedTranscript(userId, requestedSourceKey);
  let matchedLegacyId = false;

  const legacyProvider = normalizeConnectorProvider(input.rawProvider ?? input.provider);
  const providerCandidates = Array.from(new Set([input.provider, legacyProvider]));
  if (!recordValue) {
    const legacyKeys = new Set<string>();
    for (const candidateProvider of providerCandidates) {
      legacyKeys.add(buildConnectorSourceKey({
        provider: candidateProvider,
        accountId: input.accountId,
        objectId: input.objectId,
      }));
      if (input.containerId) {
        legacyKeys.add(buildConnectorSourceKey({
          provider: candidateProvider,
          accountId: input.accountId,
          containerId: input.containerId,
          objectId: input.objectId,
        }));
      }
      if (input.namespaceId && candidateProvider !== input.provider) {
        legacyKeys.add(buildConnectorSourceKey({
          provider: candidateProvider,
          accountId: input.accountId,
          namespaceId: input.namespaceId,
          objectId: input.objectId,
        }));
      }
    }
    legacyKeys.delete(requestedSourceKey);
    for (const legacyKey of legacyKeys) {
      recordValue = await storage.checkProcessedTranscript(userId, legacyKey);
      if (recordValue) {
        matchedLegacyId = true;
        break;
      }
    }
  }

  if (!recordValue && providerCandidates.some((provider) =>
    provider === "google_drive" || provider === "google_workspace")) {
    recordValue = await storage.checkProcessedTranscript(userId, input.objectId);
    matchedLegacyId = !!recordValue;
  }

  if (!recordValue) {
    for (const candidateProvider of providerCandidates) {
      recordValue = await storage.findUniqueProcessedTranscriptBySource(
        userId,
        candidateProvider,
        input.objectId,
        input.accountId,
      );
      if (recordValue) {
        matchedLegacyId = true;
        break;
      }
    }
  }

  if (!recordValue) {
    return {
      recordValue: undefined,
      sourceKey: requestedSourceKey,
      matchedLegacyId: false,
      identityUpgraded: false,
      accountId: input.accountId,
      namespaceId: input.namespaceId,
      containerId: input.containerId,
    };
  }

  const merged = mergeTranscriptSourceMetadata(recordValue.recordsCreated, input);
  const sourceKey = buildConnectorSourceKey({
    provider: input.provider,
    accountId: merged.accountId,
    namespaceId: merged.namespaceId,
    objectId: input.objectId,
  });
  const storedSource = sourceRecordMetadata(recordValue.recordsCreated) ?? {};
  const needsMetadataUpgrade = matchedLegacyId ||
    optionalMetadataString(storedSource, "provider") !== input.provider ||
    (input.accountId !== undefined &&
      optionalMetadataString(storedSource, "account_id") !== input.accountId) ||
    (merged.namespaceId !== undefined && (
      optionalMetadataString(storedSource, "namespace_id") !== merged.namespaceId ||
      optionalMetadataString(storedSource, "source_namespace_id") !== merged.namespaceId ||
      optionalMetadataString(record(recordValue.recordsCreated), "source_namespace_id") !== merged.namespaceId
    )) ||
    (input.containerId !== undefined &&
      optionalMetadataString(storedSource, "container_id") !== input.containerId) ||
    (input.sourceUrl !== undefined &&
      optionalMetadataString(storedSource, "source_url") !== input.sourceUrl);

  if (matchedLegacyId && recordValue.driveFileId !== sourceKey) {
    const canonicalRecord = await storage.checkProcessedTranscript(userId, sourceKey);
    if (canonicalRecord && canonicalRecord.id !== recordValue.id) {
      return {
        recordValue: canonicalRecord,
        sourceKey,
        matchedLegacyId: true,
        identityUpgraded: false,
        accountId: merged.accountId,
        namespaceId: merged.namespaceId,
        containerId: merged.containerId,
      };
    }
  }

  let identityUpgraded = false;
  if (needsMetadataUpgrade || (matchedLegacyId && recordValue.driveFileId !== sourceKey)) {
    try {
      recordValue = await storage.updateProcessedTranscript(recordValue.id, userId, {
        driveFileId: sourceKey,
        recordsCreated: merged.metadata,
      });
      identityUpgraded = true;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const canonicalRecord = await storage.checkProcessedTranscript(userId, sourceKey);
      if (!canonicalRecord) throw error;
      recordValue = canonicalRecord;
    }
  }

  return {
    recordValue,
    sourceKey,
    matchedLegacyId,
    identityUpgraded,
    accountId: merged.accountId,
    namespaceId: merged.namespaceId,
    containerId: merged.containerId,
  };
}

export function registerTranscriptTools(server: McpServer, userId: string) {
  server.registerTool(
    "get_transcript_config",
    {
      title: "Get Transcript Config",
      annotations: { title: "Get Transcript Config", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Get connector-neutral transcript auto-ingestion sources. Sources may include " +
        "Google Drive, Microsoft 365 OneDrive/SharePoint/Teams meeting artifacts, native " +
        "recorder connectors, or any discovered connector with transcript read capability.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const profile = await storage.getUserProfile(userId);
        const sources = storedSources(profile);
        const legacyDrive = sources.find((source) => source.provider === "google_drive");
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              configured: sources.length > 0,
              sources,
              config: {
                transcript_sources: sources,
                // Compatibility fields for previously installed scheduled tasks.
                drive_folder_id: legacyDrive?.container_id ?? null,
                drive_folder_name: legacyDrive?.container_name ?? null,
                auto_process: legacyDrive?.auto_process ?? true,
                processed_subfolder: legacyDrive?.processed_destination ?? null,
              },
            }, null, 2),
          }],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "set_transcript_config",
    {
      title: "Set Transcript Config",
      annotations: { title: "Set Transcript Config", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Configure one or more native connector sources for transcript ingestion. Use sources " +
        "for multi-provider setup. Legacy drive_folder fields remain accepted for compatibility. " +
        "This only saves query configuration; connector writes must still be capability- and permission-gated.",
      inputSchema: z.object({
        sources: z.array(sourceSchema()).min(1).optional(),
        source_provider: z.string().trim().min(1).optional(),
        source_account_id: z.string().optional(),
        source_namespace_id: z.string().optional(),
        source_container_id: z.string().optional(),
        source_container_name: z.string().optional(),
        source_container_type: z.string().optional(),
        drive_folder_id: z.string().optional().describe("Legacy Google Drive folder ID"),
        drive_folder_name: z.string().optional().describe("Legacy Google Drive folder name"),
        auto_process: z.boolean().optional().default(true),
        processed_subfolder: z.string().optional(),
        replace_sources: z.boolean().optional().default(false),
      }),
    },
    async (args) => {
      try {
        let profile = await storage.getUserProfile(userId);
        if (!profile) profile = await storage.createUserProfile({ userId });

        const suppliedSources = args.sources
          ? args.sources.map((source) => normalizeSource(source as Record<string, unknown>)).filter((source): source is TranscriptSourceConfig => !!source)
          : [];

        if (!args.sources) {
          const provider = args.source_provider ?? (args.drive_folder_id ? "google_drive" : undefined);
          if (!provider) {
            return {
              content: [{ type: "text" as const, text: "Error: Provide sources, source_provider, or legacy drive_folder_id" }],
              isError: true,
            };
          }
          const single = normalizeSource({
            provider,
            account_id: args.source_account_id,
            source_namespace_id: args.source_namespace_id,
            container_id: args.source_container_id ?? args.drive_folder_id,
            container_name: args.source_container_name ?? args.drive_folder_name,
            container_type: args.source_container_type ?? "folder",
            auto_process: args.auto_process,
            processed_destination: args.processed_subfolder,
          });
          if (single) suppliedSources.push(single);
        }

        if (suppliedSources.length === 0) {
          return {
            content: [{ type: "text" as const, text: "Error: No valid transcript source provider was supplied" }],
            isError: true,
          };
        }

        const existing = storedSources(profile);
        const nextSources = args.replace_sources ? [] : [...existing];
        for (const source of suppliedSources) {
          const index = nextSources.findIndex((candidate) =>
            candidate.provider === source.provider &&
            (candidate.account_id ?? "") === (source.account_id ?? "") &&
            (candidate.source_namespace_id ?? "") === (source.source_namespace_id ?? "") &&
            (candidate.container_id ?? "") === (source.container_id ?? ""));
          if (index >= 0) nextSources[index] = source;
          else nextSources.push(source);
        }

        const preferences = record(profile.scheduledTaskPreferences);
        const updated = await storage.updateUserProfile(userId, {
          scheduledTaskPreferences: {
            ...preferences,
            transcript_sources: nextSources,
          },
        });
        const savedSources = storedSources(updated);

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              success: true,
              configured_sources: savedSources.length,
              sources: savedSources,
              message: `Configured ${savedSources.length} transcript source${savedSources.length === 1 ? "" : "s"}.`,
            }, null, 2),
          }],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "check_processed_transcript",
    {
      title: "Check Processed Transcript",
      annotations: { title: "Check Processed Transcript", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description:
        "Check whether an opaque transcript or meeting-artifact object from any native connector " +
        "was processed. Provider-qualified identity prevents cross-connector ID collisions. " +
        "Pass source_version and/or source_modified_at whenever supplied by the connector; " +
        "a completed record only blocks the matching revision, while failed and skipped attempts remain retryable.",
      inputSchema: z.object({
        source_provider: z.string().trim().min(1).optional(),
        source_account_id: z.string().optional(),
        source_namespace_id: z.string().optional().describe("Stable drive, library, workspace, site, or recorder namespace used for durable identity"),
        source_container_id: z.string().optional().describe("Movable folder or container provenance. Never used as durable identity."),
        source_object_id: z.string().optional(),
        source_version: z.string().trim().min(1).optional().describe("Opaque provider version, ETag, or checksum for the requested revision"),
        source_modified_at: z.string().datetime({ offset: true }).optional().describe("Provider modification timestamp for the requested revision"),
        drive_file_id: z.string().optional().describe("Legacy Google Drive file ID"),
      }),
    },
    async (args) => {
      try {
        if (args.source_object_id && !args.source_provider) {
          return {
            content: [{ type: "text" as const, text: "Error: source_provider is required when source_object_id is provided" }],
            isError: true,
          };
        }
        const objectId = args.source_object_id ?? args.drive_file_id;
        if (!objectId) {
          return {
            content: [{ type: "text" as const, text: "Error: source_object_id or drive_file_id is required" }],
            isError: true,
          };
        }
        const rawProvider = args.source_provider ??
          (args.drive_file_id ? "google_drive" : undefined);
        const provider = normalizeTranscriptConnectorProvider(
          rawProvider,
        );
        const lookup = await findProcessedTranscript(userId, {
          provider,
          rawProvider,
          accountId: args.source_account_id,
          namespaceId: args.source_namespace_id,
          containerId: args.source_container_id,
          objectId,
        });
        const {
          recordValue,
          sourceKey,
          matchedLegacyId,
          identityUpgraded,
          namespaceId,
        } = lookup;

        if (!recordValue) {
          return {
            content: [{ type: "text" as const, text: JSON.stringify({
              processed: false,
              source_key: sourceKey,
              source_provider: provider,
              source_namespace_id: namespaceId ?? null,
              source_object_id: objectId,
              record: null,
            }, null, 2) }],
          };
        }

        const revisionMatches = transcriptRevisionMatches(
          recordValue.recordsCreated,
          args.source_version,
          args.source_modified_at,
        );
        const processed = isTerminalTranscriptStatus(recordValue.processingStatus) && revisionMatches;
        const storedRevision = transcriptRevision(recordValue.recordsCreated);
        return {
          content: [{ type: "text" as const, text: JSON.stringify({
            processed,
            retryable: !processed,
            source_key: sourceKey,
            source_provider: provider,
            source_namespace_id: namespaceId ?? null,
            source_object_id: objectId,
            matched_legacy_id: matchedLegacyId,
            identity_upgraded: identityUpgraded,
            revision_matches: revisionMatches,
            record: {
              id: recordValue.id,
              source: sourceRecordMetadata(recordValue.recordsCreated),
              source_name: recordValue.driveFilename,
              matched_meeting_id: recordValue.matchedMeetingId,
              processing_status: recordValue.processingStatus,
              processing_notes: recordValue.processingNotes,
              records_created: createdRecords(recordValue.recordsCreated),
              source_version: storedRevision.sourceVersion,
              source_modified_at: storedRevision.sourceModifiedAt,
              created_at: recordValue.createdAt,
              processed_at: recordValue.processedAt,
              drive_file_id: args.drive_file_id ?? null,
              drive_filename: recordValue.driveFilename,
            },
          }, null, 2) }],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "log_processed_transcript",
    {
      title: "Mark Transcript Processed",
      annotations: { title: "Mark Transcript Processed", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Log a processed transcript or meeting artifact from any native connector. " +
        "Pass the same source_version and/or source_modified_at used during the processed check. " +
        "Legacy Google Drive arguments remain accepted by existing scheduled tasks.",
      inputSchema: z.object({
        source_provider: z.string().trim().min(1).optional(),
        source_account_id: z.string().optional(),
        source_namespace_id: z.string().optional().describe("Stable drive, library, workspace, site, or recorder namespace used for durable identity"),
        source_container_id: z.string().optional().describe("Movable folder or container provenance. Never used as durable identity."),
        source_object_id: z.string().optional(),
        source_name: z.string().optional(),
        source_url: z.string().url().optional(),
        source_version: z.string().trim().min(1).optional().describe("Opaque provider version, ETag, or checksum for this processed revision"),
        source_modified_at: z.string().datetime({ offset: true }).optional().describe("Provider modification timestamp for this processed revision"),
        drive_file_id: z.string().optional(),
        drive_filename: z.string().optional(),
        matched_meeting_id: z.string().optional(),
        status: z.enum(["completed", "failed", "skipped"]),
        processing_notes: z.string(),
        records_created: z.array(z.object({ type: z.string(), id: z.string() })).optional(),
      }),
    },
    async (args) => {
      try {
        if (args.source_object_id && !args.source_provider) {
          return {
            content: [{ type: "text" as const, text: "Error: source_provider is required when source_object_id is provided" }],
            isError: true,
          };
        }
        const objectId = args.source_object_id ?? args.drive_file_id;
        const sourceName = args.source_name ?? args.drive_filename;
        if (!objectId || !sourceName) {
          return {
            content: [{ type: "text" as const, text: "Error: A source object ID and source name are required" }],
            isError: true,
          };
        }
        const rawProvider = args.source_provider ??
          (args.drive_file_id ? "google_drive" : undefined);
        const provider = normalizeTranscriptConnectorProvider(
          rawProvider,
        );
        const lookup = await findProcessedTranscript(userId, {
          provider,
          rawProvider,
          accountId: args.source_account_id,
          namespaceId: args.source_namespace_id,
          containerId: args.source_container_id,
          objectId,
          sourceUrl: args.source_url,
        });
        const {
          sourceKey,
          matchedLegacyId,
          identityUpgraded,
          accountId,
          namespaceId,
          containerId,
        } = lookup;
        let existing = lookup.recordValue;
        const existingRevisionMatches = existing
          ? transcriptRevisionMatches(
              existing.recordsCreated,
              args.source_version,
              args.source_modified_at,
            )
          : false;
        if (existing && isTerminalTranscriptStatus(existing.processingStatus) && existingRevisionMatches) {
          return {
            content: [{ type: "text" as const, text: JSON.stringify({
              success: true,
              already_processed: true,
              source_key: sourceKey,
              record_id: existing.id,
              revision_matches: true,
              matched_legacy_id: matchedLegacyId,
              identity_upgraded: identityUpgraded,
            }, null, 2) }],
          };
        }

        const sourceVersion = normalizeSourceVersion(args.source_version);
        const sourceModifiedAt = normalizeSourceModifiedAt(args.source_modified_at);
        const source = {
          provider,
          account_id: accountId ?? null,
          namespace_id: namespaceId ?? null,
          source_namespace_id: namespaceId ?? null,
          container_id: containerId ?? null,
          object_id: objectId,
          source_url: args.source_url ?? null,
          source_version: sourceVersion,
          source_modified_at: sourceModifiedAt,
        };
        const attemptMetadata = {
          items: args.records_created ?? [],
          source,
          source_namespace_id: namespaceId ?? null,
          source_version: sourceVersion,
          source_modified_at: sourceModifiedAt,
          attempt_count: transcriptAttemptCount(existing?.recordsCreated, !!existing) + 1,
          last_attempt_at: new Date().toISOString(),
        };
        let saved;
        let updatedRetry = false;
        if (existing) {
          saved = await storage.updateProcessedTranscript(existing.id, userId, {
            driveFileId: sourceKey,
            driveFilename: sourceName,
            matchedMeetingId: args.matched_meeting_id ?? null,
            processingStatus: args.status,
            processingNotes: args.processing_notes,
            recordsCreated: attemptMetadata,
            processedAt: new Date(),
          });
          updatedRetry = true;
        } else {
          try {
            saved = await storage.logProcessedTranscript({
              userId,
              // Legacy columns now hold a provider-qualified key and source label.
              driveFileId: sourceKey,
              driveFilename: sourceName,
              matchedMeetingId: args.matched_meeting_id ?? null,
              processingStatus: args.status,
              processingNotes: args.processing_notes,
              recordsCreated: attemptMetadata,
              processedAt: new Date(),
            });
          } catch (error) {
            if (!isUniqueViolation(error)) throw error;
            const concurrent = await storage.checkProcessedTranscript(userId, sourceKey);
            if (!concurrent) throw error;
            const concurrentRevisionMatches = transcriptRevisionMatches(
              concurrent.recordsCreated,
              args.source_version,
              args.source_modified_at,
            );
            if (isTerminalTranscriptStatus(concurrent.processingStatus) && concurrentRevisionMatches) {
              return {
                content: [{ type: "text" as const, text: JSON.stringify({
                  success: true,
                  already_processed: true,
                  source_key: sourceKey,
                  record_id: concurrent.id,
                  revision_matches: true,
                }, null, 2) }],
              };
            }
            saved = await storage.updateProcessedTranscript(concurrent.id, userId, {
              driveFileId: sourceKey,
              driveFilename: sourceName,
              matchedMeetingId: args.matched_meeting_id ?? null,
              processingStatus: args.status,
              processingNotes: args.processing_notes,
              recordsCreated: {
                ...attemptMetadata,
                attempt_count: transcriptAttemptCount(concurrent.recordsCreated, true) + 1,
              },
              processedAt: new Date(),
            });
            updatedRetry = true;
          }
        }

        return {
          content: [{ type: "text" as const, text: JSON.stringify({
            success: true,
            updated_retry: updatedRetry,
            source_key: sourceKey,
            source,
            matched_legacy_id: matchedLegacyId,
            identity_upgraded: identityUpgraded,
            revision_matches: true,
            record: {
              id: saved.id,
              source_name: sourceName,
              processing_status: saved.processingStatus,
              attempt_count: record(saved.recordsCreated).attempt_count,
              records_created: args.records_created ?? [],
              drive_file_id: args.drive_file_id ?? null,
              drive_filename: args.drive_filename ?? null,
            },
            message: `Transcript "${sourceName}" logged as ${args.status}.`,
          }, null, 2) }],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    },
  );
}
