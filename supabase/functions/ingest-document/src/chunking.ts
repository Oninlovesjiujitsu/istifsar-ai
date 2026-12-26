/**
 * Structure-aware, page-preserving recursive chunker for scholarly historical texts.
 *
 * Parses `<!-- page:N -->` markers and Markdown headings (`#`..`######`) so each
 * produced chunk carries exact `pageNumber` and `sectionTitle` metadata while
 * keeping `content` clean verbatim prose for citations and the Split-Pane Viewer.
 */

export type StructuredChunk = {
  content: string;
  tokenCount: number;
  pageNumber: number | null;
  sectionTitle: string | null;
};

export const DEFAULT_CHUNK_SIZE_TOKENS = 550;
export const DEFAULT_CHUNK_OVERLAP_TOKENS = 100;
const MIN_TRAILING_CHUNK_TOKENS = 60;

/**
 * Script-aware token estimator.
 * Latin prose averages ~3.8 chars/token, while Arabic/CJK/diacritic-heavy scripts
 * tokenize denser (~1.5 chars/token).
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  let denseChars = 0;
  let latinChars = 0;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (
      (code >= 0x0600 && code <= 0x06ff) || // Arabic
      (code >= 0x0750 && code <= 0x077f) || // Arabic Supplement
      (code >= 0x4e00 && code <= 0x9fff) || // CJK Unified
      (code >= 0x3040 && code <= 0x30ff)    // Japanese Kana
    ) {
      denseChars++;
    } else {
      latinChars++;
    }
  }

  return Math.ceil(latinChars / 3.8 + denseChars / 1.5);
}

function mergeRecursiveSplits(
  splits: string[],
  sep: string,
  chunkSize: number,
  overlap: number,
): string[] {
  const chunks: string[] = [];
  const cur: string[] = [];
  let total = 0;
  const sepTok = estimateTokens(sep);

  const flush = () => {
    if (!cur.length) return;
    const doc = cur.join(sep);
    if (doc.trim()) chunks.push(doc);
    while (cur.length > 0) {
      const headTok = estimateTokens(cur[0]) + (cur.length > 1 ? sepTok : 0);
      if (total - headTok < overlap) break;
      total -= headTok;
      cur.shift();
    }
  };

  for (const s of splits) {
    const sTok = estimateTokens(s);
    const add = sTok + (cur.length > 0 ? sepTok : 0);
    if (total + add > chunkSize && cur.length > 0) flush();
    cur.push(s);
    total += add;
  }

  if (cur.length > 0) {
    const doc = cur.join(sep);
    if (doc.trim()) chunks.push(doc);
  }

  return chunks;
}

function recursiveSplit(
  text: string,
  separators: string[],
  chunkSize: number,
  overlap: number,
): string[] {
  if (estimateTokens(text) <= chunkSize) return text.trim() ? [text] : [];

  let sep = separators[separators.length - 1];
  let remaining: string[] = [];

  for (let i = 0; i < separators.length; i++) {
    if (separators[i] === '' || text.includes(separators[i])) {
      sep = separators[i];
      remaining = separators.slice(i + 1);
      break;
    }
  }

  const splits = sep ? text.split(sep) : [...text];
  const good: string[] = [];
  const result: string[] = [];

  for (const s of splits) {
    if (estimateTokens(s) >= chunkSize) {
      if (good.length > 0) {
        result.push(...mergeRecursiveSplits(good, sep, chunkSize, overlap));
        good.length = 0;
      }
      result.push(
        ...recursiveSplit(s, remaining.length ? remaining : [''], chunkSize, overlap),
      );
    } else {
      good.push(s);
    }
  }

  if (good.length > 0) {
    result.push(...mergeRecursiveSplits(good, sep, chunkSize, overlap));
  }
  return result;
}

type AnnotatedSection = {
  sectionTitle: string | null;
  startPage: number | null;
  text: string;
  pageOffsets: Array<{ offset: number; page: number }>;
};

const PAGE_MARKER_RE = /^\s*<!--\s*page:(\d+)\s*-->\s*$/i;
const HEADING_RE = /^(#{1,6})\s+(.+?)\s*$/;

function parseStructuredSections(rawText: string): AnnotatedSection[] {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const sections: AnnotatedSection[] = [];

  let currentSection: string | null = null;
  let currentPage: number | null = null;
  let bufferLines: string[] = [];
  let bufferStartPage: number | null = null;
  let pageOffsets: Array<{ offset: number; page: number }> = [];
  let charOffset = 0;

  const flushSection = () => {
    const joined = bufferLines.join('\n').trim();
    if (joined.length > 0) {
      sections.push({
        sectionTitle: currentSection,
        startPage: bufferStartPage ?? currentPage,
        text: joined,
        pageOffsets: [...pageOffsets],
      });
    }
    bufferLines = [];
    bufferStartPage = currentPage;
    pageOffsets = [];
    charOffset = 0;
  };

  for (const line of lines) {
    const pageMatch = line.match(PAGE_MARKER_RE);
    if (pageMatch) {
      const parsedPage = parseInt(pageMatch[1], 10);
      if (Number.isFinite(parsedPage) && parsedPage > 0) {
        currentPage = parsedPage;
        if (bufferLines.length === 0) {
          bufferStartPage = parsedPage;
        }
        pageOffsets.push({ offset: charOffset, page: parsedPage });
      }
      continue;
    }

    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      flushSection();
      const headingText = headingMatch[2].replace(/\*+/g, '').trim();
      currentSection = headingText.slice(0, 180) || null;
      bufferStartPage = currentPage;
      bufferLines.push(headingText);
      charOffset += headingText.length + 1;
      continue;
    }

    if (bufferLines.length === 0 && line.trim().length > 0 && bufferStartPage === null) {
      bufferStartPage = currentPage;
    }
    bufferLines.push(line);
    charOffset += line.length + 1;
  }

  flushSection();
  return sections;
}

function resolvePageForChunk(section: AnnotatedSection, chunkText: string, searchCursor: number): {
  pageNumber: number | null;
  nextCursor: number;
} {
  if (section.pageOffsets.length === 0) {
    return { pageNumber: section.startPage, nextCursor: searchCursor };
  }

  const probe = chunkText.slice(0, 80);
  const foundIdx = section.text.indexOf(probe, Math.max(0, searchCursor - 200));
  const pos = foundIdx >= 0 ? foundIdx : searchCursor;

  let page = section.startPage;
  for (const marker of section.pageOffsets) {
    if (marker.offset <= pos) {
      page = marker.page;
    } else {
      break;
    }
  }

  return {
    pageNumber: page,
    nextCursor: foundIdx >= 0 ? foundIdx + Math.max(1, Math.floor(chunkText.length / 2)) : searchCursor,
  };
}

/**
 * Split document text into structured, page-aware and heading-aware chunks.
 */
export function chunkDocumentStructured(
  text: string,
  chunkSize: number = DEFAULT_CHUNK_SIZE_TOKENS,
  overlap: number = DEFAULT_CHUNK_OVERLAP_TOKENS,
): StructuredChunk[] {
  const separators = ['\n\n', '\n', '. ', '! ', '? ', '; ', ', ', ' ', ''];
  const sections = parseStructuredSections(text);
  const output: StructuredChunk[] = [];

  for (const section of sections) {
    const pieces = recursiveSplit(section.text, separators, chunkSize, overlap)
      .map((c) => c.trim())
      .filter((c) => c.length > 0);

    let cursor = 0;
    const sectionChunks: StructuredChunk[] = [];

    for (const content of pieces) {
      const { pageNumber, nextCursor } = resolvePageForChunk(section, content, cursor);
      cursor = nextCursor;
      sectionChunks.push({
        content,
        tokenCount: estimateTokens(content),
        pageNumber,
        sectionTitle: section.sectionTitle,
      });
    }

    // Merge tiny trailing chunk within the same section when it stays near chunkSize
    if (sectionChunks.length >= 2) {
      const last = sectionChunks[sectionChunks.length - 1];
      const prev = sectionChunks[sectionChunks.length - 2];
      if (
        last.tokenCount < MIN_TRAILING_CHUNK_TOKENS &&
        prev.tokenCount + last.tokenCount <= Math.ceil(chunkSize * 1.15)
      ) {
        prev.content = `${prev.content}\n\n${last.content}`;
        prev.tokenCount = estimateTokens(prev.content);
        sectionChunks.pop();
      }
    }

    output.push(...sectionChunks);
  }

  return output;
}

/**
 * Backward-compatible alias returning StructuredChunk[] (fixes prior string[] mismatch).
 */
export function chunkDocumentRecursive(
  text: string,
  chunkSize: number = DEFAULT_CHUNK_SIZE_TOKENS,
  overlap: number = DEFAULT_CHUNK_OVERLAP_TOKENS,
): StructuredChunk[] {
  return chunkDocumentStructured(text, chunkSize, overlap);
}
