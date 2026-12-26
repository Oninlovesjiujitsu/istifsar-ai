
export const SIMILARITY_THRESHOLD = 0.68;

export const DOCUMENT_SCOPE_SIMILARITY_THRESHOLD = 0.62;

export const TOPIC_SCOPE_SIMILARITY_THRESHOLD = 0.64;

/** Offset subtracted from the similarity threshold for scholar-scoped (Dive Deeper) queries. */
export const SCHOLAR_SCOPE_GATE_OFFSET = 0.05;

/** Minimum cosine score for non-graph chunks to survive rerank noise filtering. */
export const RERANK_MIN_COSINE_SCORE = 0.60;

/** Minimum RRF score (with rrf_k=60) to retain a sub-threshold chunk via combined vector+FTS match.
 *  A single vector-only rank-1 hit yields 1/61 ≈ 0.01639, so 0.0165 requires a dual-signal match. */
export const RERANK_MIN_RRF_SCORE = 0.0165;

export const CHUNK_SIZE_TOKENS = 550;

export const CHUNK_OVERLAP_TOKENS = 100;

/** Windowing & concurrency constants for indexing pipeline. */
export const KG_WINDOW_CHUNKS = 4;
export const KG_WINDOW_STRIDE = 3;
export const KG_EXTRACTION_CONCURRENCY = 3;
export const CONTEXT_ENRICH_BATCH_SIZE = 10;
export const CONTEXT_ENRICH_CONCURRENCY = 4;

export const RETRIEVAL_CANDIDATE_COUNT = 30;

//Number of top chunks passed to the LLM after reranking. 
export const RETRIEVAL_TOP_K = 8;

// Weight applied to Lens essay chunks in Interpreted mode retrieval. 
export const LENS_CHUNK_WEIGHT = 0.8;


// Dimensionality of gemini-embedding-001 output vectors.
export const EMBEDDING_DIMENSIONS = 3072;

// Knowledge Graph (KG-RAG)

/** Number of reserved slots in top-K for graph-retrieved chunks. */
export const GRAPH_RESERVED_SLOTS = 2;

/** Max hops for graph traversal from seed entities. */
export const GRAPH_MAX_HOPS = 2;

/** Number of candidate chunks from graph_search. */
export const GRAPH_CANDIDATE_COUNT = 30;

/** Minimum graph rank score to bypass cosine gate. Graph-retrieved chunks
 *  with rank <= this value lower the active similarity gate by GRAPH_GATE_BYPASS_OFFSET. */
export const GRAPH_GATE_BYPASS_MAX_RANK = 10;

/** Cosine discount granted when a strong graph signal is present (scope-relative:
 *  0.65 global, 0.61 topic, 0.59 document). Prevents off-topic queries with
 *  tangential entity matches from bypassing the Agoncillo fallback. */
export const GRAPH_GATE_BYPASS_OFFSET = 0.03;

/** Minimum cosine similarity for resolving query entities against kg_entities embeddings. */
export const GRAPH_ENTITY_MIN_SIMILARITY = 0.78;
// Cache (Upstash Redis)

// Default TTL for cached RAG responses, in seconds (1 hour). 
export const CACHE_TTL_SECONDS = 60 * 60;

// Skip cache for sources published more recently than this, in days.
export const CACHE_SKIP_IF_SOURCE_NEWER_THAN_DAYS = 7;

// TTL for cached embedding vectors, in seconds (7 days).
export const EMBEDDING_CACHE_TTL_SECONDS = 60 * 60 * 24 * 7;

// Validation Flow

/** Number of peer reviews required to publish a Living Essay. */
export const ESSAY_REVIEWS_REQUIRED = 1;

// Semantic chunking constants (Restored for chunker.ts)
export const SEMANTIC_BREAKPOINT_METHOD = 'percentile';
export const SEMANTIC_BREAKPOINT_THRESHOLD = 95;
export const SEMANTIC_MAX_CHUNK_TOKENS = 1200;
export const SEMANTIC_MIN_CHUNK_TOKENS = 50;
export const MAX_SENTENCES_FOR_SEMANTIC = 1000;
