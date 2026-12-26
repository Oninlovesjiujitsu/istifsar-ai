import { createDbClient, setStage, setStatus } from './src/db.ts';
import { extractText, sha256Hex } from './src/extractors.ts';
import {
  chunkDocumentStructured,
  DEFAULT_CHUNK_SIZE_TOKENS,
  DEFAULT_CHUNK_OVERLAP_TOKENS,
} from './src/chunking.ts';
import { contextualizeChunks, formatEmbeddingInput } from './src/contextualizer.ts';
import { embedBatch } from './src/embeddings.ts';
import { autoTag, extractAndLinkKG } from './src/knowledge_graph.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

type WebhookPayload = {
  type: 'INSERT' | 'REINDEX';
  table?: string;
  record: { id: string };
};

function ok(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  try {
    const payload: WebhookPayload = await req.json();
    const docId = payload.record?.id;

    if (!docId) {
      console.error('[ingest-document] Missing document id in payload');
      return ok({ error: 'Missing document id' });
    }

    const db = createDbClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: doc, error: fetchErr } = await db
      .from('documents')
      .select(
        'id, title, author_name, date_of_origin, origin_location, language, storage_path, transcription_path, original_filename, mime_type, submitter_id, status, profiles!documents_submitter_id_fkey(display_name)',
      )
      .eq('id', docId)
      .single();

    if (fetchErr || !doc) {
      console.error('[ingest-document] Failed to fetch document:', fetchErr?.message);
      return ok({ error: `Document not found: ${docId}` });
    }

    const submitterDisplayName =
      (doc.profiles as { display_name?: string } | null)?.display_name ?? null;
    const historicalAuthor =
      (doc.author_name as string | null)?.replace(/[\r\n\t]+/g, ' ').trim() ||
      submitterDisplayName;

    await setStatus(db, doc.id, 'processing', undefined, undefined, undefined, 'extracting');

    try {
      // 1. Structure- and page-preserving text extraction
      const text = await extractText(db, doc);
      if (!text.trim()) {
        throw new Error('Extracted text is empty');
      }

      const normalizedForHash = text.replace(/\s+/g, ' ').trim();
      const docContentHash = await sha256Hex(normalizedForHash);
      await db.from('documents').update({ content_hash: docContentHash }).eq('id', doc.id);

      // 2. Collect existing tags + run autoTag (best-effort) so topics enrich context headers
      const { data: existingTagRows } = await db
        .from('document_tags')
        .select('tags(name)')
        .eq('document_id', doc.id);

      const topicSet = new Set<string>(
        ((existingTagRows ?? []) as Array<{ tags: { name: string } | null }>)
          .map((r) => r.tags?.name)
          .filter((n): n is string => Boolean(n)),
      );

      try {
        const generatedTags = await autoTag(db, doc.id, text);
        for (const t of generatedTags) topicSet.add(t);
      } catch (err) {
        console.warn('[ingest-document] Auto-tagging failed (non-fatal):', err);
      }

      // 3. Structure-aware, page-preserving chunking (550 tok, 100 overlap)
      await setStage(db, doc.id, 'chunking');
      const chunks = chunkDocumentStructured(
        text,
        DEFAULT_CHUNK_SIZE_TOKENS,
        DEFAULT_CHUNK_OVERLAP_TOKENS,
      );

      if (chunks.length === 0) {
        throw new Error('Chunking produced 0 chunks');
      }

      // 4. Contextual Retrieval headers (metadata + batched LLM situating summary)
      await setStage(db, doc.id, 'contextualizing');
      const contextHeaders = await contextualizeChunks(
        chunks,
        {
          title: doc.title,
          author: historicalAuthor,
          dateOfOrigin: doc.date_of_origin,
          originLocation: doc.origin_location,
          topics: [...topicSet],
        },
        text,
      );

      const embeddingInputs = chunks.map((c, idx) =>
        formatEmbeddingInput(contextHeaders[idx], c.content),
      );
      const chunkHashes = await Promise.all(
        embeddingInputs.map((input) => sha256Hex(input)),
      );

      // 5. Idempotent non-destructive embedding & upsert (preserves citations.chunk_id)
      await setStage(db, doc.id, 'embedding');

      const { data: existingChunks } = await db
        .from('document_chunks')
        .select('id, chunk_index, content_hash, content')
        .eq('document_id', doc.id);

      const existingByIndex = new Map<
        number,
        { id: string; content_hash: string | null; content: string }
      >(
        ((existingChunks ?? []) as Array<{
          id: string;
          chunk_index: number;
          content_hash: string | null;
          content: string;
        }>).map((r) => [r.chunk_index, { id: r.id, content_hash: r.content_hash, content: r.content }]),
      );

      const toEmbedIndices: number[] = [];
      for (let i = 0; i < chunks.length; i++) {
        const existing = existingByIndex.get(i);
        if (!existing || existing.content_hash !== chunkHashes[i]) {
          toEmbedIndices.push(i);
        }
      }

      const newVectorsByIndex = new Map<number, number[]>();
      if (toEmbedIndices.length > 0) {
        const vectors = await embedBatch(
          toEmbedIndices.map((idx) => ({
            text: embeddingInputs[idx],
            title: doc.title,
          })),
          { taskType: 'RETRIEVAL_DOCUMENT' },
        );

        for (let k = 0; k < toEmbedIndices.length; k++) {
          newVectorsByIndex.set(toEmbedIndices[k], vectors[k]);
        }
      }

      const persistedChunks: Array<{ id: string; content: string }> = [];

      // Upsert only changed/new chunks by (document_id, chunk_index) so existing UUIDs survive
      const changedIndices = toEmbedIndices;
      for (let i = 0; i < changedIndices.length; i += 100) {
        const batch = changedIndices.slice(i, i + 100).map((idx) => ({
          document_id: doc.id,
          chunk_index: idx,
          content: chunks[idx].content,
          context_header: contextHeaders[idx] || null,
          section_title: chunks[idx].sectionTitle,
          content_hash: chunkHashes[idx],
          token_count: chunks[idx].tokenCount,
          page_number: chunks[idx].pageNumber,
          embedding: `[${newVectorsByIndex.get(idx)!.join(',')}]`,
        }));

        const { error } = await db
          .from('document_chunks')
          .upsert(batch, { onConflict: 'document_id,chunk_index' });
        if (error) throw new Error(`Chunk upsert failed: ${error.message}`);
      }

      // Remove only trailing stale chunks if re-ingested document now has fewer chunks
      if (existingByIndex.size > chunks.length) {
        await db
          .from('document_chunks')
          .delete()
          .eq('document_id', doc.id)
          .gte('chunk_index', chunks.length);
      }

      // Fetch final chunk IDs in order for KG linking
      const { data: finalChunks, error: finalErr } = await db
        .from('document_chunks')
        .select('id, content')
        .eq('document_id', doc.id)
        .order('chunk_index');

      if (finalErr) throw new Error(`Failed to read persisted chunks: ${finalErr.message}`);
      if (finalChunks) persistedChunks.push(...finalChunks);

      // Mark document ready/published before KG so search works immediately
      await setStatus(db, doc.id, 'done', undefined, doc.submitter_id, doc.status, 'indexing_kg');

      // 6. Windowed parallel Knowledge Graph extraction (non-fatal)
      try {
        await extractAndLinkKG(
          db,
          doc.id,
          persistedChunks,
          doc.title ?? 'Unknown',
          historicalAuthor,
        );
        await setStage(db, doc.id, 'done');
      } catch (kgErr) {
        console.warn('[ingest-document] KG extraction failed (non-fatal):', kgErr);
      }

      return ok({
        chunks: chunks.length,
        reEmbedded: toEmbedIndices.length,
        skippedUnchanged: chunks.length - toEmbedIndices.length,
        method: 'structured_contextual',
      });
    } catch (inner) {
      const msg = inner instanceof Error ? inner.message : String(inner);
      console.error('[ingest-document] Pipeline error:', msg);
      await setStatus(db, doc.id, 'failed', msg, doc.submitter_id, doc.status, 'failed');
      return ok({ error: msg });
    }
  } catch (outer) {
    console.error('[ingest-document] Handler error:', outer);
    return ok({ error: String(outer) });
  }
});
