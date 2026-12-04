/**
 * Worker Embedding Adapter
 *
 * Workers-compatible port of server/services/llm/embeddingAdapter.ts.
 * Uses native `fetch()` (no OpenAI SDK) to call the embeddings endpoint
 * and resolves the API key via AsyncLocalStorage (getEnv()) instead of
 * process.env -- which doesn't exist in the Cloudflare Workers runtime.
 *
 * Model: text-embedding-3-large at full 3072 dimensions, stored as
 * halfvec(3072) in Postgres to match the Node server behavior.
 */
import { getEnv } from "../db";

// ---- Model config (must match server/services/llm/embeddingAdapter.ts)
export const EMBEDDING_DIMENSIONS: Record<string, number> = {
  "text-embedding-3-small": 1536,
  "text-embedding-3-large": 3072,
  "text-embedding-ada-002": 1536,
};

export const EMBEDDING_MODEL = "text-embedding-3-large";
export const EMBEDDING_DIMENSION = EMBEDDING_DIMENSIONS[EMBEDDING_MODEL];
export const PGVECTOR_TYPE = `halfvec(${EMBEDDING_DIMENSION})`;

const OPENAI_EMBEDDINGS_URL = "https://api.openai.com/v1/embeddings";

/**
 * Thrown when the embeddings provider rejects a request.
 *
 * Carries the HTTP status and nothing else on purpose. Callers need the status
 * to decide whether to degrade; nobody downstream needs the provider's prose,
 * and that prose is exactly what could expose a key prefix to callers in an earlier version.
 *
 * `isAuthFailure` distinguishes "our credential is wrong", which degrades every
 * tenant at once and should page us, from a transient 429/5xx.
 */
export class EmbeddingProviderError extends Error {
  readonly name = "EmbeddingProviderError";

  constructor(readonly status: number) {
    super(`Embedding provider request failed with status ${status}`);
  }

  get isAuthFailure(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

interface OpenAIEmbeddingsResponse {
  data: Array<{ embedding: number[]; index: number; object: string }>;
  model: string;
  usage: { prompt_tokens: number; total_tokens: number };
}

/**
 * Check if the embedding API is enabled -- i.e. the API key is present
 * on the current request env. Safe to call inside a withSupabase scope.
 */
export function isEmbeddingEnabled(): boolean {
  try {
    return !!getEnv().OPENAI_API_KEY;
  } catch {
    // Outside request scope -- treat as disabled rather than throwing.
    return false;
  }
}

/**
 * Generate an embedding for a single text.
 */
export async function generateEmbedding(
  text: string,
  model?: string,
): Promise<number[]> {
  const [embedding] = await generateEmbeddings([text], model);
  return embedding;
}

/**
 * Generate embeddings for one or more texts via OpenAI's REST API.
 *
 * Returns just the vectors (no usage metadata) because the Worker callers
 * don't need it. If a future caller does, widen the return type.
 */
export async function generateEmbeddings(
  texts: string[],
  model?: string,
): Promise<number[][]> {
  const env = getEnv();
  if (!env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY not set");
  }

  const response = await fetch(OPENAI_EMBEDDINGS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model || EMBEDDING_MODEL,
      input: texts,
    }),
  });

  if (!response.ok) {
    // Do NOT put the upstream body in the thrown message. Provider error bodies
    // carry credential material: OpenAI's 401 echoes the offending key with only
    // the middle masked, so the prefix and trailing characters survive. That
    // message reached tenants' MCP clients verbatim.
    //
    // The full body is logged server-side, where triage needs it, and the client
    // gets a typed error carrying only the status.
    const body = await response.text().catch(() => "<unreadable>");
    console.error(
      `[EmbeddingAdapter] OpenAI embeddings request failed: ${response.status} ${body.slice(0, 2000)}`,
    );
    throw new EmbeddingProviderError(response.status);
  }

  const data = (await response.json()) as OpenAIEmbeddingsResponse;
  return data.data.map((d) => d.embedding);
}
