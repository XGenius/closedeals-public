/**
 * Document ingestion routes: /api/documents/*
 *
 * Two-step direct-upload flow:
 *   1. POST /upload: the server creates a `documents` row in
 *      `pending` state and hands back a short-lived signed upload URL
 *      plus token. The client PUTs bytes to Supabase Storage (bucket
 *      `files`) using those credentials.
 *   2. POST /ingest: after the PUT succeeds, the client calls this
 *      endpoint so we invoke the `documents-parse` edge function,
 *      which extracts text, chunks it, and writes `document_chunks`.
 *
 * Parsing is deliberately offloaded to an edge function so we don't
 * have to pull pdf-parse / mammoth into the Workers runtime.
 */
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { Env } from "../env";
import { authMiddleware, type AuthVariables } from "../middleware/auth";
import { supabaseAdmin } from "../db";
import { storage } from "../storage";
import {
  resolveSupportedDocumentMimeType,
  safeStorageFilename,
  UNSUPPORTED_DOCUMENT_TYPE_ERROR,
} from "../services/documentMime";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

const STORAGE_BUCKET = "files";

// Matches the bucket's own file_size_limit (migration 050).
const MAX_DOCUMENT_BYTES = 50 * 1024 * 1024;

// ---------------------------------------------------------------------
// POST /api/documents/upload
// ---------------------------------------------------------------------

const uploadSchema = z.object({
  filename: z.string().trim().min(1, "filename is required"),
  mimeType: z.string().optional(),
  fileSize: z.number().optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

app.post(
  "/upload",
  authMiddleware,
  zValidator("json", uploadSchema),
  async (c) => {
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const mimeType = resolveSupportedDocumentMimeType(body.filename, body.mimeType);
    if (!mimeType) {
      return c.json({ error: UNSUPPORTED_DOCUMENT_TYPE_ERROR }, 400);
    }
    if (body.fileSize !== undefined && body.fileSize > MAX_DOCUMENT_BYTES) {
      return c.json({ error: "That file is larger than 50 MB. Upload a smaller PDF or DOCX file." }, 400);
    }

    const storagePath = `documents/${userId}/${Date.now()}-${safeStorageFilename(body.filename)}`;

    // 1. Create the row first so we have an id to return.
    const document = await storage.createDocument({
      userId,
      filename: body.filename,
      mimeType,
      fileSize: body.fileSize ?? null,
      description: body.description ?? null,
      tags: body.tags ?? [],
      processingStatus: "pending",
      storagePath,
    });

    // 2. Mint the signed upload URL. If this fails, soft-delete the
    //    row so we don't leak orphan records.
    const { data, error } = await supabaseAdmin()
      .storage.from(STORAGE_BUCKET)
      .createSignedUploadUrl(storagePath, { upsert: false });

    if (error || !data) {
      try {
        await storage.deleteDocument(document.id, userId);
      } catch (cleanupErr) {
        console.error(
          "[documents] Failed to clean up document after upload URL error:",
          cleanupErr,
        );
      }
      throw new HTTPException(500, {
        message: error?.message ?? "Failed to create signed upload URL",
      });
    }

    return c.json({
      documentId: document.id,
      uploadUrl: data.signedUrl,
      token: data.token,
      storagePath: data.path ?? storagePath,
      bucket: STORAGE_BUCKET,
    });
  },
);

// ---------------------------------------------------------------------
// POST /api/documents/ingest
// ---------------------------------------------------------------------

const ingestSchema = z.object({
  documentId: z.string().min(1, "documentId is required"),
});

app.post(
  "/ingest",
  authMiddleware,
  zValidator("json", ingestSchema),
  async (c) => {
    const userId = c.get("userId");
    const { documentId } = c.req.valid("json");

    const document = await storage.getDocument(documentId, userId);
    if (!document) {
      throw new HTTPException(404, { message: "Document not found" });
    }

    const result = await storage.triggerDocumentParse(documentId, userId);
    if (!result.success) {
      throw new HTTPException(500, {
        message: result.error ?? "Failed to trigger document parse",
      });
    }

    return c.json({ success: true, status: "ready" });
  },
);

export default app;
