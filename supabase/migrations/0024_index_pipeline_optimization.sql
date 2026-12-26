-- =============================================================================
-- 0024_index_pipeline_optimization.sql
--
-- Index pipeline upgrades:
--   1. Enable unaccent + pg_trgm extensions and immutable_unaccent() helper
--   2. Add contextual retrieval & idempotent indexing columns on documents and
--      document_chunks (context_header, section_title, content_hash, ingestion_stage)
--   3. Rebuild document_chunks.fts with weighted bilingual ('english' + 'simple')
--      unaccented tsvector covering context_header, section_title, and content
--   4. Replace empty-table IVFFlat index on kg_entities with HNSW, add GIN index
--      on kg_entities.aliases, case-insensitive entity lookup index, and unique
--      chunk-mention constraint
--   5. Upgrade hybrid_search and find_kg_entities_by_embedding to configure
--      pgvector 0.8+ HNSW ef_search and iterative_scan + unaccented FTS
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Extensions and immutable unaccent helper
-- ---------------------------------------------------------------------------

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

do $$
declare
  _schema text;
begin
  select n.nspname into _schema
  from pg_extension e
  join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'unaccent';

  execute format(
    'create or replace function public.immutable_unaccent(text)
     returns text
     language sql
     immutable
     parallel safe
     strict
     as $fn$ select %I.unaccent(%L::regdictionary, $1); $fn$;',
    _schema,
    _schema || '.unaccent'
  );
end;
$$;

comment on function public.immutable_unaccent(text) is
  'Immutable wrapper around unaccent() for generated tsvector columns and expression indexes.';

-- ---------------------------------------------------------------------------
-- 2. Documents metadata hygiene & idempotency columns
-- ---------------------------------------------------------------------------

alter table public.documents
  add column if not exists content_hash    text,
  add column if not exists ingestion_stage text;

comment on column public.documents.content_hash is
  'SHA-256 hex digest of normalized extracted document text for deduplication and idempotent re-indexing.';
comment on column public.documents.ingestion_stage is
  'Granular pipeline stage: extracting | chunking | contextualizing | embedding | indexing_kg | done | failed.';

create index if not exists documents_content_hash_idx
  on public.documents (content_hash)
  where content_hash is not null;

-- Trim stray CR/LF/tabs from existing author_name values
update public.documents
set author_name = btrim(regexp_replace(author_name, '[\r\n\t]+', ' ', 'g'))
where author_name is not null
  and author_name <> btrim(regexp_replace(author_name, '[\r\n\t]+', ' ', 'g'));

-- ---------------------------------------------------------------------------
-- 3. Contextual retrieval & content-hash columns on document_chunks + FTS
-- ---------------------------------------------------------------------------

alter table public.document_chunks
  add column if not exists context_header text,
  add column if not exists section_title  text,
  add column if not exists content_hash   text;

comment on column public.document_chunks.context_header is
  'Situating header (document metadata + contextual summary) prepended before embedding and FTS indexing while keeping content verbatim.';
comment on column public.document_chunks.section_title is
  'Detected heading/section title for this chunk, if available.';
comment on column public.document_chunks.content_hash is
  'SHA-256 hex digest of contextualized embedding input to skip re-embedding unchanged chunks.';

-- Drop duplicate non-unique index that mirrors document_chunks_document_id_chunk_index_key
drop index if exists public.document_chunks_document_id_idx;

-- Rebuild FTS generated column: weight A = context_header + section_title, weight B = content
-- Combines 'english' (stemmed) and 'simple' (proper nouns, Tagalog, Arabic, Spanish, Chinese)
drop index if exists public.document_chunks_fts_idx;
alter table public.document_chunks drop column if exists fts;

alter table public.document_chunks
  add column fts tsvector
  generated always as (
    setweight(
      to_tsvector(
        'english',
        public.immutable_unaccent(coalesce(context_header, '') || ' ' || coalesce(section_title, ''))
      ),
      'A'
    ) ||
    setweight(
      to_tsvector(
        'simple',
        public.immutable_unaccent(coalesce(context_header, '') || ' ' || coalesce(section_title, ''))
      ),
      'A'
    ) ||
    setweight(
      to_tsvector(
        'english',
        public.immutable_unaccent(coalesce(content, ''))
      ),
      'B'
    ) ||
    setweight(
      to_tsvector(
        'simple',
        public.immutable_unaccent(coalesce(content, ''))
      ),
      'B'
    )
  ) stored;

create index document_chunks_fts_idx
  on public.document_chunks using gin (fts);

-- ---------------------------------------------------------------------------
-- 4. Knowledge Graph index upgrades (HNSW + aliases GIN + mention uniqueness)
-- ---------------------------------------------------------------------------

-- Replace empty-table IVFFlat index with HNSW for reliable entity recall
drop index if exists public.kg_entities_embedding_idx;

create index if not exists kg_entities_embedding_hnsw_idx
  on public.kg_entities
  using hnsw (embedding halfvec_cosine_ops)
  with (m = 16, ef_construction = 64);

comment on index public.kg_entities_embedding_hnsw_idx is
  'HNSW index on kg_entities.embedding replacing legacy empty-table IVFFlat index.';

-- Eliminate sequential scans on .contains('aliases', [name])
create index if not exists kg_entities_aliases_gin_idx
  on public.kg_entities using gin (aliases);

-- Fast case-insensitive entity resolution
create index if not exists kg_entities_lower_name_type_idx
  on public.kg_entities (lower(name), entity_type);

-- Deduplicate any existing duplicate chunk-level mentions before adding unique index
delete from public.kg_entity_mentions a
using public.kg_entity_mentions b
where a.id < b.id
  and a.entity_id = b.entity_id
  and a.document_id = b.document_id
  and a.chunk_id is not null
  and a.chunk_id = b.chunk_id;

create unique index if not exists kg_entity_mentions_unique_chunk_idx
  on public.kg_entity_mentions (entity_id, document_id, chunk_id)
  where chunk_id is not null;

-- ---------------------------------------------------------------------------
-- 5. Upgrade hybrid_search & find_kg_entities_by_embedding RPCs
-- ---------------------------------------------------------------------------

create or replace function public.hybrid_search(
  query_text          text,
  query_vector        halfvec(3072),
  match_count         int   default 30,
  rrf_k               int   default 60,
  topic_tag_id        uuid  default null,
  scope_document_id   uuid  default null
)
returns table (
  chunk_id       uuid,
  document_id    uuid,
  document_title text,
  document_date  text,
  chunk_index    int,
  content        text,
  cosine_score   float,
  rrf_score      float
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_unaccented text;
  v_tsquery    tsquery;
begin
  -- Configure pgvector HNSW recall and pgvector 0.8+ iterative scan for filtered queries
  perform set_config('hnsw.ef_search', '100', true);
  begin
    perform set_config('hnsw.iterative_scan', 'relaxed_order', true);
  exception when undefined_object then
    null;
  end;

  v_unaccented := public.immutable_unaccent(coalesce(query_text, ''));
  v_tsquery := websearch_to_tsquery('english', v_unaccented)
            || websearch_to_tsquery('simple', v_unaccented);

  return query
  with

  -- Vector search
  vector_results as (
    select
      dc.id                                              as chunk_id,
      dc.document_id,
      dc.chunk_index,
      dc.content,
      1 - (dc.embedding <=> query_vector)::float         as cosine_score,
      row_number() over (
        order by dc.embedding <=> query_vector
      )                                                  as vector_rank
    from public.document_chunks dc
    join public.documents d on d.id = dc.document_id
    where d.status = 'published'
      and dc.embedding is not null
      and (scope_document_id is null or dc.document_id = scope_document_id)
      and (topic_tag_id is null or exists (
        select 1 from public.document_tags dt
        where dt.document_id = dc.document_id
          and dt.tag_id = topic_tag_id
      ))
    order by dc.embedding <=> query_vector
    limit 50
  ),

  -- Full-text search (contextualized, weighted, unaccented English + simple)
  fts_results as (
    select
      dc.id                                              as chunk_id,
      dc.document_id,
      dc.chunk_index,
      dc.content,
      ts_rank(dc.fts, v_tsquery)::float                  as fts_rank_score,
      row_number() over (
        order by ts_rank(dc.fts, v_tsquery) desc
      )                                                  as fts_rank
    from public.document_chunks dc
    join public.documents d on d.id = dc.document_id
    where d.status = 'published'
      and v_tsquery is not null
      and v_tsquery <> ''::tsquery
      and dc.fts @@ v_tsquery
      and (scope_document_id is null or dc.document_id = scope_document_id)
      and (topic_tag_id is null or exists (
        select 1 from public.document_tags dt
        where dt.document_id = dc.document_id
          and dt.tag_id = topic_tag_id
      ))
    order by fts_rank_score desc
    limit 50
  ),

  -- RRF merge
  merged as (
    select
      coalesce(vr.chunk_id, fr.chunk_id)                 as chunk_id,
      coalesce(vr.document_id, fr.document_id)           as document_id,
      coalesce(vr.chunk_index, fr.chunk_index)           as chunk_index,
      coalesce(vr.content, fr.content)                   as content,
      coalesce(vr.cosine_score, 0.0)                     as cosine_score,
      (
        coalesce(1.0 / (rrf_k + vr.vector_rank), 0.0)
        + coalesce(1.0 / (rrf_k + fr.fts_rank), 0.0)
      )                                                  as rrf_score
    from vector_results vr
    full outer join fts_results fr on fr.chunk_id = vr.chunk_id
  )

  select
    m.chunk_id,
    m.document_id,
    d.title             as document_title,
    d.date_of_origin    as document_date,
    m.chunk_index,
    m.content,
    m.cosine_score::float,
    m.rrf_score::float
  from merged m
  join public.documents d on d.id = m.document_id
  order by m.rrf_score desc
  limit match_count;
end;
$$;

comment on function public.hybrid_search(text, halfvec, int, int, uuid, uuid) is
  'Hybrid vector (HNSW ef_search=100 + iterative_scan) + weighted unaccented FTS search over published document_chunks using RRF.';

grant execute on function public.hybrid_search(text, halfvec, int, int, uuid, uuid) to authenticated;
grant execute on function public.hybrid_search(text, halfvec, int, int, uuid, uuid) to service_role;

create or replace function public.find_kg_entities_by_embedding(
  query_vector   halfvec(3072),
  match_count    int    default 10,
  min_similarity float  default 0.7
)
returns table (
  entity_id    uuid,
  entity_name  text,
  entity_type  text,
  similarity   float
)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform set_config('hnsw.ef_search', '64', true);
  begin
    perform set_config('hnsw.iterative_scan', 'relaxed_order', true);
  exception when undefined_object then
    null;
  end;

  return query
  select
    e.id                                         as entity_id,
    e.name                                       as entity_name,
    e.entity_type,
    (1 - (e.embedding <=> query_vector))::float  as similarity
  from public.kg_entities e
  where e.embedding is not null
    and (1 - (e.embedding <=> query_vector)) >= min_similarity
  order by e.embedding <=> query_vector
  limit match_count;
end;
$$;

comment on function public.find_kg_entities_by_embedding(halfvec, int, float) is
  'Find KG entities similar to a given embedding vector using HNSW index with tuned ef_search.';

grant execute on function public.find_kg_entities_by_embedding(halfvec, int, float) to authenticated;
grant execute on function public.find_kg_entities_by_embedding(halfvec, int, float) to service_role;
