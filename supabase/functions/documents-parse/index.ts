/**
 * Supabase Edge Function: Documents Parse
 *
 * Parses uploaded documents (PDF via pdf-parse-fork, DOCX via mammoth),
 * chunks the extracted text, generates OpenAI embeddings, and stores the
 * chunks + embeddings into the document_chunks table.
 *
 * Trigger: POST with { documentId, storagePath, mimeType, userId }.
 *
 * Runtime: Deno (Supabase Edge Functions). Uses npm: specifier for the
 * Node parsers, esm.sh for the Supabase JS client.
 *
 * Matches the Node implementation in:
 *   - server/services/documentParser.ts
 *   - server/services/documentChunker.ts
 *   - server/services/llm/embeddingAdapter.ts
 */

import pdfParse from "npm:pdf-parse-fork@1.2.0";
import mammoth from "npm:mammoth@1.8.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ============================================================================
// Constants: match server/services/llm/embeddingAdapter.ts
// ============================================================================

const STORAGE_BUCKET = "files";
const EMBEDDING_MODEL = "text-embedding-3-large";
const EMBEDDING_DIMENSION = 3072;

// Chunking parameters: match server/services/documentChunker.ts
const TARGET_TOKENS = 800;
const OVERLAP_TOKENS = 120;
const MAX_TOKENS = 1000;

// Supported MIME types
const MIME_PDF = "application/pdf";
const MIME_DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// CORS
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// ============================================================================
// Types
// ============================================================================

interface ParseRequest {
  documentId: string;
  storagePath: string;
  mimeType: string;
  userId: string;
}

interface DocumentChunk {
  content: string;
  chunkIndex: number;
  tokenCount: number;
  pageNumber?: number;
  sectionTitle?: string;
}

interface ParseResult {
  text: string;
  metadata: { pages?: number; sections?: string[] };
}

// ============================================================================
// Parsing
// ============================================================================

async function parsePDF(buffer: Uint8Array): Promise<ParseResult> {
  // pdf-parse-fork accepts a Buffer-like input. Deno's Uint8Array works
  // because the library reads bytes directly.
  const result = await pdfParse(buffer);
  return {
    text: (result.text ?? "").trim(),
    metadata: { pages: result.numpages },
  };
}

async function parseDOCX(buffer: Uint8Array): Promise<ParseResult> {
  // mammoth expects a Node Buffer. Convert via Buffer polyfill available
  // in the Deno edge runtime.
  const nodeBuffer = (globalThis as any).Buffer
    ? (globalThis as any).Buffer.from(buffer)
    : buffer;
  const result = await mammoth.extractRawText({ buffer: nodeBuffer });
  const text = (result.value ?? "").trim();

  // Heuristic: short lines without terminal punctuation are likely headings
  const sections: string[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (
      trimmed.length > 0 &&
      trimmed.length < 100 &&
      !/[.!?,;:]$/.test(trimmed) &&
      /^[A-Z0-9]/.test(trimmed)
    ) {
      sections.push(trimmed);
    }
  }

  return {
    text,
    metadata: { sections: sections.length > 0 ? sections : undefined },
  };
}

// ============================================================================
// Chunking: matches server/services/documentChunker.ts behavior
// ============================================================================

function estimateTokens(text: string): number {
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  return Math.ceil(wordCount / 0.75);
}

function getOverlapText(text: string, targetTokens: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  const targetWords = Math.ceil(targetTokens * 0.75);
  if (words.length <= targetWords) return text;
  return words.slice(-targetWords).join(" ");
}

function splitIntoParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

function chunkText(text: string): DocumentChunk[] {
  if (!text.trim()) return [];

  const paragraphs = splitIntoParagraphs(text);
  const chunks: DocumentChunk[] = [];
  let currentParagraphs: string[] = [];
  let currentTokens = 0;
  let overlapPrefix = "";

  const flushChunk = () => {
    if (currentParagraphs.length === 0) return;
    const content = overlapPrefix
      ? overlapPrefix + "\n\n" + currentParagraphs.join("\n\n")
      : currentParagraphs.join("\n\n");

    chunks.push({
      content,
      chunkIndex: chunks.length,
      tokenCount: estimateTokens(content),
    });

    overlapPrefix = getOverlapText(
      currentParagraphs.join("\n\n"),
      OVERLAP_TOKENS,
    );
    currentParagraphs = [];
    currentTokens = 0;
  };

  for (const paragraph of paragraphs) {
    const paraTokens = estimateTokens(paragraph);

    // Oversized paragraph: split by sentences
    if (paraTokens > MAX_TOKENS) {
      flushChunk();
      const sentences = paragraph.match(/[^.!?]+[.!?]+\s*/g) ?? [paragraph];
      for (const sentence of sentences) {
        const sentTokens = estimateTokens(sentence);
        if (
          currentTokens + sentTokens > TARGET_TOKENS &&
          currentParagraphs.length > 0
        ) {
          flushChunk();
        }
        currentParagraphs.push(sentence.trim());
        currentTokens += sentTokens;
      }
      continue;
    }

    if (
      currentTokens + paraTokens > TARGET_TOKENS &&
      currentParagraphs.length > 0
    ) {
      flushChunk();
    }

    currentParagraphs.push(paragraph);
    currentTokens += paraTokens;
  }

  flushChunk();
  return chunks;
}

// ============================================================================
// Embeddings: OpenAI text-embedding-3-large @ 3072 dims
// ============================================================================

async function generateEmbeddings(
  texts: string[],
  apiKey: string,
): Promise<number[][]> {
  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input: texts,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(
      `OpenAI embedding request failed: ${response.status} ${errText}`,
    );
  }

  const data = (await response.json()) as {
    data: Array<{ embedding: number[] }>;
  };
  return data.data.map((d) => d.embedding);
}

/**
 * Format a vector as a pgvector / halfvec literal: "[x,y,z]".
 */
function vectorToLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}

// ============================================================================
// Request validation
// ============================================================================

function validateRequest(body: unknown): ParseRequest | { error: string } {
  if (!body || typeof body !== "object") {
    return { error: "Request body must be a JSON object" };
  }
  const b = body as Record<string, unknown>;
  for (const key of ["documentId", "storagePath", "mimeType", "userId"]) {
    if (typeof b[key] !== "string" || !(b[key] as string).trim()) {
      return { error: `Missing or invalid field: ${key}` };
    }
  }
  return {
    documentId: b.documentId as string,
    storagePath: b.storagePath as string,
    mimeType: b.mimeType as string,
    userId: b.userId as string,
  };
}

// ============================================================================
// Caller authentication
// ============================================================================

/**
 * This function runs with the service role and is deployed without gateway
 * JWT verification, so it must authenticate its caller itself. Only the
 * CloseDeals Worker may call it, and the Worker calls with the project's
 * service key as the bearer token. A token is accepted when it equals this
 * function's own service key, or when Supabase Auth's admin API accepts it
 * (which covers the Worker holding a different key format for the same
 * project). The publishable key and user tokens fail both checks.
 */
async function callerHoldsServiceKey(
  req: Request,
  supabaseUrl: string,
  serviceRoleKey: string,
): Promise<boolean> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (!token) return false;
  if (token === serviceRoleKey) return true;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=1`, {
      headers: { apikey: token, Authorization: `Bearer ${token}` },
    });
    await res.body?.cancel();
    return res.status === 200;
  } catch (_err) {
    return false;
  }
}

// ============================================================================
// Handler
// ============================================================================

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ success: false, error: "Method not allowed" }),
      {
        status: 405,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }

  // Env
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const openaiKey = Deno.env.get("OPENAI_API_KEY");

  if (!supabaseUrl || !serviceRoleKey || !openaiKey) {
    return new Response(
      JSON.stringify({
        success: false,
        error:
          "Missing required env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY",
      }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }

  if (!(await callerHoldsServiceKey(req, supabaseUrl, serviceRoleKey))) {
    return new Response(
      JSON.stringify({ success: false, error: "Unauthorized" }),
      {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Parse body
  let payload: ParseRequest;
  try {
    const raw = await req.json();
    const validated = validateRequest(raw);
    if ("error" in validated) {
      return new Response(
        JSON.stringify({ success: false, error: validated.error }),
        {
          status: 400,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    payload = validated;
  } catch (_err) {
    return new Response(
      JSON.stringify({ success: false, error: "Invalid JSON body" }),
      {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }

  const { documentId, mimeType, userId } = payload;

  const fail = async (message: string, status = 500) => {
    try {
      await supabase
        .from("documents")
        .update({
          processing_status: "error",
          processing_error: message.slice(0, 2000),
        })
        .eq("id", documentId)
        .eq("user_id", userId);
    } catch (_e) {
      // swallow: we're already failing
    }
    return new Response(
      JSON.stringify({ success: false, error: message }),
      {
        status,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  };

  try {
    // 0. Resolve the file from the document row, never from the request. The
    //    row is matched on id and owner, so a caller cannot point the parser
    //    at another account's file or file chunks under another account.
    const { data: docRow, error: docError } = await supabase
      .from("documents")
      .select("storage_path")
      .eq("id", documentId)
      .eq("user_id", userId)
      .maybeSingle();
    if (docError || !docRow?.storage_path) {
      return new Response(
        JSON.stringify({ success: false, error: "Document not found" }),
        {
          status: 404,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }
    const storagePath = docRow.storage_path as string;

    // 1. Download from Storage
    const { data: fileBlob, error: dlError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .download(storagePath);

    if (dlError || !fileBlob) {
      return await fail(
        `Storage download failed: ${dlError?.message ?? "unknown error"}`,
      );
    }

    const buffer = new Uint8Array(await fileBlob.arrayBuffer());

    // 2. Parse by MIME type
    let parsed: ParseResult;
    if (mimeType === MIME_PDF) {
      parsed = await parsePDF(buffer);
    } else if (mimeType === MIME_DOCX) {
      parsed = await parseDOCX(buffer);
    } else {
      return await fail(`Unsupported mimeType: ${mimeType}`, 400);
    }

    if (!parsed.text.trim()) {
      return await fail("Parsed document is empty: no text extracted", 422);
    }

    // 3. Chunk
    const chunks = chunkText(parsed.text);
    if (chunks.length === 0) {
      return await fail("Chunking produced no chunks", 422);
    }

    // 4. Generate embeddings: single batch call for efficiency
    const embeddings = await generateEmbeddings(
      chunks.map((c) => c.content),
      openaiKey,
    );

    if (embeddings.length !== chunks.length) {
      return await fail(
        `Embedding count mismatch: got ${embeddings.length}, expected ${chunks.length}`,
      );
    }

    for (const [i, emb] of embeddings.entries()) {
      if (emb.length !== EMBEDDING_DIMENSION) {
        return await fail(
          `Embedding dimension mismatch at index ${i}: got ${emb.length}, expected ${EMBEDDING_DIMENSION}`,
        );
      }
    }

    // 5. Insert chunks
    const rows = chunks.map((c, i) => ({
      document_id: documentId,
      user_id: userId,
      chunk_index: c.chunkIndex,
      content: c.content,
      token_count: c.tokenCount,
      embedding: vectorToLiteral(embeddings[i]),
      metadata: {
        ...(c.pageNumber !== undefined ? { pageNumber: c.pageNumber } : {}),
        ...(c.sectionTitle !== undefined
          ? { sectionTitle: c.sectionTitle }
          : {}),
        ...(parsed.metadata.pages !== undefined
          ? { totalPages: parsed.metadata.pages }
          : {}),
      },
    }));

    const { error: insertError } = await supabase
      .from("document_chunks")
      .insert(rows);

    if (insertError) {
      return await fail(`Chunk insert failed: ${insertError.message}`);
    }

    // 6. Mark document ready
    const { error: updateError } = await supabase
      .from("documents")
      .update({
        processing_status: "ready",
        chunk_count: chunks.length,
        processing_error: null,
      })
      .eq("id", documentId)
      .eq("user_id", userId);

    if (updateError) {
      return await fail(
        `Document status update failed: ${updateError.message}`,
      );
    }

    return new Response(
      JSON.stringify({ success: true, chunkCount: chunks.length }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return await fail(message);
  }
});
