-- =============================================================================
-- 0025_rebuild_hnsw_indexes.sql
--
-- Rebuilds HNSW vector indexes with higher graph construction quality
-- (ef_construction = 128) and refreshes planner statistics after bulk
-- contextual re-indexing updates.
-- =============================================================================

drop index if exists public.document_chunks_embedding_hnsw_idx;

create index document_chunks_embedding_hnsw_idx
  on public.document_chunks
  using hnsw (embedding halfvec_cosine_ops)
  with (m = 16, ef_construction = 128);

comment on index public.document_chunks_embedding_hnsw_idx is
  'HNSW index on halfvec(3072) document chunk embeddings (m=16, ef_construction=128).';

drop index if exists public.kg_entities_embedding_hnsw_idx;

create index kg_entities_embedding_hnsw_idx
  on public.kg_entities
  using hnsw (embedding halfvec_cosine_ops)
  with (m = 16, ef_construction = 128);

comment on index public.kg_entities_embedding_hnsw_idx is
  'HNSW index on halfvec(3072) KG entity embeddings (m=16, ef_construction=128).';

analyze public.document_chunks;
analyze public.kg_entities;
