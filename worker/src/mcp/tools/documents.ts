/**
 * MCP Tools: Documents
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { uploadFile } from "../../services/objectStorage";
import { safeStorageFilename } from "../../services/documentMime";
import {
  buildConnectorSourceKey,
  normalizeFileConnectorProvider,
  normalizeConnectorProvider,
} from "../../services/connectorIdentity";

function sourceTag(name: string, value: string | null | undefined): string | null {
  return value ? `connector_${name}:${encodeURIComponent(value)}` : null;
}

async function contentSha256(
  contentText: string | undefined,
  contentBase64: string | undefined,
): Promise<string | null> {
  let bytes: Uint8Array | null = null;
  if (contentText) {
    bytes = new TextEncoder().encode(contentText);
  } else if (contentBase64) {
    bytes = Uint8Array.from(
      atob(contentBase64),
      (character) => character.charCodeAt(0),
    );
  }
  if (!bytes) return null;

  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function mergeTags(
  tags: string[] | undefined,
  source: Record<string, string | null>,
  existingTags: string[] | null | undefined = [],
): string[] {
  const managedPrefixes = Object.keys(source).map(
    (name) => `connector_${name}:`,
  );
  const customTags = [...(existingTags ?? []), ...(tags ?? [])].filter(
    (tag) => !managedPrefixes.some((prefix) => tag.startsWith(prefix)),
  );

  return Array.from(new Set([
    ...customTags,
    ...Object.entries(source)
      .map(([name, value]) => sourceTag(name, value))
      .filter((tag): tag is string => !!tag),
  ]));
}

async function discardFailedReplacement(
  documentId: string,
  userId: string,
): Promise<void> {
  try {
    await storage.deleteDocumentChunks(documentId);
  } catch (cleanupErr) {
    console.error("[Documents] Failed to remove replacement chunks:", cleanupErr);
  }

  try {
    await storage.deleteDocument(documentId, userId);
  } catch (cleanupErr) {
    console.error("[Documents] Failed to remove replacement document:", cleanupErr);
  }
}

async function retireReplacedDocument(
  documentId: string,
  userId: string,
): Promise<void> {
  try {
    await storage.deleteDocumentChunks(documentId);
    await storage.deleteDocument(documentId, userId);
  } catch (cleanupErr) {
    console.error("[Documents] Failed to retire replaced revision:", cleanupErr);
  }
}

export function registerDocumentTools(server: McpServer, userId: string) {
  server.registerTool(
    "upload_document",
    {
      title: "Upload Document",
      annotations: { title: "Upload Document", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Upload a document to CloseDeals. Creates a document record and triggers " +
        "the parse/chunk/embed pipeline for RAG retrieval. Supports text content " +
        "directly or base64-encoded binary content.",
      inputSchema: z.object({
        filename: z.string().describe("Document filename (e.g. 'pitch_deck.pdf')"),
        content_text: z.string().optional().describe("Plain text content (use this for text documents)"),
        content_base64: z.string().optional().describe("Base64-encoded binary content (use this for PDFs, etc.)"),
        description: z.string().optional().describe("Document description"),
        tags: z.array(z.string()).optional().describe("Tags for categorization"),
        source_provider: z.string().optional().describe("Native connector provider"),
        source_account_id: z.string().optional().describe("Connector account or tenant namespace"),
        source_namespace_id: z.string().optional().describe("Stable drive, library, workspace, site, or recorder namespace used for durable identity"),
        source_container_id: z.string().optional().describe("Movable folder or container provenance. Never used as durable identity."),
        source_object_id: z.string().optional().describe("Opaque provider object ID used for revision lookup and duplicate detection"),
        source_url: z.string().url().optional().describe("Connector-supplied HTTP URL. Never synthesize one from an ID."),
        source_modified_at: z.string().optional().describe("Provider modification timestamp when available"),
        source_version: z.string().optional().describe("Provider version, ETag, or checksum when available"),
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

        const provider = args.source_provider
          ? normalizeFileConnectorProvider(args.source_provider)
          : null;
        const legacyProvider = args.source_provider
          ? normalizeConnectorProvider(args.source_provider)
          : null;
        const sourceKey = args.source_object_id && provider
          ? buildConnectorSourceKey({
              provider,
              accountId: args.source_account_id,
              namespaceId: args.source_namespace_id,
              objectId: args.source_object_id,
            })
          : null;
        const hasExplicitRevision = !!(
          args.source_version || args.source_modified_at
        );
        const contentChecksum = hasExplicitRevision
          ? null
          : await contentSha256(args.content_text, args.content_base64);
        const source = {
          provider,
          account_id: args.source_account_id ?? null,
          namespace_id: args.source_namespace_id ?? null,
          source_namespace_id: args.source_namespace_id ?? null,
          container_id: args.source_container_id ?? null,
          object_id: args.source_object_id ?? null,
          key: sourceKey,
          url: args.source_url ?? null,
          modified_at: args.source_modified_at ?? null,
          version: args.source_version ?? null,
          content_sha256: contentChecksum,
        };
        let existingDocument = sourceKey
          ? await storage.findDocumentByTag(userId, sourceTag("key", sourceKey)!)
          : undefined;
        let legacyIdentityMatched = false;
        if (!existingDocument && sourceKey && provider && args.source_object_id) {
          const providerCandidates = Array.from(new Set(
            [provider, legacyProvider].filter((value): value is string => !!value),
          ));
          const legacyKeys = new Set<string>();
          for (const candidateProvider of providerCandidates) {
            if (args.source_container_id) {
              legacyKeys.add(buildConnectorSourceKey({
                provider: candidateProvider,
                accountId: args.source_account_id,
                containerId: args.source_container_id,
                objectId: args.source_object_id,
              }));
            }
            if (args.source_namespace_id && candidateProvider !== provider) {
              legacyKeys.add(buildConnectorSourceKey({
                provider: candidateProvider,
                accountId: args.source_account_id,
                namespaceId: args.source_namespace_id,
                objectId: args.source_object_id,
              }));
            }
          }
          legacyKeys.delete(sourceKey);
          for (const legacyKey of legacyKeys) {
            existingDocument = await storage.findDocumentByTag(
              userId,
              sourceTag("key", legacyKey)!,
            );
            if (existingDocument) {
              legacyIdentityMatched = true;
              break;
            }
          }

          // A folder move makes the prior container key unknowable. Fall back
          // only when provider/account/object provenance identifies one row.
          if (!existingDocument) {
            for (const candidateProvider of providerCandidates) {
              const identityTags = [
                sourceTag("provider", candidateProvider),
                sourceTag("account_id", args.source_account_id),
                sourceTag("object_id", args.source_object_id),
              ].filter((tag): tag is string => !!tag);
              existingDocument = await storage.findUniqueDocumentByTags(
                userId,
                identityTags,
              );
              if (existingDocument) {
                legacyIdentityMatched = true;
                break;
              }
            }
          }
        }
        const revisionTags = [
          sourceTag("version", args.source_version),
          sourceTag("modified_at", args.source_modified_at),
          sourceTag("content_sha256", contentChecksum),
        ].filter((tag): tag is string => !!tag);
        const existingStatus = existingDocument?.processingStatus;
        const canShortCircuit = existingStatus === "ready" ||
          existingStatus === "processing";
        const duplicateCandidate = existingDocument;
        if (duplicateCandidate && canShortCircuit &&
            (revisionTags.length === 0 || revisionTags.every((tag) => (duplicateCandidate.tags ?? []).includes(tag)))) {
          const upgradedTags = mergeTags(args.tags, source, duplicateCandidate.tags);
          const needsTagUpgrade = upgradedTags.length !== (duplicateCandidate.tags ?? []).length ||
            upgradedTags.some((tag) => !(duplicateCandidate.tags ?? []).includes(tag));
          let duplicateDocument = duplicateCandidate;
          if (legacyIdentityMatched || needsTagUpgrade) {
            duplicateDocument = await storage.updateDocument(duplicateCandidate.id, userId, {
              tags: upgradedTags,
            });
            existingDocument = duplicateDocument;
          }
          return {
            content: [{
              type: "text" as const,
              text: JSON.stringify({
                document: {
                  id: duplicateDocument.id,
                  filename: duplicateDocument.filename,
                  processing_status: duplicateDocument.processingStatus,
                },
                source,
                duplicate: true,
                identity_upgraded: legacyIdentityMatched || needsTagUpgrade,
                in_progress: existingStatus === "processing",
                message: existingStatus === "processing"
                  ? "Connector source revision is already being indexed"
                  : "Connector source revision was already indexed",
              }, null, 2),
            }],
          };
        }

        const canonicalTags = mergeTags(
          args.tags,
          source,
          existingDocument?.tags,
        );
        const keyTag = sourceTag("key", sourceKey);
        const stagingTags = existingDocument && keyTag
          ? canonicalTags.filter((tag) => tag !== keyTag)
          : canonicalTags;

        if (!args.content_text && !args.content_base64) {
          return {
            content: [{ type: "text" as const, text: "Error: Either content_text or content_base64 must be provided" }],
            isError: true,
          };
        }

        let fileSize = 0;
        if (args.content_text) {
          fileSize = new TextEncoder().encode(args.content_text).length;
        } else if (args.content_base64) {
          fileSize = Math.ceil(args.content_base64.length * 0.75);
        }

        const ext = args.filename.split(".").pop()?.toLowerCase() ?? "";
        const mimeTypes: Record<string, string> = {
          pdf: "application/pdf",
          txt: "text/plain",
          md: "text/markdown",
          doc: "application/msword",
          docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          csv: "text/csv",
          json: "application/json",
        };
        const mimeType = mimeTypes[ext] ?? "application/octet-stream";

        const storagePath = `documents/${userId}/${Date.now()}-${safeStorageFilename(args.filename)}`;
        let document = await storage.createDocument({
          userId,
          filename: args.filename,
          mimeType,
          fileSize,
          description: args.description ?? existingDocument?.description ?? null,
          tags: stagingTags,
          processingStatus: "processing",
          storagePath,
        });
        let replacementPromoted = false;

        try {
          if (args.content_text) {
            const textContent = args.content_text;
            const chunkSize = 1000;
            const overlap = 200;
            const chunks: Array<{
              documentId: string;
              userId: string;
              chunkIndex: number;
              content: string;
              metadata: Record<string, unknown>;
            }> = [];

            for (
              let i = 0, idx = 0;
              i < textContent.length;
              i += chunkSize - overlap, idx++
            ) {
              chunks.push({
                documentId: document.id,
                userId,
                chunkIndex: idx,
                content: textContent.slice(i, i + chunkSize),
                metadata: { filename: args.filename, connector_source: source },
              });
            }

            if (chunks.length > 0) {
              await storage.createDocumentChunks(chunks);
            }

            document = await storage.updateDocument(document.id, userId, {
              processingStatus: "ready",
              processingError: null,
              chunkCount: chunks.length,
            });
          } else if (args.content_base64) {
            const binary = Uint8Array.from(atob(args.content_base64), (c) => c.charCodeAt(0));
            const upload = await uploadFile(storagePath, binary, {
              contentType: mimeType,
            });
            if (!upload.success) {
              throw new Error(upload.error ?? "Storage upload failed");
            }

            const parse = await storage.triggerDocumentParse(document.id, userId);
            if (!parse.success) {
              throw new Error(parse.error ?? "Failed to dispatch parser");
            }

            const parsed = await storage.getDocument(document.id, userId);
            if (!parsed || parsed.processingStatus !== "ready") {
              throw new Error(
                parsed?.processingError ??
                  "Document parser returned without producing a ready document",
              );
            }
            document = parsed;
          }

          if (existingDocument) {
            document = await storage.updateDocument(document.id, userId, {
              tags: canonicalTags,
            });
            replacementPromoted = true;
            await retireReplacedDocument(existingDocument.id, userId);
          }
        } catch (processingErr) {
          console.error("[Documents] Ingestion failed:", processingErr);
          try {
            await storage.updateDocument(document.id, userId, {
              processingStatus: "error",
              processingError:
                processingErr instanceof Error
                  ? processingErr.message
                  : String(processingErr),
            });
          } catch (statusErr) {
            console.error("[Documents] Failed to record ingestion error:", statusErr);
          }

          if (existingDocument && !replacementPromoted) {
            await discardFailedReplacement(document.id, userId);
          }
          throw processingErr;
        }

        const refreshed = (await storage.getDocument(document.id, userId)) ?? document;

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  document: {
                    id: refreshed.id,
                    filename: refreshed.filename,
                    processing_status: refreshed.processingStatus,
                    file_size: fileSize,
                  },
                  source,
                  updated_existing: !!existingDocument,
                  message: args.content_text
                    ? "Text content chunked and ready for RAG"
                    : "Document uploaded, parsed, and ready for RAG",
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "delete_document",
    {
      title: "Delete Document",
      annotations: { title: "Delete Document", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Permanently delete a document from CloseDeals. The document disappears from " +
        "list_documents and its indexed content is removed, so it stops appearing in " +
        "search. This cannot be undone with restore_record, which only covers deals, " +
        "contacts, and companies; to get the document back, upload it again. Confirm " +
        "with the user before calling this.",
      inputSchema: z.object({
        document_id: z.string().describe("Document ID to delete"),
      }),
    },
    async (args) => {
      try {
        const document = await storage.getDocument(args.document_id, userId);
        if (!document) {
          return {
            content: [{ type: "text" as const, text: `Document ${args.document_id} not found` }],
            isError: true,
          };
        }

        await storage.deleteDocumentChunks(args.document_id);
        await storage.deleteDocument(args.document_id, userId);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  success: true,
                  deleted_document: { id: document.id, filename: document.filename },
                  reversible: false,
                  note: "Deleted permanently. Upload the file again to bring it back.",
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "list_documents",
    {
      title: "List Documents",
      annotations: { title: "List Documents", readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      description: "List all documents in CloseDeals with their status and metadata",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const documents = await storage.listDocuments(userId);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  count: documents.length,
                  documents: documents.map((d) => ({
                    id: d.id,
                    filename: d.filename,
                    processing_status: d.processingStatus,
                    description: d.description,
                    tags: d.tags,
                    created_at: d.createdAt,
                  })),
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );
}
