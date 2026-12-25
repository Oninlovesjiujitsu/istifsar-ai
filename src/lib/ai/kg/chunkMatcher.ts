/**
 * Deterministic matcher that links a KG entity mention (excerpt + entity name)
 * back to the specific document_chunks row it came from.
 *
 * Used by both `linkToGraph()` (during backfill/ingestion) and the one-time
 * `scripts/repair-kg-chunk-links.ts` repair runner.
 */

export type ChunkCandidate = {
  id: string;
  chunkIndex: number;
  content: string;
};

type PreparedChunk = {
  id: string;
  chunkIndex: number;
  raw: string;
  norm: string;
  tokens: Set<string>;
};

export function normalizeText(text: string): string {
  return text
    .replace(/\uFB01/g, 'fi')
    .replace(/\uFB02/g, 'fl')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/-\s+/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTokens(normText: string): string[] {
  return normText
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4);
}

export function prepareChunks(chunks: ChunkCandidate[]): PreparedChunk[] {
  return chunks.map((c) => {
    const norm = normalizeText(c.content);
    return {
      id: c.id,
      chunkIndex: c.chunkIndex,
      raw: c.content,
      norm,
      tokens: new Set(extractTokens(norm)),
    };
  });
}

export type MatchMethod =
  | 'exact_raw'
  | 'exact_norm'
  | 'anchor_slice'
  | 'token_overlap'
  | 'entity_name'
  | 'unmatched';

export function matchMentionToChunk(
  preparedChunks: PreparedChunk[],
  excerpt: string | null | undefined,
  entityName?: string | null,
): { chunkId: string | null; method: MatchMethod } {
  if (preparedChunks.length === 0) {
    return { chunkId: null, method: 'unmatched' };
  }

  const rawExcerpt = (excerpt ?? '').trim();
  const normExcerpt = normalizeText(rawExcerpt);

  // Pass 1: exact raw substring
  if (rawExcerpt.length >= 12) {
    for (const c of preparedChunks) {
      if (c.raw.includes(rawExcerpt)) {
        return { chunkId: c.id, method: 'exact_raw' };
      }
    }
  }

  // Pass 2: normalized substring (handles ligatures, hyphenated line breaks, smart quotes)
  if (normExcerpt.length >= 12) {
    for (const c of preparedChunks) {
      if (c.norm.includes(normExcerpt)) {
        return { chunkId: c.id, method: 'exact_norm' };
      }
    }
  }

  // Pass 3: anchor slices (handles excerpts spanning a chunk boundary or slightly truncated)
  if (normExcerpt.length >= 40) {
    const anchors = [
      normExcerpt.slice(0, 50),
      normExcerpt.slice(-50),
      normExcerpt.slice(Math.floor(normExcerpt.length / 4), Math.floor(normExcerpt.length / 4) + 50),
    ].filter((a) => a.length >= 25);

    for (const anchor of anchors) {
      for (const c of preparedChunks) {
        if (c.norm.includes(anchor)) {
          return { chunkId: c.id, method: 'anchor_slice' };
        }
      }
    }
  }

  // Pass 4: token overlap against excerpt
  const excerptTokens = [...new Set(extractTokens(normExcerpt))];
  if (excerptTokens.length >= 3) {
    let bestId: string | null = null;
    let bestRatio = 0;
    let bestHits = 0;

    for (const c of preparedChunks) {
      let hits = 0;
      for (const tok of excerptTokens) {
        if (c.tokens.has(tok)) hits++;
      }
      const ratio = hits / excerptTokens.length;
      if (ratio > bestRatio || (ratio === bestRatio && hits > bestHits)) {
        bestRatio = ratio;
        bestHits = hits;
        bestId = c.id;
      }
    }

    if (bestId && bestHits >= 3 && bestRatio >= 0.55) {
      return { chunkId: bestId, method: 'token_overlap' };
    }
  }

  // Pass 5: entity name match (preferring chunk with highest excerpt token overlap)
  const normName = normalizeText((entityName ?? '').replace(/^claim:\s*/i, ''));
  if (normName.length >= 3) {
    const matchingChunks = preparedChunks.filter((c) => c.norm.includes(normName));
    if (matchingChunks.length > 0) {
      if (excerptTokens.length === 0 || matchingChunks.length === 1) {
        return { chunkId: matchingChunks[0].id, method: 'entity_name' };
      }
      let bestId = matchingChunks[0].id;
      let bestHits = -1;
      for (const c of matchingChunks) {
        let hits = 0;
        for (const tok of excerptTokens) {
          if (c.tokens.has(tok)) hits++;
        }
        if (hits > bestHits) {
          bestHits = hits;
          bestId = c.id;
        }
      }
      return { chunkId: bestId, method: 'entity_name' };
    }
  }

  return { chunkId: null, method: 'unmatched' };
}
