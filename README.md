# 📜 Istifsar AI

Istifsar comes from the Arabic root word (f-s-r) which relates to interpreting, explaining, and uncovering. A history exploration platform powered by Hybrid RAG and Knowledge Graph RAG where every AI answer is grounded in verified scholarly sources. This idea stems from the profound statement and principle penned by the late historian Teodoro Agoncillo, _"No Document, No History."_

> **Istifsar** (Arabic: استفسار) — "inquiry."

## 📦 Technologies

- `Next.js 16` (App Router)
- `TypeScript`
- `Tailwind CSS` + `shadcn/ui`
- `Vercel AI SDK` (v6 UI Message Stream)
- `Google Gemini` (`gemini-2.5-flash`, `gemini-embedding-001` 3072-dim)
- `GraphRAG` (custom-built hybrid vector + FTS + Knowledge Graph pipeline)
- `Supabase` (PostgreSQL, `pgvector` `halfvec`, Recursive CTEs for graph traversal, Auth, Storage, Edge Functions)
- `Unstructured.io`
- `Upstash Redis` & `@upstash/ratelimit` (response/embedding caching and per-user rate limiting)
- `React Flow`
- `Recharts`
- `TipTap`
- `Resend`

## 🦄 Features

- **Ask History, Get Sources**: Query a vault of validated scholarly sources through a streaming AI chat. Every claim in the response maps to a cited, validated document—not the LLM's training data.
- **Scoped Exploration & Dive Deeper**: Query across the full archive, scope to a specific topic tag or single document, or dive deeper into a single scholar's perspective.
- **Split-Pane Viewer**: Click any inline citation chip and the original document scan opens side-by-side with its transcription (chunked text), scrolled to the exact passage. The signature interaction of the platform.
- **Contention System**: When scholarly sources contradict each other, the AI doesn't pick a side. It surfaces a Contention Card showing both scholarly sources, their claims, and community signal votes—then stops.
- **Knowledge Graph Exploration**: Visualizes extracted historians, events, dates, locations, claims, and contradictions across published works, and enriches retrieval with graph-connected passages.
- **Archive Gaps**: When the AI can't answer a query, it classifies relevance and logs unanswered historical questions to a public board ranked by demand. This doubles as a mystery board for hobbyists and a research agenda for historians.

### 🎯 The Agoncillo Constraint

The AI is strictly forbidden from answering based on its general training data. It acts as a **Librarian, not an Author**:

- **No Wikipedia, no open web, no parametric LLM knowledge** in answers.
- **Every claim** maps to a cited, validated document.
- **Empirically calibrated similarity gate** (`src/lib/config/constants.ts`): `0.68` global, `0.64` topic-scoped, and `0.62` document-scoped (with a `-0.05` offset for scholar Dive Deeper mode and a bounded `-0.03` discount when backed by a strong Knowledge Graph match). If retrieval falls below the gate, the server short-circuits deterministically with _"No document, no history"_ and logs valid historical queries to Archive Gaps.
- **The platform owns its limitations**: it tells you what it doesn't know.

## 👩🏽‍🍳 The Process

Istifsar was built to solve a specific problem: LLMs answer historical questions confidently without sources, while the scholarly record sits locked in PDFs and archives. Agoncillo's dictum—"No Document, No History"—became the design constraint: every answer must trace back to a verified historian publication, or the system refuses to answer.

**Stack choice.** Google Gemini for LLM and embedding operations (`gemini-2.5-flash` and `gemini-embedding-001`), Supabase as the unified data layer (PostgreSQL + `pgvector` + Recursive CTEs + Auth + Storage + Edge Functions), and Upstash Redis for rate limiting plus embedding/response caching.

**Ingestion (Index) pipeline.** A database webhook triggers a Supabase Edge Function (`supabase/functions/ingest-document`): structure- and page-preserving text extraction (historian transcription preferred, Gemini 2.5 Flash Markdown with `<!-- page:N -->` markers for scans ≤18 MB, Unstructured.io element-preserving JSON fallback) → structure-aware recursive splitting (`550`-token chunks, `100`-token overlap, preserving `page_number` and `section_title`) → Anthropic-style Contextual Retrieval enrichment (structured metadata header plus batched Gemini 2.5 Flash situating summary stored in `document_chunks.context_header`, keeping `content` verbatim) → idempotent SHA-256 content-hash diffing and non-destructive upsert (`onConflict: document_id,chunk_index`) → 3072-dim `halfvec` embedding via `gemini-embedding-001` (`RETRIEVAL_DOCUMENT` with native `title` field and `RetryInfo`-aware backoff) → weighted bilingual unaccented PostgreSQL FTS (`english` + `simple`, weight A on `context_header`/`section_title`, weight B on `content`) → windowed parallel Knowledge Graph extraction (4-chunk overlapping windows, in-document deduplication, HNSW + GIN-indexed entity resolution, chunk-linked mentions) → pairwise contention detection against existing publications.

**RAG (Query) pipeline.** Deterministic, server-orchestrated retrieval (the LLM has zero direct database access): local spam/greeting pre-filter → query embedding (`RETRIEVAL_QUERY`, Redis-cached) → parallel retrieval via `hybrid_search` (`pgvector` cosine + FTS merged with Reciprocal Rank Fusion) and topic-scoped `graph_search` (2-hop recursive CTE traversal over `kg_entities` and `kg_relationships`) → RRF merge with graph-proximity boost → noise-filtered reranking (`RERANK_MIN_COSINE_SCORE = 0.60` or dual-signal `RERANK_MIN_RRF_SCORE = 0.0165`, reserving 2 of top-8 slots for graph-connected chunks) → signal-aware Agoncillo similarity gate → context construction (Agoncillo system prompt, numbered source passages, KG entity connections, and detected contentions) → streamed response via Vercel AI SDK with citation persistence.

**Role-based access.** Three roles (Reader, Verified Historian, Admin) enforced at the database layer—JWT custom claims carry the user's role, and PostgreSQL RLS policies read the claim directly. Validators cannot approve their own submissions.

## 📚 What I Learned

- **Architecture-first development** caught design conflicts on paper—e.g., realizing contention detection needed chunk-level granularity, not document-level—before they became expensive to fix in code.
- **Hybrid retrieval + RRF** outperforms either search alone for historical text. Semantic search misses exact names and dates; keyword search misses paraphrased concepts. RRF merges both ranking signals without a trained model.
- **Empirical threshold calibration > magic numbers.** `gemini-embedding-001` cosine vectors are anisotropic: unrelated queries still score `~0.56–0.63`, while valid archive matches cluster in `~0.67–0.79`. Hardcoding `0.80` silently broke retrieval; calibrating against a live golden query set (positive + off-topic) produced clean, verifiable separation windows.
- **Evaluation-driven RAG catches silent failures.** An automated eval harness (`eval-rag.mjs`) immediately surfaced two invisible regressions—uncalibrated thresholds and `kg_entity_mentions.chunk_id = null` from backfill causing `graph_search` to return `0` rows.
- **Defense-in-depth constraining.** The Agoncillo Constraint works because it's enforced at every layer—server-side similarity gate, retrieval scope, system prompt, and UI citation chips. A single-layer prompt rule is easily bypassed by hallucination.
- **Deterministic pipelines as a security boundary.** Keeping database RPCs strictly in server code rather than exposing raw DB tools to the LLM eliminates Excessive Agency risks while keeping latency and debugging predictable.
- **RLS as authorization.** Encoding the role-based permission system into PostgreSQL RLS policies (reading JWT claims directly) means access control holds even if the application layer has a bug.
- **pgvector inside Supabase** eliminated a separate vector DB from the architecture. The same PostgreSQL instance handles relational data, auth, embeddings, full-text search, and Knowledge Graph traversal.
- **LLM-as-judge for contradictions.** Using Gemini as a pairwise classifier during ingestion surfaces potential conflicts between historian writings for human review—imperfect, but safer than silently presenting contradictory sources as equivalent.

## 💭 How can it be improved?

### RAG & Indexing Roadmap (Phase 3)

- **Add cross-encoder reranker**: Replace cosine-only re-sorting in `src/lib/ai/reranker.ts` with a dedicated cross-encoder (e.g., Cohere Rerank, Jina Reranker v2, or a Gemini Flash scoring pass with cosine fallback) so the Agoncillo gate operates on joint query-passage relevance rather than bi-encoder cosine alone.
- **Finish contextual re-embedding across remaining large books & add document/topic summary indexing**: Complete remaining `content_hash IS NULL` chunks via `npm run index:reindex` and index document/topic summaries (borrowing Microsoft GraphRAG's Global Search concept inside Postgres) to boost macro queries.
- **Add conversation-aware query rewriting**: Contextualize short or referential follow-ups (e.g., *"again, tell me"*, *"what did he argue?"*) using conversation `history` in `src/app/api/chat/route.ts` before embedding.
- **Deduplicate archive documents**: Remove duplicate published copies (e.g., `"When China Rules the World"` currently appears 3x) and enforce title/content deduplication at submission so duplicate chunks do not crowd out other scholars in top-K retrieval.

### Future Scale, Security & Product Enhancements

- **Evaluate Neo4j / Microsoft GraphRAG only when scale demands it**: At current scale, PostgreSQL + `pgvector` + recursive CTEs avoid dual-DB sync drift and Python microservice overhead. If graph scale grows significantly later, prefer Neo4j (with a Python worker) for live incremental uploads, or Microsoft GraphRAG only for batch/static corpora. *(See the [Neo4j Trade-offs Assessment](./ai_istifsar_neo4j_tradeoffs.md) for a detailed analysis of traversal performance versus architectural complexity.)*
- **Harden RPC RLS for private documents**: `hybrid_search` and `graph_search` currently use `security definer` with `where d.status = 'published'`. If private or tenant-scoped documents are ever introduced, add explicit `auth.uid()` / role checks inside both SQL functions.
- **Citation chain export**: Add export functionality for citation chains (BibTeX, Chicago, Turabian formats).
- **Accessibility audit**: Add screen reader support for the Citation Graph and full keyboard navigation for the Split-Pane Viewer.
- **Abuse detection**: Extend existing Upstash rate limiting with automated abuse detection on the query endpoint.

### ⚖️ Why We Chose Recursive Splitting Over Semantic Chunking

While percentile-based Semantic Chunking is a popular academic concept, we opted for an optimized Recursive Character Splitter in production for several critical reasons:

**1. API Latency & Edge Function Timeouts (The Biggest Issue)**
Supabase Edge Functions typically have strict timeout limits (e.g., 60 seconds). If a historian uploads a 30-page PDF, that document might contain 1,500 sentences. Semantic chunking sends all 1,500 sentences to the Gemini API *just to figure out where to cut the text*. After assembling the chunks, it sends them to Gemini again to get the final storage embeddings.
> **Trade-off:** This is exponentially slower and drastically increases the risk of the Edge Function timing out and failing the ingestion entirely.
> **Recursive Advantage:** It runs locally in milliseconds using regex. Zero API calls are needed for the chunking phase.

**2. The Dimensionality Problem (Noisy Sentences)**
`gemini-embedding-001` creates massive, 3072-dimensional vectors designed to capture deep concepts. Single sentences (e.g., *"He disagreed."* or *"However, the timeline shifted."*) often do not contain enough context to form a stable 3072-dimensional vector.
> **Trade-off:** When calculating the cosine similarity between two adjacent short sentences, the math gets very noisy. The semantic chunker will frequently create violent, unnatural splits right in the middle of a cohesive paragraph.

**3. The Lack of Context Overlap**
Percentile-based Semantic Chunking creates "hard borders." If a chunk ends, the next chunk begins, with zero overlap.
> **Trade-off:** If the answer to a user's question requires the last sentence of Chunk A and the first sentence of Chunk B, the LLM receives an incomplete thought.
> **Recursive Advantage:** Recursive splitting strictly enforces a `CHUNK_OVERLAP` (e.g., 150 tokens). This guarantees that the end of one chunk "bleeds" into the beginning of the next, ensuring the LLM never misses the connective context.

**4. Human Language is Already "Semantically Chunked"**
We don't actually need an AI model to tell us where one thought ends and another begins. Human authors already do this for us using paragraphs (`\n\n`) and sections.
> **Recursive Advantage:** A Recursive Character Splitter respects this natural hierarchy. It tries to split at `\n\n` (paragraphs) first, naturally preserving the author's intended structural grouping of concepts far better than a mathematical vector drop does.

## 🚦 Running the Project

To run the project in your local environment, follow these steps:

1. Clone the repository to your local machine.
2. Run `npm install` in the project directory to install the required dependencies.
3. Copy `.env.example` to `.env.local` and add your credentials:
   ```
   # Supabase
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

   # Google Gemini
   GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key

   # Unstructured.io
   UNSTRUCTURED_API_KEY=your_unstructured_api_key

   # Upstash Redis
   UPSTASH_REDIS_REST_URL=your_upstash_url
   UPSTASH_REDIS_REST_TOKEN=your_upstash_token

   # Resend
   RESEND_API_KEY=your_resend_api_key
   ```
4. Set up the Supabase database:
   ```bash
   npx supabase db push         # Apply migrations (schema, RLS, indexes)
   npx supabase db seed         # Seed approved institutions
   ```
5. Generate TypeScript types from the database schema:
   ```bash
   npx supabase gen types typescript --local > src/types/database.ts
   ```
6. Run `npm run dev` to start the development server.
7. Open [http://localhost:3000](http://localhost:3000) in your web browser to view the app.

---

### 🛠️ Maintenance, Repair & Evaluation Scripts

The project includes standalone scripts in `scripts/` and `.agents/skills/istifsar-rag-eval/scripts/` for Knowledge Graph backfilling, data repair, and retrieval verification.

> **Note:** Ensure `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `GOOGLE_GENERATIVE_AI_API_KEY` are present in `.env.local` before running any script below.

#### 1. Knowledge Graph Backfill
Extract entities, relationships, and chunk-linked mentions (`src/lib/ai/kg/chunkMatcher.ts`) for published documents that lack Knowledge Graph data:

```bash
npm run kg:backfill
# or directly:
npx tsx scripts/backfill-kg.ts
```

#### 2. Repair Legacy KG Mention Chunk Links
If any `kg_entity_mentions` rows have `chunk_id IS NULL`, run the deterministic 5-pass matcher to link excerpts back to `document_chunks` without re-running LLM extraction:

```bash
npx tsx scripts/repair-kg-chunk-links.ts --dry-run
npx tsx scripts/repair-kg-chunk-links.ts
```

#### 3. Contextual Corpus Re-Indexing
Enrich existing `document_chunks` in-place (preserving chunk UUIDs, citations, and KG chunk links) with contextual headers, `content_hash`, weighted FTS, and `title`-aware `gemini-embedding-001` vectors:

```bash
npm run index:reindex -- --dry-run
# Quota-bounded resumable run (safe for Gemini Free Tier 1,000 RPD):
npm run index:reindex -- --max-embeds 400
# Metadata-only FTS enrichment (zero Gemini API calls):
npm run index:reindex -- --fts-only --metadata-only
```

#### 4. RAG & KG Evaluation Harness
Run before and after editing `src/lib/ai/*`, `src/lib/config/constants.ts`, ingestion code, or SQL search RPCs to verify DB/KG integrity, golden query pass/block accuracy, and `gemini-embedding-001` score calibration:

```bash
node .agents/skills/istifsar-rag-eval/scripts/eval-rag.mjs --strict
# Fast vector/FTS-only calibration (skips Gemini Flash entity extraction):
node .agents/skills/istifsar-rag-eval/scripts/eval-rag.mjs --skip-kg
```

#### 5. Guide for Contributors (Adding New Scripts)
1. **Script Location:** Place standalone TypeScript maintenance scripts in `scripts/` (e.g., `scripts/my-custom-script.ts`).
2. **Environment Variable Loading:** Standalone scripts run outside the Next.js runtime—load `.env.local` explicitly or read from `process.env`.
3. **Register in `package.json`:** Add an npm shortcut under `"scripts"` using `npx tsx`:
   ```json
   "scripts": {
     "my-script": "npx tsx scripts/my-custom-script.ts"
   }
   ```
4. **Execution:** Run via `npm run <script-name>` or `npx tsx scripts/<filename>.ts`.
