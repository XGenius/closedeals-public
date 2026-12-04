-- 058: single-user search RPCs tolerate tables without deleted_at.
--
-- `activities` has no deleted_at column, but hybrid_search, fts_only_search and
-- fetch_rows_by_ids filtered on it unconditionally, so any search over
-- `activities` failed with Postgres 42703 (PostgREST 400): hybrid_search
-- returned no results and the FTS fallback and row fetch errored. The team
-- variants (hybrid_search_team, fts_only_search_team) already add the clause
-- only when the column exists; this brings the single-user ones in line.
--
-- CREATE OR REPLACE keeps each function's existing grants. Bodies are otherwise
-- identical to the live definitions. Idempotent.

create or replace function hybrid_search(
  p_user_id varchar,
  p_table_name text,
  p_query_text text,
  p_query_embedding halfvec,
  p_match_count integer default 20,
  p_rrf_k integer default 60
)
returns table (id varchar, rrf_score double precision, vector_rank integer, fts_rank integer)
language plpgsql
as $$
declare
  v_sql text;
  v_deleted_clause text := '';
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = p_table_name
      and column_name = 'deleted_at'
  ) then
    v_deleted_clause := ' AND deleted_at IS NULL';
  end if;

  v_sql := format(
    'WITH vector_results AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> $1) AS rank
      FROM %I WHERE user_id = $2%s AND embedding IS NOT NULL
      ORDER BY embedding <=> $1 LIMIT $3
    ), fts_results AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(search_vector, plainto_tsquery(''english'', $4)) DESC) AS rank
      FROM %I WHERE user_id = $2%s AND search_vector @@ plainto_tsquery(''english'', $4)
      ORDER BY ts_rank_cd(search_vector, plainto_tsquery(''english'', $4)) DESC LIMIT $3
    )
    SELECT COALESCE(v.id, f.id) AS id,
      (COALESCE(1.0 / ($5 + v.rank), 0.0) + COALESCE(1.0 / ($5 + f.rank), 0.0))::double precision AS rrf_score,
      v.rank::integer AS vector_rank,
      f.rank::integer AS fts_rank
    FROM vector_results v FULL OUTER JOIN fts_results f ON v.id = f.id
    ORDER BY rrf_score DESC LIMIT $3',
    p_table_name, v_deleted_clause, p_table_name, v_deleted_clause
  );
  return query execute v_sql using p_query_embedding, p_user_id, p_match_count, p_query_text, p_rrf_k;
end;
$$;

create or replace function fts_only_search(
  p_user_id varchar,
  p_table_name text,
  p_query_text text,
  p_limit integer default 20
)
returns table (id varchar, fts_score double precision)
language plpgsql
as $$
declare
  v_sql text;
  v_deleted_clause text := '';
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = p_table_name
      and column_name = 'deleted_at'
  ) then
    v_deleted_clause := ' AND deleted_at IS NULL';
  end if;

  v_sql := format(
    'SELECT id::varchar AS id,
            ts_rank_cd(search_vector, plainto_tsquery(''english'', $2))::double precision AS fts_score
     FROM %I
     WHERE user_id = $1%s
       AND search_vector @@ plainto_tsquery(''english'', $2)
     ORDER BY fts_score DESC
     LIMIT $3',
    p_table_name, v_deleted_clause
  );
  return query execute v_sql using p_user_id, p_query_text, p_limit;
end;
$$;

create or replace function fetch_rows_by_ids(
  p_user_id varchar,
  p_table_name text,
  p_ids text[]
)
returns setof jsonb
language plpgsql
as $$
declare
  v_sql text;
  v_deleted_clause text := '';
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = p_table_name
      and column_name = 'deleted_at'
  ) then
    v_deleted_clause := ' AND t.deleted_at IS NULL';
  end if;

  v_sql := format(
    'SELECT to_jsonb(t.*)
     FROM %I t
     WHERE t.user_id = $1%s
       AND t.id = ANY($2::varchar[])',
    p_table_name, v_deleted_clause
  );
  return query execute v_sql using p_user_id, p_ids;
end;
$$;
