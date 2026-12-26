import { createClient } from 'npm:@supabase/supabase-js@2';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')!;
const UNSTRUCTURED_API_KEY = Deno.env.get('UNSTRUCTURED_API_KEY') ?? '';
const UNSTRUCTURED_API_URL =
  Deno.env.get('UNSTRUCTURED_API_URL') ??
  'https://api.unstructuredapp.io/general/v0/general';

const FAST_MIN_CHARS_PER_PAGE = parseInt(
  Deno.env.get('FAST_MIN_CHARS_PER_PAGE') ?? '100',
  10,
);
const FORCE_STRATEGY = Deno.env.get('UNSTRUCTURED_FORCE_STRATEGY') ?? '';

const GEMINI_FLASH_MODEL = 'gemini-2.5-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MAX_GEMINI_INLINE_BYTES = 18 * 1024 * 1024; // Avoid inline base64 limit (~20 MB)

export type DocumentRecord = {
  id: string;
  storage_path: string | null;
  transcription_path: string | null;
  original_filename: string | null;
  mime_type: string | null;
};

type UnstructuredElement = {
  type?: string;
  text?: string;
  metadata?: {
    page_number?: number;
  };
};

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeFormFeedsToPageMarkers(raw: string): string {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.includes('\f')) return normalized;

  const pages = normalized.split('\f');
  return pages
    .map((pageText, idx) => `<!-- page:${idx + 1} -->\n${pageText.trim()}`)
    .filter((block) => block.trim().length > 0)
    .join('\n\n');
}

export async function extractText(
  db: ReturnType<typeof createClient>,
  doc: DocumentRecord,
): Promise<string> {
  if (doc.transcription_path) {
    const { data, error } = await db.storage
      .from('transcriptions')
      .download(doc.transcription_path);
    if (error) throw new Error(`Transcription download failed: ${error.message}`);
    return normalizeFormFeedsToPageMarkers(await data.text());
  }

  if (!doc.storage_path) {
    throw new Error('Document has neither transcription_path nor storage_path.');
  }

  const { data: fileBlob, error: dlErr } = await db.storage
    .from('document-scans')
    .download(doc.storage_path);
  if (dlErr) throw new Error(`Scan download failed: ${dlErr.message}`);

  const isEpub = doc.mime_type === 'application/epub+zip';
  const withinInlineLimit = fileBlob.size <= MAX_GEMINI_INLINE_BYTES;

  if (!isEpub && withinInlineLimit) {
    try {
      const text = await extractWithGemini(fileBlob, doc.mime_type);
      if (text?.trim()) return normalizeFormFeedsToPageMarkers(text);
    } catch (e) {
      console.warn('[ingest-document] Gemini extraction failed, falling back to Unstructured.io:', e);
    }
  } else if (!withinInlineLimit) {
    console.log(
      `[ingest-document] File size ${(fileBlob.size / (1024 * 1024)).toFixed(1)}MB exceeds Gemini inline cap; routing directly to Unstructured.io`,
    );
  }

  return extractWithUnstructured(fileBlob, doc.original_filename);
}

async function extractWithGemini(
  fileBlob: Blob,
  mimeType: string | null,
): Promise<string> {
  const bytes = new Uint8Array(await fileBlob.arrayBuffer());
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 32768) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
  }
  const base64 = btoa(chunks.join(''));

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1500 * Math.pow(2, attempt - 1)));
    }

    const res = await fetch(
      `${GEMINI_API_BASE}/models/${GEMINI_FLASH_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inlineData: {
                    mimeType: mimeType ?? 'application/pdf',
                    data: base64,
                  },
                },
                {
                  text: [
                    'Extract ALL text verbatim from this historical document in clean Markdown.',
                    'Preserve headings using #, ##, or ###, keep paragraphs and tables intact, and insert `<!-- page:N -->` on its own line at the start of each page (starting at 1) when page boundaries are visible.',
                    'Return ONLY the extracted text without commentary, summaries, or interpretation.',
                  ].join(' '),
                },
              ],
            },
          ],
          generationConfig: {
            maxOutputTokens: 65536,
          },
        }),
        signal: AbortSignal.timeout(90_000),
      },
    );

    if (res.ok) {
      const result = (await res.json()) as {
        candidates?: Array<{ content: { parts: Array<{ text: string }> } }>;
      };
      const parts = result.candidates?.[0]?.content?.parts ?? [];
      return parts.map((p) => p.text).join('');
    }

    const body = await res.text();
    lastError = new Error(`Gemini extraction error ${res.status}: ${body}`);
    if (res.status !== 429 && res.status < 500) break;
  }

  throw lastError ?? new Error('Gemini extraction failed');
}

function formatUnstructuredElements(elements: UnstructuredElement[]): string {
  const blocks: string[] = [];
  let lastPage: number | null = null;

  for (const el of elements) {
    const text = el.text?.trim();
    if (!text) continue;

    const pageNum =
      typeof el.metadata?.page_number === 'number' && el.metadata.page_number > 0
        ? el.metadata.page_number
        : null;

    if (pageNum !== null && pageNum !== lastPage) {
      blocks.push(`<!-- page:${pageNum} -->`);
      lastPage = pageNum;
    }

    const elType = (el.type ?? '').toLowerCase();
    if (elType === 'title' || elType === 'header') {
      // Avoid double-prefixing if already formatted as a Markdown heading
      blocks.push(text.startsWith('#') ? text : `## ${text}`);
    } else if (elType === 'footer' || elType === 'pagebreak') {
      // Skip boilerplate headers/footers that pollute retrieval vectors
      continue;
    } else {
      blocks.push(text);
    }
  }

  return blocks.join('\n\n');
}

async function extractWithUnstructured(
  fileBlob: Blob,
  originalFilename: string | null,
): Promise<string> {
  if (!UNSTRUCTURED_API_KEY) {
    throw new Error('UNSTRUCTURED_API_KEY is not configured for fallback extraction.');
  }

  if (FORCE_STRATEGY === 'fast' || FORCE_STRATEGY === 'hi_res') {
    console.log(`[ingest-document] Unstructured: forced strategy="${FORCE_STRATEGY}"`);
    return callUnstructured(fileBlob, originalFilename, FORCE_STRATEGY);
  }

  const fastText = await callUnstructured(fileBlob, originalFilename, 'fast');

  const estimatedPages = Math.max(1, Math.round(fileBlob.size / 3000));
  const avgCharsPerPage = fastText.length / estimatedPages;

  if (fastText.length > 0 && avgCharsPerPage >= FAST_MIN_CHARS_PER_PAGE) {
    console.log(
      `[ingest-document] Unstructured: strategy="fast" succeeded (${fastText.length} chars, ~${avgCharsPerPage.toFixed(0)} chars/page)`,
    );
    return fastText;
  }

  console.warn(
    `[ingest-document] Unstructured: strategy="fast" yielded only ${fastText.length} chars (~${avgCharsPerPage.toFixed(0)} chars/page). Retrying with strategy="hi_res".`,
  );

  const hiResText = await callUnstructured(fileBlob, originalFilename, 'hi_res');
  console.log(`[ingest-document] Unstructured: strategy="hi_res" yielded ${hiResText.length} chars`);
  return hiResText;
}

async function callUnstructured(
  fileBlob: Blob,
  originalFilename: string | null,
  strategy: 'fast' | 'hi_res',
): Promise<string> {
  const formData = new FormData();
  formData.append('files', fileBlob, originalFilename ?? 'document');
  formData.append('strategy', strategy);

  const res = await fetch(UNSTRUCTURED_API_URL, {
    method: 'POST',
    headers: { 'unstructured-api-key': UNSTRUCTURED_API_KEY },
    body: formData,
    signal: AbortSignal.timeout(strategy === 'hi_res' ? 120_000 : 45_000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Unstructured.io error ${res.status} (strategy=${strategy}): ${body}`);
  }

  const elements = (await res.json()) as UnstructuredElement[];
  return formatUnstructuredElements(elements);
}
