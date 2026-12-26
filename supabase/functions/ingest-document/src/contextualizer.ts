/**
 * Anthropic-style Contextual Retrieval enrichment for scholarly document chunks.
 *
 * Builds:
 *   1. Deterministic structured metadata header (Document | Author | Date | Location | Section | Page | Topics)
 *   2. Optional LLM-generated 1-sentence situating summary (batched 10 chunks/call via Gemini 2.5 Flash)
 *
 * Stored in `document_chunks.context_header` so `document_chunks.content` stays 100% verbatim
 * for citations and the Split-Pane Viewer, while both embeddings and FTS receive rich context.
 */

import type { StructuredChunk } from './chunking.ts';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')!;
const GEMINI_FLASH_MODEL = 'gemini-2.5-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const BATCH_SIZE = 10;
const CONCURRENCY = 3;
const MAX_CHUNKS_FOR_LLM_CONTEXT = 400; // Guard Edge Function wall clock on giant books

export type DocumentContextMeta = {
  title: string;
  author: string | null;
  dateOfOrigin: string | null;
  originLocation: string | null;
  topics: string[];
};

function cleanMeta(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function buildMetadataHeader(
  meta: DocumentContextMeta,
  chunk: Pick<StructuredChunk, 'sectionTitle' | 'pageNumber'>,
): string {
  const parts: string[] = [];
  const title = cleanMeta(meta.title);
  const author = cleanMeta(meta.author);
  const date = cleanMeta(meta.dateOfOrigin);
  const location = cleanMeta(meta.originLocation);
  const section = cleanMeta(chunk.sectionTitle);
  const topics = meta.topics
    .map((t) => cleanMeta(t))
    .filter((t): t is string => Boolean(t))
    .slice(0, 8);

  if (title) parts.push(`Document: ${title}`);
  if (author) parts.push(`Author: ${author}`);
  if (date) parts.push(`Date: ${date}`);
  if (location) parts.push(`Location: ${location}`);
  if (section) parts.push(`Section: ${section}`);
  if (chunk.pageNumber !== null && chunk.pageNumber > 0) {
    parts.push(`Page: ${chunk.pageNumber}`);
  }
  if (topics.length > 0) parts.push(`Topics: ${topics.join(', ')}`);

  return parts.join(' | ');
}

export function formatEmbeddingInput(contextHeader: string, content: string): string {
  return contextHeader ? `${contextHeader}\n\n${content}` : content;
}

function buildDocumentPreamble(
  meta: DocumentContextMeta,
  chunks: StructuredChunk[],
  fullText: string,
): string {
  const headings = [...new Set(
    chunks
      .map((c) => cleanMeta(c.sectionTitle))
      .filter((s): s is string => Boolean(s)),
  )].slice(0, 25);

  const lines = [
    `Title: ${cleanMeta(meta.title) ?? 'Unknown'}`,
    meta.author ? `Author/Historian: ${cleanMeta(meta.author)}` : null,
    meta.dateOfOrigin ? `Date: ${cleanMeta(meta.dateOfOrigin)}` : null,
    meta.originLocation ? `Location: ${cleanMeta(meta.originLocation)}` : null,
    meta.topics.length > 0 ? `Topics: ${meta.topics.slice(0, 10).join(', ')}` : null,
    headings.length > 0 ? `Outline Headings: ${headings.join(' ; ')}` : null,
    `Opening Excerpt:\n${fullText.replace(/<!--\s*page:\d+\s*-->/gi, '').trim().slice(0, 2200)}`,
  ].filter(Boolean);

  return lines.join('\n');
}

async function generateBatchContextSummaries(
  preamble: string,
  batch: Array<{ index: number; sectionTitle: string | null; content: string }>,
): Promise<Map<number, string>> {
  const result = new Map<number, string>();

  const chunksBlock = batch
    .map((item) => {
      const sec = item.sectionTitle ? ` [Section: ${item.sectionTitle}]` : '';
      return `--- CHUNK ${item.index}${sec} ---\n${item.content.slice(0, 1800)}`;
    })
    .join('\n\n');

  const prompt = [
    'You are an archival librarian indexing historical primary and secondary sources for retrieval.',
    'Given the document overview and a batch of text chunks, write ONE concise situating sentence (max 30 words) for each chunk.',
    'Each sentence must situate the chunk within the broader work by naming the relevant historical subject, people, era, region, or scholarly argument so pronouns and implicit references become self-contained for search.',
    'Do NOT invent facts outside the document overview or chunk text.',
    '',
    '=== DOCUMENT OVERVIEW ===',
    preamble,
    '',
    '=== CHUNKS ===',
    chunksBlock,
  ].join('\n');

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 1200 * Math.pow(2, attempt - 1)));
    }

    try {
      const res = await fetch(
        `${GEMINI_API_BASE}/models/${GEMINI_FLASH_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            safetySettings: [
              { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              maxOutputTokens: 2048,
              responseSchema: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    index: { type: 'INTEGER' },
                    context: { type: 'STRING' },
                  },
                  required: ['index', 'context'],
                },
              },
            },
          }),
          signal: AbortSignal.timeout(30_000),
        },
      );

      if (!res.ok) {
        if (res.status !== 429 && res.status < 500) break;
        continue;
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content: { parts: Array<{ text: string }> } }>;
      };
      const raw = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text).join('').trim();
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
      const parsed = JSON.parse(cleaned) as Array<{ index?: number; context?: string }>;

      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item.index === 'number' && typeof item.context === 'string') {
            const ctx = item.context.replace(/\s+/g, ' ').trim();
            if (ctx.length > 0) result.set(item.index, ctx.slice(0, 260));
          }
        }
      }
      return result;
    } catch {
      // Retry transient network / parse errors
    }
  }

  return result;
}

/**
 * Produce a `contextHeader` for every chunk. Always guarantees at least the
 * deterministic metadata header even when LLM enrichment is skipped or fails.
 */
export async function contextualizeChunks(
  chunks: StructuredChunk[],
  meta: DocumentContextMeta,
  fullText: string,
  options: { enableLlmContext?: boolean } = {},
): Promise<string[]> {
  const metadataHeaders = chunks.map((c) => buildMetadataHeader(meta, c));
  const useLlm =
    options.enableLlmContext !== false &&
    Boolean(GEMINI_API_KEY) &&
    chunks.length > 0 &&
    chunks.length <= MAX_CHUNKS_FOR_LLM_CONTEXT;

  if (!useLlm) {
    if (chunks.length > MAX_CHUNKS_FOR_LLM_CONTEXT) {
      console.log(
        `[ingest-document] Chunk count (${chunks.length}) exceeds Edge LLM context cap (${MAX_CHUNKS_FOR_LLM_CONTEXT}); using deterministic metadata headers.`,
      );
    }
    return metadataHeaders;
  }

  const preamble = buildDocumentPreamble(meta, chunks, fullText);
  const batches: Array<Array<{ index: number; sectionTitle: string | null; content: string }>> = [];
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    batches.push(
      chunks.slice(i, i + BATCH_SIZE).map((c, j) => ({
        index: i + j,
        sectionTitle: c.sectionTitle,
        content: c.content,
      })),
    );
  }

  const summaryByIndex = new Map<number, string>();
  let nextBatch = 0;

  async function worker() {
    while (nextBatch < batches.length) {
      const batchIdx = nextBatch++;
      const batchMap = await generateBatchContextSummaries(preamble, batches[batchIdx]);
      for (const [k, v] of batchMap.entries()) {
        summaryByIndex.set(k, v);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, batches.length) }, () => worker()),
  );

  return metadataHeaders.map((metaHeader, idx) => {
    const summary = summaryByIndex.get(idx);
    if (!summary) return metaHeader;
    return metaHeader ? `${metaHeader}\nContext: ${summary}` : `Context: ${summary}`;
  });
}
