/**
 * Embedding utility for the Next.js server-side context (API routes,
 * Server Actions, RAG pipeline, and maintenance scripts). The Edge Function
 * has its own inline Deno version in supabase/functions/ingest-document/src/embeddings.ts.
 *
 * Uses the Gemini REST API directly — no additional package required
 * beyond the existing GOOGLE_GENERATIVE_AI_API_KEY env variable.
 */

import { MODELS } from '@/src/lib/config/models';
import { EMBEDDING_DIMENSIONS } from '@/src/lib/config/constants';

const EMBED_BATCH_SIZE = 100; // Gemini batchEmbedContents limit
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export type EmbeddingVector = {
  chunkIndex: number;
  /** Formatted as '[v1,v2,...,v3072]' for direct halfvec insert. */
  vector: string;
};

export type EmbedChunkInput = {
  chunkIndex: number;
  content: string;
  /** Optional document title passed natively to Gemini on RETRIEVAL_DOCUMENT requests. */
  title?: string | null;
};

function parseRetryDelayMs(res: Response, body: string): number | null {
  const headerVal = parseInt(res.headers.get('retry-after') ?? '', 10);
  if (Number.isFinite(headerVal) && headerVal > 0 && headerVal <= 90) {
    return (headerVal + 1) * 1000;
  }
  const jsonDelay = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  if (jsonDelay) {
    const sec = Math.ceil(parseFloat(jsonDelay[1]));
    if (sec > 0 && sec <= 90) return (sec + 2) * 1000;
  }
  const msgDelay = body.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  if (msgDelay) {
    const sec = Math.ceil(parseFloat(msgDelay[1]));
    if (sec > 0 && sec <= 90) return (sec + 2) * 1000;
  }
  return null;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxRetries = 6,
): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(45_000),
      });

      if (res.ok) return res;

      const body = await res.text();
      lastError = new Error(`Gemini embed error ${res.status}: ${body}`);

      if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
        // Daily quota exhaustion cannot be resolved by retrying within seconds
        if (body.includes('PerDay')) throw lastError;
        const suggestedMs = parseRetryDelayMs(res, body);
        const backoffMs =
          suggestedMs ??
          1500 * Math.pow(2, attempt) + Math.floor(Math.random() * 400);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        continue;
      }

      throw lastError;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (lastError.message.includes('PerDay') || attempt === maxRetries) {
        throw lastError;
      }
      const backoffMs = 1500 * Math.pow(2, attempt) + Math.floor(Math.random() * 400);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw lastError ?? new Error('Gemini embed request failed');
}

/**
 * Embed an array of text chunks using gemini-embedding-001.
 * Returns one vector per input chunk, in the same order.
 *
 * @param chunks    Array of { chunkIndex, content, title? } objects.
 * @param taskType  'RETRIEVAL_DOCUMENT' for indexing, 'RETRIEVAL_QUERY'
 *                  for query-time embedding. Defaults to RETRIEVAL_DOCUMENT.
 * @param options   Optional defaultTitle applied to all RETRIEVAL_DOCUMENT requests.
 */
export async function embedChunks(
  chunks: EmbedChunkInput[],
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' = 'RETRIEVAL_DOCUMENT',
  options: { defaultTitle?: string | null; maxRetries?: number } = {},
): Promise<EmbeddingVector[]> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) throw new Error('GOOGLE_GENERATIVE_AI_API_KEY is not set.');
  if (chunks.length === 0) return [];

  const results: EmbeddingVector[] = [];

  for (let i = 0; i < chunks.length; i += EMBED_BATCH_SIZE) {
    const batch = chunks.slice(i, i + EMBED_BATCH_SIZE);

    const requests = batch.map(({ content, title }) => {
      const rawTitle = title ?? options.defaultTitle;
      const cleanTitle = rawTitle?.replace(/[\r\n\t]+/g, ' ').trim();

      const req: Record<string, unknown> = {
        model: `models/${MODELS.embedding}`,
        content: { parts: [{ text: content }] },
        taskType,
      };
      if (taskType === 'RETRIEVAL_DOCUMENT' && cleanTitle) {
        req.title = cleanTitle;
      }
      return req;
    });

    const res = await fetchWithRetry(
      `${API_BASE}/models/${MODELS.embedding}:batchEmbedContents?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests }),
      },
      options.maxRetries ?? 4,
    );

    const { embeddings } = (await res.json()) as {
      embeddings: { values: number[] }[];
    };

    if (embeddings.length !== batch.length) {
      throw new Error(
        `Gemini returned ${embeddings.length} embeddings for ${batch.length} chunks.`,
      );
    }

    for (let j = 0; j < batch.length; j++) {
      const values = embeddings[j].values;
      if (values.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
          `Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${values.length}.`,
        );
      }
      results.push({
        chunkIndex: batch[j].chunkIndex,
        vector: `[${values.join(',')}]`,
      });
    }
  }

  return results;
}

/**
 * Embed an array of sentences and return raw number[][] vectors.
 * Used by semantic chunking to compute inter-sentence similarity.
 * Reuses the same Gemini batchEmbedContents logic and batch size of 100.
 */
export async function embedSentences(
  sentences: string[],
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' = 'RETRIEVAL_DOCUMENT',
): Promise<number[][]> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) throw new Error('GOOGLE_GENERATIVE_AI_API_KEY is not set.');
  if (sentences.length === 0) return [];

  const results: number[][] = [];

  for (let i = 0; i < sentences.length; i += EMBED_BATCH_SIZE) {
    const batch = sentences.slice(i, i + EMBED_BATCH_SIZE);

    const res = await fetchWithRetry(
      `${API_BASE}/models/${MODELS.embedding}:batchEmbedContents?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: batch.map((text) => ({
            model: `models/${MODELS.embedding}`,
            content: { parts: [{ text }] },
            taskType,
          })),
        }),
      },
    );

    const { embeddings } = (await res.json()) as {
      embeddings: { values: number[] }[];
    };

    if (embeddings.length !== batch.length) {
      throw new Error(
        `Gemini returned ${embeddings.length} embeddings for ${batch.length} sentences.`,
      );
    }

    results.push(...embeddings.map((e) => e.values));
  }

  return results;
}

/**
 * Convenience wrapper for embedding a single query string at retrieval time.
 * Returns the halfvec-formatted string directly.
 * Results are cached in Redis for 7 days (embeddings are deterministic).
 */
export async function embedQuery(query: string): Promise<string> {
  const { buildEmbeddingCacheKey, getCachedEmbedding, setCachedEmbedding } = await import('@/src/lib/cache/redis');

  const cacheKey = buildEmbeddingCacheKey(query);
  const cached = await getCachedEmbedding(cacheKey);
  if (cached) return cached;

  const [result] = await embedChunks(
    [{ chunkIndex: 0, content: query }],
    'RETRIEVAL_QUERY',
  );

  void setCachedEmbedding(cacheKey, result.vector);

  return result.vector;
}
