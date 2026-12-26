/**
 * scripts/reindex-corpus.ts
 *
 * Non-destructive, resumable Contextual Retrieval re-indexing script for all
 * published documents in Supabase.
 *
 * Updates existing `document_chunks` rows in-place (preserving `id`, so all
 * `citations.chunk_id` and `kg_entity_mentions.chunk_id` links remain intact
 * and `content` remains verbatim):
 *   1. Builds Anthropic-style `context_header` (structured metadata + batched
 *      Gemini 2.5 Flash situating sentence)
 *   2. Re-embeds `${context_header}\n\n${content}` via `gemini-embedding-001`
 *      passing the native `title` parameter on `RETRIEVAL_DOCUMENT`
 *   3. Persists in 50-chunk checkpoints; sets `content_hash` ONLY when the
 *      embedding matches the current contextualized input so interrupted or
 *      quota-capped runs resume cleanly without repeating LLM work
 *
 * Usage:
 *   npx tsx scripts/reindex-corpus.ts --dry-run
 *   npx tsx scripts/reindex-corpus.ts --max-embeds 360
 *   npx tsx scripts/reindex-corpus.ts --fts-only
 *   npx tsx scripts/reindex-corpus.ts --metadata-only
 *   npx tsx scripts/reindex-corpus.ts --force --doc-id <uuid>
 */

import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import {
  contextualizeChunks,
  formatEmbeddingInput,
  sha256Hex,
} from '../src/lib/ingestion/contextualizer';
import { embedChunks } from '../src/lib/ingestion/embedder';

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

loadEnv();

const argv = process.argv.slice(2);
const DRY_RUN = argv.includes('--dry-run');
const METADATA_ONLY = argv.includes('--metadata-only');
const FTS_ONLY = argv.includes('--fts-only');
const FORCE = argv.includes('--force');

const docIdFlagIdx = argv.indexOf('--doc-id');
const TARGET_DOC_ID = docIdFlagIdx >= 0 ? argv[docIdFlagIdx + 1] : null;

const maxEmbedsFlagIdx = argv.indexOf('--max-embeds');
const MAX_EMBEDS =
  maxEmbedsFlagIdx >= 0 ? parseInt(argv[maxEmbedsFlagIdx + 1], 10) : Infinity;

const CHECKPOINT_SIZE = 50;

async function fetchAllPaginated<T>(
  queryBuilder: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 1000,
): Promise<T[]> {
  const all: T[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await queryBuilder(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

type DocRow = {
  id: string;
  title: string;
  author_name: string | null;
  date_of_origin: string | null;
  origin_location: string | null;
  profiles: { display_name?: string } | { display_name?: string }[] | null;
};

type ChunkRow = {
  id: string;
  chunk_index: number;
  content: string;
  page_number: number | null;
  section_title: string | null;
  context_header: string | null;
  content_hash: string | null;
};

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
    process.exit(1);
  }
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    console.error('Missing GOOGLE_GENERATIVE_AI_API_KEY in .env.local');
    process.exit(1);
  }

  const db = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log('================================================================');
  console.log('ISTIFSAR CONTEXTUAL CORPUS RE-INDEXER');
  console.log(
    `Mode: dryRun=${DRY_RUN}, ftsOnly=${FTS_ONLY}, metadataOnly=${METADATA_ONLY}, force=${FORCE}, maxEmbeds=${Number.isFinite(MAX_EMBEDS) ? MAX_EMBEDS : 'unlimited'}, targetDoc=${TARGET_DOC_ID ?? 'all'}`,
  );
  console.log('================================================================\n');

  let docQuery = db
    .from('documents')
    .select(
      'id, title, author_name, date_of_origin, origin_location, profiles!documents_submitter_id_fkey(display_name)',
    )
    .eq('status', 'published');

  if (TARGET_DOC_ID) {
    docQuery = docQuery.eq('id', TARGET_DOC_ID);
  }

  const { data: rawDocs, error: docsErr } = await docQuery;
  if (docsErr) throw new Error(`Failed to fetch documents: ${docsErr.message}`);
  if (!rawDocs || rawDocs.length === 0) {
    console.log('No matching published documents found.');
    return;
  }

  // Load chunk counts so smallest documents are indexed first (maximizing topic coverage under rate limits)
  const docsWithChunks: Array<{ doc: DocRow; chunks: ChunkRow[] }> = [];
  for (const raw of rawDocs as unknown as DocRow[]) {
    const chunks = await fetchAllPaginated<ChunkRow>((from, to) =>
      db
        .from('document_chunks')
        .select('id, chunk_index, content, page_number, section_title, context_header, content_hash')
        .eq('document_id', raw.id)
        .order('chunk_index', { ascending: true })
        .range(from, to),
    );
    docsWithChunks.push({ doc: raw, chunks });
  }
  docsWithChunks.sort((a, b) => a.chunks.length - b.chunks.length);

  let totalHeadersWritten = 0;
  let totalEmbedded = 0;
  let totalSkipped = 0;
  let stoppedForBudget = false;

  for (let dIdx = 0; dIdx < docsWithChunks.length; dIdx++) {
    const { doc, chunks } = docsWithChunks[dIdx];
    if (chunks.length === 0) continue;

    const profileRef = Array.isArray(doc.profiles) ? doc.profiles[0] : doc.profiles;
    const author =
      doc.author_name?.replace(/[\r\n\t]+/g, ' ').trim() ||
      profileRef?.display_name?.trim() ||
      null;

    // Determine which chunks need work in this run
    const pendingChunks = chunks.filter((c) => {
      if (FORCE) return true;
      if (FTS_ONLY) return !c.context_header;
      return !c.context_header || !c.content_hash;
    });

    if (pendingChunks.length === 0) {
      totalSkipped += chunks.length;
      console.log(
        `[${dIdx + 1}/${docsWithChunks.length}] "${doc.title}" — ${chunks.length} chunks already up to date (skipping).`,
      );
      continue;
    }

    if (!FTS_ONLY && totalEmbedded >= MAX_EMBEDS) {
      stoppedForBudget = true;
      break;
    }

    const { data: tagRows } = await db
      .from('document_tags')
      .select('tags(name)')
      .eq('document_id', doc.id);

    const topics = (
      (tagRows ?? []) as Array<{ tags: { name: string } | { name: string }[] | null }>
    )
      .flatMap((r) => (Array.isArray(r.tags) ? r.tags : r.tags ? [r.tags] : []))
      .map((t) => t.name)
      .filter(Boolean);

    console.log(
      `[${dIdx + 1}/${docsWithChunks.length}] "${doc.title}" | pending=${pendingChunks.length}/${chunks.length} | author="${author ?? 'n/a'}" | topics=[${topics.slice(0, 5).join(', ')}]`,
    );

    const fullText = chunks.map((c) => c.content).join('\n\n');
    const docHash = sha256Hex(fullText.replace(/\s+/g, ' ').trim());

    // Process in 50-chunk checkpoints so progress is always persisted safely
    for (let start = 0; start < pendingChunks.length; start += CHECKPOINT_SIZE) {
      const remainingBudget = MAX_EMBEDS - totalEmbedded;
      if (!FTS_ONLY && remainingBudget <= 0) {
        stoppedForBudget = true;
        break;
      }

      const sliceLimit = FTS_ONLY
        ? CHECKPOINT_SIZE
        : Math.min(CHECKPOINT_SIZE, remainingBudget);
      const batch = pendingChunks.slice(start, start + sliceLimit);

      // Reuse existing LLM-enriched context_header when not forcing (upgrades metadata-only headers automatically)
      const needsHeader = batch.filter(
        (c) =>
          FORCE ||
          !c.context_header ||
          (!METADATA_ONLY && !c.context_header.includes('\nContext:')),
      );
      const headerById = new Map<string, string>();
      for (const c of batch) {
        if (
          !FORCE &&
          c.context_header &&
          (METADATA_ONLY || c.context_header.includes('\nContext:'))
        ) {
          headerById.set(c.id, c.context_header);
        }
      }

      if (needsHeader.length > 0) {
        const generated = await contextualizeChunks(
          needsHeader.map((c) => ({
            content: c.content,
            sectionTitle: c.section_title,
            pageNumber: c.page_number,
          })),
          {
            title: doc.title,
            author,
            dateOfOrigin: doc.date_of_origin,
            originLocation: doc.origin_location,
            topics,
          },
          fullText,
          {
            enableLlmContext: !METADATA_ONLY,
            batchSize: 10,
            concurrency: 5,
          },
        );

        for (let k = 0; k < needsHeader.length; k++) {
          headerById.set(needsHeader[k].id, generated[k]);
        }
      }

      const embeddingInputs = batch.map((c) =>
        formatEmbeddingInput(headerById.get(c.id) ?? '', c.content),
      );
      const chunkHashes = embeddingInputs.map((input) => sha256Hex(input));

      if (DRY_RUN) {
        console.log(
          `    [DRY-RUN] checkpoint ${start + 1}-${start + batch.length}/${pendingChunks.length} | sample: ${headerById.get(batch[0].id)}`,
        );
        totalHeadersWritten += batch.length;
        if (!FTS_ONLY) totalEmbedded += batch.length;
        continue;
      }

      if (FTS_ONLY) {
        // Persist context_header only; leave content_hash untouched until embedding is updated
        for (let i = 0; i < batch.length; i += 25) {
          const sub = batch.slice(i, i + 25);
          const results = await Promise.all(
            sub.map((chunk) =>
              db
                .from('document_chunks')
                .update({ context_header: headerById.get(chunk.id) ?? null })
                .eq('id', chunk.id),
            ),
          );
          for (const r of results) {
            if (r.error) throw new Error(`Header update failed: ${r.error.message}`);
          }
        }
        totalHeadersWritten += batch.length;
        console.log(
          `    [FTS] checkpoint ${start + batch.length}/${pendingChunks.length} headers written`,
        );
        continue;
      }

      // Embed batch (with native Gemini title + 429 RetryInfo pacing)
      const embeddings = await embedChunks(
        embeddingInputs.map((text, idx) => ({
          chunkIndex: batch[idx].chunk_index,
          content: text,
          title: doc.title,
        })),
        'RETRIEVAL_DOCUMENT',
        { defaultTitle: doc.title, maxRetries: 6 },
      );

      for (let i = 0; i < batch.length; i += 25) {
        const sub = batch.slice(i, i + 25);
        const results = await Promise.all(
          sub.map((chunk, j) => {
            const offset = i + j;
            return db
              .from('document_chunks')
              .update({
                context_header: headerById.get(chunk.id) ?? null,
                content_hash: chunkHashes[offset],
                embedding: embeddings[offset].vector,
              })
              .eq('id', chunk.id);
          }),
        );
        for (const r of results) {
          if (r.error) throw new Error(`Chunk update failed: ${r.error.message}`);
        }
      }

      totalHeadersWritten += batch.length;
      totalEmbedded += batch.length;
      console.log(
        `    checkpoint ${start + batch.length}/${pendingChunks.length} contextualized + embedded (session embeds=${totalEmbedded})`,
      );
    }

    if (!DRY_RUN) {
      await db
        .from('documents')
        .update({ content_hash: docHash, ingestion_stage: 'done' })
        .eq('id', doc.id);
    }

    if (stoppedForBudget) break;
  }

  console.log('\n================================================================');
  console.log(
    `RE-INDEX SUMMARY: headersWritten=${totalHeadersWritten}, embedded=${totalEmbedded}, skipped=${totalSkipped}${stoppedForBudget ? ' (stopped at --max-embeds budget; re-run to resume)' : ''}`,
  );
  if (!DRY_RUN && totalEmbedded >= 200) {
    console.log(
      'NOTE: After bulk in-place vector updates, run `REINDEX INDEX public.document_chunks_embedding_hnsw_idx; ANALYZE public.document_chunks;` in SQL Editor to prevent HNSW MVCC graph degradation.',
    );
  }
  console.log('================================================================');
}

main().catch((err) => {
  console.error('Fatal re-index error:', err);
  process.exit(1);
});
