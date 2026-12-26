const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')!;
const EMBEDDING_MODEL = 'gemini-embedding-001';
const EMBED_BATCH = 100;
const EXPECTED_DIMENSIONS = 3072;
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export type EmbedInput = string | { text: string; title?: string };

export type EmbedBatchOptions = {
  taskType?: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';
  defaultTitle?: string;
  maxRetries?: number;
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
  maxRetries: number,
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
 * Embed text inputs via Gemini batchEmbedContents with native `title` support
 * on RETRIEVAL_DOCUMENT requests and exponential backoff on transient failures.
 */
export async function embedBatch(
  items: EmbedInput[],
  options: EmbedBatchOptions = {},
): Promise<number[][]> {
  if (items.length === 0) return [];

  const taskType = options.taskType ?? 'RETRIEVAL_DOCUMENT';
  const maxRetries = options.maxRetries ?? 4;
  const all: number[][] = [];

  for (let i = 0; i < items.length; i += EMBED_BATCH) {
    const batch = items.slice(i, i + EMBED_BATCH);

    const requests = batch.map((item) => {
      const text = typeof item === 'string' ? item : item.text;
      const rawTitle = typeof item === 'string' ? options.defaultTitle : (item.title ?? options.defaultTitle);
      const cleanTitle = rawTitle?.replace(/[\r\n\t]+/g, ' ').trim();

      // Gemini API only allows `title` when taskType === 'RETRIEVAL_DOCUMENT'
      const req: Record<string, unknown> = {
        model: `models/${EMBEDDING_MODEL}`,
        content: { parts: [{ text }] },
        taskType,
      };
      if (taskType === 'RETRIEVAL_DOCUMENT' && cleanTitle) {
        req.title = cleanTitle;
      }
      return req;
    });

    const res = await fetchWithRetry(
      `${GEMINI_API_BASE}/models/${EMBEDDING_MODEL}:batchEmbedContents?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests }),
      },
      maxRetries,
    );

    const { embeddings } = (await res.json()) as {
      embeddings: { values: number[] }[];
    };

    if (!embeddings || embeddings.length !== batch.length) {
      throw new Error(
        `Gemini returned ${embeddings?.length ?? 0} embeddings for ${batch.length} inputs.`,
      );
    }

    for (const e of embeddings) {
      if (!Array.isArray(e.values) || e.values.length !== EXPECTED_DIMENSIONS) {
        throw new Error(
          `Expected ${EXPECTED_DIMENSIONS} dimensions, got ${e.values?.length ?? 0}.`,
        );
      }
      all.push(e.values);
    }
  }

  return all;
}
