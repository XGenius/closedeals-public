/**
 * Worker Hybrid Search Service
 *
 * Workers-compatible port of server/services/hybridSearch.ts. Calls three
 * Supabase RPCs defined in migration 024:
 *
 *   - hybrid_search(p_user_id, p_table_name, p_query_text, p_query_embedding,
 *                   p_match_count, p_rrf_k)
 *     Combines pgvector cosine similarity with plainto_tsquery FTS via
 *     Reciprocal Rank Fusion. Returns (id, rrf_score, vector_rank, fts_rank).
 *
 *   - fts_only_search(p_user_id, p_table_name, p_query_text, p_limit)
 *     FTS-only fallback used when OpenAI embedding generation fails. Returns
 *     (id, fts_score).
 *
 *   - fetch_rows_by_ids(p_user_id, p_table_name, p_ids)
 *     Hydrates hits by returning row_to_json(t)::jsonb rows for the ids,
 *     scoped to the user and deleted_at IS NULL.
 *
 * The Worker environment has no OpenAI SDK or Supabase server-side helpers;
 * we rely on `fetch()` for the embeddings call and the service-role Supabase
 * client resolved via AsyncLocalStorage (`supabaseAdmin()` from ../db).
 */
import { supabaseAdmin } from "../db";
import { EmbeddingProviderError, generateEmbedding } from "./embeddingAdapter";

export type SearchableTable =
  | "contacts"
  | "companies"
  | "deals"
  | "activities"
  | "document_chunks"
  | "intelligence";

export interface HybridSearchResult {
  id: string;
  rrfScore: number;
}

/**
 * A search result set plus whether it was produced WITHOUT vector recall.
 *
 * `degraded` is an earlier regression. When embeddings are unavailable
 * every search silently falls back to full-text only, and callers previously had
 * no way to tell. That matters most for NEGATIVE results: the scheduled routines
 * use search as a duplicate-deal and duplicate-contact guard before writing
 * records, and "no match found" means something very different when half the
 * ranking signal is offline. A caller seeing `degraded: true` can decline to
 * trust an empty result rather than creating a duplicate.
 */
export interface HybridSearchOutcome {
  hits: HybridSearchResult[];
  degraded: boolean;
}

/**
 * The response fragment every search surface splices in when results came from
 * the FTS-only fallback. Returns an empty object on the healthy path so a normal
 * response is byte-identical to before this existed.
 *
 * Centralised so `search`, `team_search`, and `search_intelligence` cannot drift
 * into describing the same condition three different ways.
 */
export function degradedNote(degraded: boolean): Record<string, unknown> {
  if (!degraded) return {};
  return {
    degraded: true,
    degraded_reason: "semantic_search_unavailable",
    degraded_detail:
      "Vector recall is unavailable, so these results came from full-text matching alone. " +
      "Recall is reduced: treat an empty or thin result as inconclusive rather than as proof " +
      "that nothing exists, and do not rely on it as a duplicate check before creating records.",
  };
}

export interface SearchWithContextResult {
  table: SearchableTable;
  results: Array<Record<string, unknown>>;
  /** True when this table's results came from the FTS-only fallback. */
  degraded: boolean;
}

/**
 * Single-table hybrid search.
 *
 * Generates a 3072-dim `text-embedding-3-large` embedding for the query and
 * calls the `hybrid_search` RPC. Falls back to FTS-only if the embedding
 * request fails (network / quota / missing key).
 */
export async function hybridSearch(
  userId: string,
  table: string,
  query: string,
  opts?: { matchCount?: number; rrfK?: number },
): Promise<HybridSearchOutcome> {
  const matchCount = opts?.matchCount ?? 20;
  const rrfK = opts?.rrfK ?? 60;

  let embedding: number[];
  try {
    embedding = await generateEmbedding(query);
  } catch (err) {
    // An auth failure is OUR credential being wrong, which degrades every tenant
    // at once, so it is logged at error level to be greppable. Anything else is
    // more likely transient. Either way the fallback is the same.
    const authFailure = err instanceof EmbeddingProviderError && err.isAuthFailure;
    const log = authFailure ? console.error : console.warn;
    log(
      `[HybridSearch] Embedding generation failed (${
        err instanceof EmbeddingProviderError ? `status ${err.status}` : "non-provider error"
      }), falling back to FTS only:`,
      err,
    );
    return { hits: await ftsOnlySearch(userId, table, query, matchCount), degraded: true };
  }

  // pgvector accepts a bracketed literal via supabase-js; halfvec(3072) cast
  // happens server-side inside the RPC.
  const embeddingLiteral = `[${embedding.join(",")}]`;

  try {
    const { data, error } = await supabaseAdmin().rpc("hybrid_search", {
      p_user_id: userId,
      p_table_name: table,
      p_query_text: query,
      p_query_embedding: embeddingLiteral,
      p_match_count: matchCount,
      p_rrf_k: rrfK,
    });

    if (error) {
      console.error("[HybridSearch] hybrid_search RPC error:", error);
      return { hits: [], degraded: false };
    }

    const rows = (data ?? []) as Array<Record<string, unknown>>;
    return {
      hits: rows.map((row) => ({
        id: row.id as string,
        rrfScore: Number(row.rrf_score),
      })),
      degraded: false,
    };
  } catch (err) {
    console.error("[HybridSearch] hybrid_search RPC threw:", err);
    return { hits: [], degraded: false };
  }
}

/**
 * The CRM tables team_search spans. The `hybrid_search_team` RPC searches ONE
 * table per call (its `p_table_name` arg), so the wrapper fans out across these
 * and merges, mirroring the single-user `searchWithContext`.
 */
const TEAM_SEARCH_TABLES: SearchableTable[] = [
  "contacts",
  "companies",
  "deals",
  "activities",
  "document_chunks",
  "intelligence",
];

/**
 * FTS-only fallback. Produces synthetic rrfScores so callers can still rank
 * by `rrfScore` alongside real hybrid hits.
 */
async function ftsOnlySearch(
  userId: string,
  table: string,
  query: string,
  limit: number,
): Promise<HybridSearchResult[]> {
  try {
    const { data, error } = await supabaseAdmin().rpc("fts_only_search", {
      p_user_id: userId,
      p_table_name: table,
      p_query_text: query,
      p_limit: limit,
    });

    if (error) {
      console.error("[HybridSearch] fts_only_search RPC error:", error);
      return [];
    }

    const rows = (data ?? []) as Array<Record<string, unknown>>;
    return rows.map((row, idx) => ({
      id: row.id as string,
      rrfScore: 1.0 / (60 + idx + 1),
    }));
  } catch (err) {
    console.error("[HybridSearch] fts_only_search RPC threw:", err);
    return [];
  }
}

/**
 * Hydrate hits via `fetch_rows_by_ids`. Preserves the RRF ranking by merging
 * the `_rrfScore` onto each returned row.
 */
async function hydrateResults(
  userId: string,
  table: SearchableTable,
  hits: HybridSearchResult[],
): Promise<Array<Record<string, unknown>>> {
  if (hits.length === 0) return [];

  const ids = hits.map((h) => h.id);
  const scoreMap = new Map(hits.map((h) => [h.id, h.rrfScore]));

  try {
    const { data, error } = await supabaseAdmin().rpc("fetch_rows_by_ids", {
      p_user_id: userId,
      p_table_name: table,
      p_ids: ids,
    });

    if (error) {
      console.error("[HybridSearch] fetch_rows_by_ids RPC error:", error);
      return [];
    }

    const rows = (data ?? []) as Array<Record<string, unknown>>;
    return rows
      .map((row) => ({
        ...row,
        _rrfScore: scoreMap.get(row.id as string) ?? 0,
      }))
      .sort(
        (a, b) => (b._rrfScore as number) - (a._rrfScore as number),
      );
  } catch (err) {
    console.error("[HybridSearch] fetch_rows_by_ids RPC threw:", err);
    return [];
  }
}

/**
 * Cross-table search. Runs `hybridSearch` for each requested table in
 * parallel and hydrates each hit set. Returns one entry per table in the
 * same order as `tables`.
 */
export async function searchWithContext(
  userId: string,
  query: string,
  tables: SearchableTable[],
): Promise<SearchWithContextResult[]> {
  return Promise.all(
    tables.map(async (table) => {
      const { hits, degraded } = await hybridSearch(userId, table, query, { matchCount: 10 });
      const results = await hydrateResults(userId, table, hits);
      return { table, results, degraded };
    }),
  );
}
