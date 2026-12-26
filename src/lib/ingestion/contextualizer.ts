/**
 * Contextual Retrieval enrichment for scholarly document chunks (Node / Next.js runtime).
 *
 * Mirrors supabase/functions/ingest-document/src/contextualizer.ts so both live
 * Edge Function ingestion and CLI re-indexing produce identical context headers
 * and content hashes.
 */

import crypto from 'crypto';
import {
  CONTEXT_ENRICH_BATCH_SIZE,
  CONTEXT_ENRICH_CONCURRENCY,
} from '@/src/lib/config/constants';
import { MODELS } from '@/src/lib/config/models';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export type DocumentContextMeta = {
  title: string;
  author: string | null;
  dateOfOrigin: string | null;
  originLocation: string | null;
  topics: string[];
};

export type ContextChunkInput = {
  content: string;
  sectionTitle?: string | null;
  pageNumber?: number | null;
};

function cleanMeta(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function buildMetadataHeader(
  meta: DocumentContextMeta,
  chunk: Pick<ContextChunkInput, 'sectionTitle' | 'pageNumber'> = {},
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
  if (chunk.pageNumber !== null && chunk.pageNumber !== undefined && chunk.pageNumber > 0) {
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
  chunks: ContextChunkInput[],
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
  apiKey: string,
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

  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) {
      const baseMs = 1500 * Math.pow(2, attempt - 1);
      await new Promise((r) => setTimeout(r, baseMs + Math.floor(Math.random() * 400)));
    }

    try {
      const res = await fetch(
        `${GEMINI_API_BASE}/models/${MODELS.fast}:generateContent?key=${apiKey}`,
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
          signal: AbortSignal.timeout(45_000),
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
      // Retry transient error
    }
  }

  return result;
}

/**
 * Enrich chunks with deterministic metadata headers plus optional batched LLM
 * situating summaries (Anthropic Contextual Retrieval pattern).
 */
export async function contextualizeChunks(
  chunks: ContextChunkInput[],
  meta: DocumentContextMeta,
  fullText: string,
  options: {
    enableLlmContext?: boolean;
    batchSize?: number;
    concurrency?: number;
    onProgress?: (completedBatches: number, totalBatches: number) => void;
  } = {},
): Promise<string[]> {
  const metadataHeaders = chunks.map((c) => buildMetadataHeader(meta, c));
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const useLlm = options.enableLlmContext !== false && Boolean(apiKey) && chunks.length > 0;

  if (!useLlm || !apiKey) {
    return metadataHeaders;
  }

  const batchSize = options.batchSize ?? CONTEXT_ENRICH_BATCH_SIZE;
  const concurrency = options.concurrency ?? CONTEXT_ENRICH_CONCURRENCY;
  const preamble = buildDocumentPreamble(meta, chunks, fullText);

  const batches: Array<Array<{ index: number; sectionTitle: string | null; content: string }>> = [];
  for (let i = 0; i < chunks.length; i += batchSize) {
    batches.push(
      chunks.slice(i, i + batchSize).map((c, j) => ({
        index: i + j,
        sectionTitle: c.sectionTitle ?? null,
        content: c.content,
      })),
    );
  }

  const summaryByIndex = new Map<number, string>();
  let nextBatch = 0;
  let completed = 0;

  async function worker() {
    while (nextBatch < batches.length) {
      const batchIdx = nextBatch++;
      const batchMap = await generateBatchContextSummaries(apiKey!, preamble, batches[batchIdx]);
      for (const [k, v] of batchMap.entries()) {
        summaryByIndex.set(k, v);
      }
      completed++;
      options.onProgress?.(completed, batches.length);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, batches.length) }, () => worker()),
  );

  return metadataHeaders.map((metaHeader, idx) => {
    const summary = summaryByIndex.get(idx);
    if (!summary) return metaHeader;
    return metaHeader ? `${metaHeader}\nContext: ${summary}` : `Context: ${summary}`;
  });
}
