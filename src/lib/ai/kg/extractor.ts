/**
 * KG Entity & Relationship Extractor
 *
 * Extracts entities (historians, events, dates, locations, claims, etc.)
 * and relationships between them from scholarly documents using Gemini Flash.
 *
 * Supports windowed parallel extraction over chunk lists (removing the legacy
 * 30,000-character truncation limit) with in-document entity deduplication.
 */

import { generateObject, generateText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { z } from 'zod';
import { MODELS } from '@/src/lib/config/models';
import {
  KG_WINDOW_CHUNKS,
  KG_WINDOW_STRIDE,
  KG_EXTRACTION_CONCURRENCY,
} from '@/src/lib/config/constants';

// ---------------------------------------------------------------------------
// Types & Schema
// ---------------------------------------------------------------------------

export type EntityType =
  | 'HISTORIAN'
  | 'EVENT'
  | 'DATE'
  | 'LOCATION'
  | 'CLAIM'
  | 'SOURCE_REFERENCE'
  | 'CONCEPT';

export type RelationshipType =
  | 'ARGUES'
  | 'CONTRADICTS'
  | 'OCCURRED_AT'
  | 'PARTICIPATED_IN'
  | 'CITES'
  | 'SUPPORTS'
  | 'AUTHORED'
  | 'ABOUT'
  | 'OCCURRED_DURING'
  | 'RELATED_TO';

export type ExtractedEntity = {
  name: string;
  type: EntityType;
  aliases: string[];
  excerpt: string;
  confidence: number;
  /** Optional direct chunk ID when extracted from a chunk window. */
  chunkId?: string | null;
};

export type ExtractedRelationship = {
  sourceEntity: string;
  targetEntity: string;
  type: RelationshipType;
  evidence: string;
  weight: number;
};

export type ExtractionResult = {
  entities: ExtractedEntity[];
  relationships: ExtractedRelationship[];
};

const entityTypeSchema = z.enum([
  'HISTORIAN',
  'EVENT',
  'DATE',
  'LOCATION',
  'CLAIM',
  'SOURCE_REFERENCE',
  'CONCEPT',
]);

const relationshipTypeSchema = z.enum([
  'ARGUES',
  'CONTRADICTS',
  'OCCURRED_AT',
  'PARTICIPATED_IN',
  'CITES',
  'SUPPORTS',
  'AUTHORED',
  'ABOUT',
  'OCCURRED_DURING',
  'RELATED_TO',
]);

const extractionSchema = z.object({
  entities: z.array(
    z.object({
      name: z.string().describe('Formal complete name of the historical entity'),
      type: entityTypeSchema,
      aliases: z.array(z.string()).default([]),
      excerpt: z.string().default(''),
      confidence: z.number().min(0).max(1).default(0.8),
    }),
  ).default([]),
  relationships: z.array(
    z.object({
      sourceEntity: z.string().describe('Entity name matching an entity above'),
      targetEntity: z.string().describe('Entity name matching an entity above'),
      type: relationshipTypeSchema,
      evidence: z.string().default(''),
      weight: z.number().min(0).max(1).default(0.7),
    }),
  ).default([]),
});

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const EXTRACTION_PROMPT = `You are a knowledge graph extraction assistant specialized in historiography.
Given a scholarly document text, extract structured entities and relationships.

## Entity Types
- HISTORIAN: Named scholars, authors, or academics referenced in the text
- EVENT: Historical events (battles, treaties, revolutions, etc.)
- DATE: Specific dates, years, or time periods mentioned
- LOCATION: Geographic locations (cities, countries, regions, landmarks)
- CLAIM: Specific historical claims or arguments made by scholars
- SOURCE_REFERENCE: Primary sources, manuscripts, or documents cited
- CONCEPT: Historical concepts, movements, ideologies, or themes

## Relationship Types
- ARGUES: A historian makes a specific claim (HISTORIAN to CLAIM)
- CONTRADICTS: Two claims or entities are in factual contradiction (CLAIM to CLAIM)
- OCCURRED_AT: An event happened at a location (EVENT to LOCATION)
- PARTICIPATED_IN: A person was involved in an event (HISTORIAN/entity to EVENT)
- CITES: A historian references a primary source (HISTORIAN to SOURCE_REFERENCE)
- SUPPORTS: Evidence or a claim supports another claim (CLAIM to CLAIM)
- AUTHORED: A historian wrote a document or source (HISTORIAN to SOURCE_REFERENCE)
- ABOUT: An entity is about a topic/concept (any to CONCEPT)
- OCCURRED_DURING: An event happened during a time period (EVENT to DATE)
- RELATED_TO: General thematic or contextual connection

## Rules
1. Extract ALL meaningful entities — err on the side of inclusion
2. Entity names should be the most complete/formal version used in the text
3. Include aliases (alternative names, abbreviations, transliterations)
4. For CLAIM entities, state the claim concisely (under 30 words)
5. Confidence: 1.0 for explicitly stated, 0.8 for strongly implied, 0.6 for inferred
6. Excerpt: include a brief verbatim quote (max 40 words) where the entity appears
7. Relationship evidence: include a brief excerpt supporting the relationship
8. Weight: 1.0 for explicitly stated relationships, 0.7 for implied, 0.5 for inferred`;

// ---------------------------------------------------------------------------
// Helper: Robust JSON Sanitizer
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sanitizeAndParseJSON(rawText: string): any {
  let cleaned = rawText.replace(/```json?\s*|\s*```/g, '').trim();
  cleaned = cleaned.replace(/"type":\s*([A-Z_]+)(?=[,\s\n\}])/g, '"type": "$1"');
  cleaned = cleaned.replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":');
  cleaned = cleaned.replace(/,\s*([\}\]])/g, '$1');

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Failed to parse JSON response from Gemini');
  }
}

const VALID_ENTITY_TYPES = new Set<string>([
  'HISTORIAN', 'EVENT', 'DATE', 'LOCATION',
  'CLAIM', 'SOURCE_REFERENCE', 'CONCEPT',
]);
const VALID_REL_TYPES = new Set<string>([
  'ARGUES', 'CONTRADICTS', 'OCCURRED_AT', 'PARTICIPATED_IN',
  'CITES', 'SUPPORTS', 'AUTHORED', 'ABOUT',
  'OCCURRED_DURING', 'RELATED_TO',
]);

async function extractSingleSegment(
  segmentText: string,
  title: string,
  author?: string | null,
): Promise<ExtractionResult> {
  const google = createGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  });

  const userPrompt = [
    `Document Title: "${title}"`,
    author ? `Author/Historian: ${author}` : null,
    `\n--- DOCUMENT TEXT ---\n${segmentText}\n--- END DOCUMENT TEXT ---`,
    `\nExtract all entities and relationships from this document excerpt.`,
  ]
    .filter(Boolean)
    .join('\n');

  let rawEntities: Array<{
    name: string;
    type: string;
    aliases?: string[];
    excerpt?: string;
    confidence?: number;
  }> = [];

  let rawRelationships: Array<{
    sourceEntity: string;
    targetEntity: string;
    type: string;
    evidence?: string;
    weight?: number;
  }> = [];

  try {
    const { object } = await generateObject({
      model: google(MODELS.fast),
      schema: extractionSchema,
      system: EXTRACTION_PROMPT,
      prompt: userPrompt,
    });
    rawEntities = object.entities ?? [];
    rawRelationships = object.relationships ?? [];
  } catch (genObjErr) {
    console.warn('[KG Extraction] generateObject failed, falling back to generateText:', genObjErr);

    const { text: responseText } = await generateText({
      model: google(MODELS.fast),
      system: EXTRACTION_PROMPT + '\nRespond strictly with a single valid JSON object.',
      prompt: userPrompt,
    });

    const parsed = sanitizeAndParseJSON(responseText);
    rawEntities = parsed.entities ?? [];
    rawRelationships = parsed.relationships ?? [];
  }

  const entities: ExtractedEntity[] = rawEntities
    .map((e) => ({ ...e, type: (e.type || '').toUpperCase() }))
    .filter((e) => typeof e.name === 'string' && e.name.trim() && VALID_ENTITY_TYPES.has(e.type))
    .map((e) => ({
      name: e.name.trim(),
      type: e.type as EntityType,
      aliases: Array.isArray(e.aliases)
        ? e.aliases.filter((a) => typeof a === 'string' && a.trim()).map((a) => a.trim())
        : [],
      excerpt: typeof e.excerpt === 'string' ? e.excerpt.slice(0, 200) : '',
      confidence: typeof e.confidence === 'number' ? Math.max(0, Math.min(1, e.confidence)) : 0.8,
    }));

  const canonicalByLower = new Map<string, string>();
  for (const e of entities) {
    canonicalByLower.set(e.name.toLowerCase(), e.name);
  }

  const relationships: ExtractedRelationship[] = rawRelationships
    .map((r) => ({ ...r, type: (r.type || '').toUpperCase() }))
    .filter(
      (r) =>
        typeof r.sourceEntity === 'string' &&
        typeof r.targetEntity === 'string' &&
        VALID_REL_TYPES.has(r.type) &&
        canonicalByLower.has(r.sourceEntity.trim().toLowerCase()) &&
        canonicalByLower.has(r.targetEntity.trim().toLowerCase()),
    )
    .map((r) => ({
      sourceEntity: canonicalByLower.get(r.sourceEntity.trim().toLowerCase())!,
      targetEntity: canonicalByLower.get(r.targetEntity.trim().toLowerCase())!,
      type: r.type as RelationshipType,
      evidence: typeof r.evidence === 'string' ? r.evidence.slice(0, 200) : '',
      weight: typeof r.weight === 'number' ? Math.max(0, Math.min(1, r.weight)) : 0.7,
    }));

  return { entities, relationships };
}

function mergeExtractionResults(results: ExtractionResult[]): ExtractionResult {
  const canonicalNameByKey = new Map<string, string>();
  const aliasesByKey = new Map<string, Set<string>>();
  const entities: ExtractedEntity[] = [];
  const mentionSeen = new Set<string>();
  const relMap = new Map<string, ExtractedRelationship>();

  for (const res of results) {
    const localNameToCanonical = new Map<string, string>();

    for (const ent of res.entities) {
      const key = `${ent.type}::${ent.name.toLowerCase()}`;
      let canonical = canonicalNameByKey.get(key);
      if (!canonical) {
        canonical = ent.name;
        canonicalNameByKey.set(key, canonical);
        aliasesByKey.set(key, new Set<string>());
      }
      localNameToCanonical.set(ent.name.toLowerCase(), canonical);

      const aliasSet = aliasesByKey.get(key)!;
      for (const a of ent.aliases) {
        if (a.toLowerCase() !== canonical.toLowerCase()) aliasSet.add(a);
      }

      const mentionKey = `${key}::${ent.chunkId ?? ent.excerpt.slice(0, 60)}`;
      if (!mentionSeen.has(mentionKey)) {
        mentionSeen.add(mentionKey);
        entities.push({
          ...ent,
          name: canonical,
          aliases: [...aliasSet],
        });
      }
    }

    for (const rel of res.relationships) {
      const src = localNameToCanonical.get(rel.sourceEntity.toLowerCase()) ?? rel.sourceEntity;
      const tgt = localNameToCanonical.get(rel.targetEntity.toLowerCase()) ?? rel.targetEntity;
      if (src.toLowerCase() === tgt.toLowerCase()) continue;

      const edgeKey = `${src.toLowerCase()}::${tgt.toLowerCase()}::${rel.type}`;
      const existing = relMap.get(edgeKey);
      if (!existing || rel.weight > existing.weight) {
        relMap.set(edgeKey, { ...rel, sourceEntity: src, targetEntity: tgt });
      }
    }
  }

  // Propagate merged aliases across all mentions of the same entity
  for (const ent of entities) {
    const key = `${ent.type}::${ent.name.toLowerCase()}`;
    const aliasSet = aliasesByKey.get(key);
    if (aliasSet) ent.aliases = [...aliasSet];
  }

  return { entities, relationships: [...relMap.values()] };
}

/**
 * Extract entities and relationships across a full document's chunks using
 * overlapping windows with bounded concurrency (zero 30k-char truncation).
 */
export async function extractEntitiesAndRelationshipsWindowed(
  chunks: Array<{ id: string; chunkIndex: number; content: string }>,
  title: string,
  author?: string | null,
  options: { windowChunks?: number; stride?: number; concurrency?: number } = {},
): Promise<ExtractionResult> {
  if (chunks.length === 0) return { entities: [], relationships: [] };

  const windowSize = options.windowChunks ?? KG_WINDOW_CHUNKS;
  const stride = options.stride ?? KG_WINDOW_STRIDE;
  const concurrency = options.concurrency ?? KG_EXTRACTION_CONCURRENCY;

  const windows: Array<Array<{ id: string; chunkIndex: number; content: string }>> = [];
  for (let i = 0; i < chunks.length; i += stride) {
    const win = chunks.slice(i, i + windowSize);
    if (win.length > 0) windows.push(win);
    if (i + windowSize >= chunks.length) break;
  }

  const results: ExtractionResult[] = new Array(windows.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < windows.length) {
      const idx = nextIdx++;
      const win = windows[idx];
      const segmentText = win.map((c) => c.content).join('\n\n---\n\n');
      try {
        results[idx] = await extractSingleSegment(segmentText, title, author);
      } catch (err) {
        console.warn(`[KG Extraction] Window ${idx + 1}/${windows.length} failed:`, err);
        results[idx] = { entities: [], relationships: [] };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, windows.length) }, () => worker()),
  );

  return mergeExtractionResults(results.filter(Boolean));
}

/**
 * Extract entities and relationships from raw document text.
 * Automatically slices long texts (> 20,000 chars) into overlapping segments
 * instead of truncating at 30,000 chars.
 */
export async function extractEntitiesAndRelationships(
  text: string,
  title: string,
  author?: string | null,
): Promise<ExtractionResult> {
  const MAX_SEGMENT_CHARS = 18_000;
  const SEGMENT_OVERLAP_CHARS = 1_500;

  if (text.length <= MAX_SEGMENT_CHARS) {
    return extractSingleSegment(text, title, author);
  }

  const segments: string[] = [];
  for (let start = 0; start < text.length; start += MAX_SEGMENT_CHARS - SEGMENT_OVERLAP_CHARS) {
    segments.push(text.slice(start, start + MAX_SEGMENT_CHARS));
    if (start + MAX_SEGMENT_CHARS >= text.length) break;
  }

  const results: ExtractionResult[] = new Array(segments.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < segments.length) {
      const idx = nextIdx++;
      try {
        results[idx] = await extractSingleSegment(segments[idx], title, author);
      } catch (err) {
        console.warn(`[KG Extraction] Segment ${idx + 1}/${segments.length} failed:`, err);
        results[idx] = { entities: [], relationships: [] };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(KG_EXTRACTION_CONCURRENCY, segments.length) }, () => worker()),
  );

  return mergeExtractionResults(results.filter(Boolean));
}
