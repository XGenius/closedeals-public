import { supabaseAdmin } from "../db";
import { toCamel, toCamelArray, toSnake } from "../mapper";
import { updateEntityEmbedding } from "../services/entityEmbedding";
import {
  resolveSupportedDocumentMimeType,
  UNSUPPORTED_DOCUMENT_TYPE_ERROR,
} from "../services/documentMime";
import type {
  Document,
  InsertDocument,
  DocumentChunk,
  InsertDocumentChunk,
} from "../schema";

export async function createDocument(data: InsertDocument): Promise<Document> {
  const { data: row, error } = await supabaseAdmin()
    .from("documents")
    .insert(toSnake(data as Record<string, unknown>))
    .select()
    .single();
  if (error) throw error;
  return toCamel<Document>(row);
}

/**
 * Invoke the production `documents-parse` function and verify that it both
 * reports success and leaves the document ready. Transport success alone is
 * not sufficient because the function also returns structured failures.
 */
export async function triggerDocumentParse(
  documentId: string,
  userId: string,
): Promise<{ success: boolean; error?: string }> {
  const document = await getDocument(documentId, userId);
  if (!document) {
    return { success: false, error: "Document not found" };
  }
  const mimeType = resolveSupportedDocumentMimeType(document.filename, document.mimeType);
  if (!mimeType) {
    return { success: false, error: UNSUPPORTED_DOCUMENT_TYPE_ERROR };
  }

  try {
    await updateDocument(documentId, userId, {
      processingStatus: "processing",
      mimeType,
    });
  } catch (err) {
    console.error("[documents] Failed to mark document as processing:", err);
  }

  const { data, error } = await supabaseAdmin().functions.invoke(
    "documents-parse",
    {
      body: {
        documentId,
        userId,
        storagePath: document.storagePath,
        mimeType,
        filename: document.filename,
      },
    },
  );

  const result = data && typeof data === "object"
    ? data as { success?: unknown; error?: unknown }
    : null;
  const responseError = error?.message ??
    (result?.success === true
      ? null
      : typeof result?.error === "string"
        ? result.error
        : "documents-parse returned an invalid response");

  if (responseError) {
    console.error("[documents] Edge function invoke error:", error ?? responseError);
    try {
      await updateDocument(documentId, userId, {
        processingStatus: "error",
        processingError: responseError,
      });
    } catch (patchErr) {
      console.error("[documents] Failed to record parse error:", patchErr);
    }
    return { success: false, error: responseError };
  }

  const parsedDocument = await getDocument(documentId, userId);
  if (!parsedDocument || parsedDocument.processingStatus !== "ready") {
    const statusError = parsedDocument?.processingError ??
      "documents-parse returned without marking the document ready";
    try {
      await updateDocument(documentId, userId, {
        processingStatus: "error",
        processingError: statusError,
      });
    } catch (patchErr) {
      console.error("[documents] Failed to record parser status error:", patchErr);
    }
    return { success: false, error: statusError };
  }

  return { success: true };
}

export async function getDocument(id: string, userId: string): Promise<Document | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("documents")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Document>(row) : undefined;
}

export async function updateDocument(
  id: string,
  userId: string,
  data: Partial<InsertDocument>,
): Promise<Document> {
  const patch = toSnake({ ...data, updatedAt: new Date() } as Record<string, unknown>);
  const { data: row, error } = await supabaseAdmin()
    .from("documents")
    .update(patch)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return toCamel<Document>(row);
}

export async function deleteDocument(id: string, userId: string): Promise<void> {
  const { error } = await supabaseAdmin()
    .from("documents")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function listDocuments(userId: string): Promise<Document[]> {
  const { data: rows, error } = await supabaseAdmin()
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return toCamelArray<Document>((rows ?? []) as Record<string, unknown>[]);
}

export async function findDocumentByTag(
  userId: string,
  tag: string,
): Promise<Document | undefined> {
  const { data: row, error } = await supabaseAdmin()
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .contains("tags", [tag])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return row ? toCamel<Document>(row) : undefined;
}

/**
 * Find a legacy connector document only when the supplied provenance tags
 * identify exactly one active row. This conservative lookup lets callers
 * migrate container-keyed identities after a folder move without guessing
 * when the same opaque object ID exists in more than one source namespace.
 */
export async function findUniqueDocumentByTags(
  userId: string,
  tags: string[],
): Promise<Document | undefined> {
  if (tags.length === 0) return undefined;
  const { data: rows, error } = await supabaseAdmin()
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .contains("tags", tags)
    .order("updated_at", { ascending: false })
    .limit(2);
  if (error) throw error;
  const candidates = (rows ?? []) as Record<string, unknown>[];
  return candidates.length === 1 ? toCamel<Document>(candidates[0]) : undefined;
}

export async function createDocumentChunks(
  chunks: InsertDocumentChunk[],
): Promise<DocumentChunk[]> {
  if (chunks.length === 0) return [];
  const payload = chunks.map((c) => toSnake(c as Record<string, unknown>));
  const { data: rows, error } = await supabaseAdmin()
    .from("document_chunks")
    .insert(payload as never)
    .select();
  if (error) throw error;
  const results = toCamelArray<DocumentChunk>((rows ?? []) as Record<string, unknown>[]);
  for (const chunk of results) {
    await updateEntityEmbedding("document_chunks", chunk.id, "document_chunk", {
      content: chunk.content,
    });
  }
  return results;
}

export async function getDocumentChunks(documentId: string): Promise<DocumentChunk[]> {
  const { data: rows, error } = await supabaseAdmin()
    .from("document_chunks")
    .select("*")
    .eq("document_id", documentId)
    .order("chunk_index", { ascending: true });
  if (error) throw error;
  return toCamelArray<DocumentChunk>((rows ?? []) as Record<string, unknown>[]);
}

export async function deleteDocumentChunks(documentId: string): Promise<void> {
  const { error } = await supabaseAdmin()
    .from("document_chunks")
    .delete()
    .eq("document_id", documentId);
  if (error) throw error;
}
