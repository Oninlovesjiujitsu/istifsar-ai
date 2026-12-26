import { createClient } from 'npm:@supabase/supabase-js@2';
import { embedBatch } from './embeddings.ts';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')!;
const GEMINI_FLASH_MODEL = 'gemini-2.5-flash';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const KG_WINDOW_CHUNKS = 4;
const KG_WINDOW_STRIDE = 3; // 1-chunk overlap captures cross-chunk relationships
const KG_CONCURRENCY = 3;
const RESOLVE_CONCURRENCY = 5;
const ENTITY_SIMILARITY_THRESHOLD = 0.85;

// ─── Auto-tagging ─────────────────────────────────────────────────────────────

export async function autoTag(
  db: ReturnType<typeof createClient>,
  docId: string,
  text: string,
): Promise<string[]> {
  const snippet = text.replace(/<!--\s*page:\d+\s*-->/gi, '').slice(0, 6000);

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
                text: `Extract historical entities from this document text. Return ONLY a JSON array of tag name strings (no explanation, no nesting). Include historical eras, geographic locations, historical figures, and significant events. Maximum 15 tags. Text:\n\n${snippet}`,
              },
            ],
          },
        ],
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
      }),
      signal: AbortSignal.timeout(15_000),
    },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini auto-tag error ${res.status}: ${body}`);
  }

  const geminiResponse = (await res.json()) as {
    candidates?: Array<{ content: { parts: Array<{ text: string }> } }>;
  };

  const parts = geminiResponse.candidates?.[0]?.content?.parts ?? [];
  const rawText = parts.map((p) => p.text).join('').trim() || '[]';
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();

  let tagNames: string[];
  try {
    tagNames = JSON.parse(cleaned);
    if (!Array.isArray(tagNames)) tagNames = [];
  } catch {
    console.warn('[ingest-document] autoTag: failed to parse tag JSON:', cleaned);
    return [];
  }

  const applied: string[] = [];
  for (const rawName of tagNames.slice(0, 15)) {
    if (typeof rawName !== 'string' || !rawName.trim()) continue;

    const tagName = rawName.trim();
    const slug = tagName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!slug) continue;

    await db.from('tags').upsert({ name: tagName, slug }, { onConflict: 'name', ignoreDuplicates: true });

    const { data: tag } = await db.from('tags').select('id').eq('name', tagName).single();
    if (!tag?.id) continue;

    await db.from('document_tags').upsert(
      { document_id: docId, tag_id: tag.id },
      { onConflict: 'document_id,tag_id', ignoreDuplicates: true },
    );
    applied.push(tagName);
  }

  return applied;
}

// ─── Deterministic Chunk Matcher (mirrors src/lib/ai/kg/chunkMatcher.ts) ──────

type PreparedChunk = {
  id: string;
  raw: string;
  norm: string;
  tokens: Set<string>;
};

function normalizeText(text: string): string {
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

function prepareWindowChunks(chunks: Array<{ id: string; content: string }>): PreparedChunk[] {
  return chunks.map((c) => {
    const norm = normalizeText(c.content);
    return { id: c.id, raw: c.content, norm, tokens: new Set(extractTokens(norm)) };
  });
}

function matchMentionToWindowChunk(
  prepared: PreparedChunk[],
  excerpt: string,
  entityName: string,
): string | null {
  if (prepared.length === 0) return null;
  if (prepared.length === 1) return prepared[0].id;

  const rawExcerpt = excerpt.trim();
  const normExcerpt = normalizeText(rawExcerpt);

  if (rawExcerpt.length >= 12) {
    for (const c of prepared) {
      if (c.raw.includes(rawExcerpt)) return c.id;
    }
  }
  if (normExcerpt.length >= 12) {
    for (const c of prepared) {
      if (c.norm.includes(normExcerpt)) return c.id;
    }
  }
  if (normExcerpt.length >= 40) {
    const anchors = [
      normExcerpt.slice(0, 50),
      normExcerpt.slice(-50),
    ].filter((a) => a.length >= 25);
    for (const anchor of anchors) {
      for (const c of prepared) {
        if (c.norm.includes(anchor)) return c.id;
      }
    }
  }

  const excerptTokens = [...new Set(extractTokens(normExcerpt))];
  if (excerptTokens.length >= 3) {
    let bestId: string | null = null;
    let bestRatio = 0;
    let bestHits = 0;
    for (const c of prepared) {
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
    if (bestId && bestHits >= 3 && bestRatio >= 0.5) return bestId;
  }

  const normName = normalizeText(entityName.replace(/^claim:\s*/i, ''));
  if (normName.length >= 3) {
    for (const c of prepared) {
      if (c.norm.includes(normName)) return c.id;
    }
  }

  return prepared[0].id;
}

// ─── Knowledge Graph extraction (Windowed + Parallel + Batched Resolution) ────

type KGEntity = {
  name: string;
  type: string;
  aliases: string[];
  excerpt: string;
  confidence: number;
};

type KGRelationship = {
  sourceEntity: string;
  targetEntity: string;
  type: string;
  evidence: string;
  weight: number;
};

type MergedEntity = {
  key: string;
  name: string;
  type: string;
  aliases: Set<string>;
};

type PendingMention = {
  entityKey: string;
  chunkId: string | null;
  excerpt: string | null;
  confidence: number;
};

type PendingRelationship = {
  sourceKey: string;
  targetKey: string;
  type: string;
  evidence: string | null;
  weight: number;
};

const KG_EXTRACTION_PROMPT = `You are a knowledge graph extraction assistant specialized in historiography.
Given a scholarly document excerpt, extract structured entities and relationships.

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
7. Weight: 1.0 for explicitly stated relationships, 0.7 for implied, 0.5 for inferred
8. Properly escape any double quotes and newlines inside JSON strings.
Respond strictly according to the requested JSON schema.`;

const VALID_ENTITY_TYPES = new Set([
  'HISTORIAN', 'EVENT', 'DATE', 'LOCATION', 'CLAIM', 'SOURCE_REFERENCE', 'CONCEPT',
]);
const VALID_REL_TYPES = new Set([
  'ARGUES', 'CONTRADICTS', 'OCCURRED_AT', 'PARTICIPATED_IN',
  'CITES', 'SUPPORTS', 'AUTHORED', 'ABOUT', 'OCCURRED_DURING', 'RELATED_TO',
]);

function entityKeyOf(name: string, type: string): string {
  return `${type}::${name.trim().toLowerCase()}`;
}

async function extractWindowKG(
  windowChunks: Array<{ id: string; content: string }>,
  title: string,
  author: string | null,
): Promise<{ entities: KGEntity[]; relationships: KGRelationship[] }> {
  const combinedText = windowChunks.map((c) => c.content).join('\n\n---\n\n');
  const userPrompt = [
    `Document Title: "${title}"`,
    author ? `Author/Historian: ${author}` : null,
    `\n--- DOCUMENT EXCERPT ---\n${combinedText}\n--- END DOCUMENT EXCERPT ---`,
    `\nExtract all entities and relationships from this excerpt.`,
  ].filter(Boolean).join('\n');

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 1500 * Math.pow(2, attempt - 1)));
    }

    try {
      const res = await fetch(
        `${GEMINI_API_BASE}/models/${GEMINI_FLASH_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: KG_EXTRACTION_PROMPT + '\n\n' + userPrompt }] }],
            safetySettings: [
              { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
              { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              maxOutputTokens: 8192,
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  entities: {
                    type: 'ARRAY',
                    items: {
                      type: 'OBJECT',
                      properties: {
                        name: { type: 'STRING' },
                        type: { type: 'STRING' },
                        aliases: { type: 'ARRAY', items: { type: 'STRING' } },
                        excerpt: { type: 'STRING' },
                        confidence: { type: 'NUMBER' },
                      },
                      required: ['name', 'type', 'aliases', 'excerpt', 'confidence'],
                    },
                  },
                  relationships: {
                    type: 'ARRAY',
                    items: {
                      type: 'OBJECT',
                      properties: {
                        sourceEntity: { type: 'STRING' },
                        targetEntity: { type: 'STRING' },
                        type: { type: 'STRING' },
                        evidence: { type: 'STRING' },
                        weight: { type: 'NUMBER' },
                      },
                      required: ['sourceEntity', 'targetEntity', 'type', 'evidence', 'weight'],
                    },
                  },
                },
                required: ['entities', 'relationships'],
              },
            },
          }),
          signal: AbortSignal.timeout(45_000),
        },
      );

      if (!res.ok) {
        if (res.status !== 429 && res.status < 500) return { entities: [], relationships: [] };
        continue;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const geminiResult = (await res.json()) as any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const parts = geminiResult.candidates?.[0]?.content?.parts ?? [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawText = parts.map((p: any) => p.text).join('').trim() || '{}';

      let cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
      cleaned = cleaned
        .replace(/"type":\s*([A-Z_]+)(?=[,\s\n\}])/g, '"type": "$1"')
        .replace(/,\s*([\}\]])/g, '$1');

      const parsed = JSON.parse(cleaned) as {
        entities?: KGEntity[];
        relationships?: KGRelationship[];
      };

      const entities = (parsed.entities ?? [])
        .map((e) => ({ ...e, name: (e.name ?? '').trim(), type: (e.type || '').toUpperCase() }))
        .filter((e) => e.name.length > 0 && VALID_ENTITY_TYPES.has(e.type));

      const entityNameSet = new Set(entities.map((e) => e.name.toLowerCase()));
      const relationships = (parsed.relationships ?? [])
        .map((r) => ({
          ...r,
          sourceEntity: (r.sourceEntity ?? '').trim(),
          targetEntity: (r.targetEntity ?? '').trim(),
          type: (r.type || '').toUpperCase(),
        }))
        .filter(
          (r) =>
            r.sourceEntity.length > 0 &&
            r.targetEntity.length > 0 &&
            VALID_REL_TYPES.has(r.type) &&
            entityNameSet.has(r.sourceEntity.toLowerCase()) &&
            entityNameSet.has(r.targetEntity.toLowerCase()),
        );

      return { entities, relationships };
    } catch {
      // Retry on transient error / malformed JSON
    }
  }

  return { entities: [], relationships: [] };
}

export async function extractAndLinkKG(
  db: ReturnType<typeof createClient>,
  docId: string,
  chunks: Array<{ id: string; content: string }>,
  title: string,
  author: string | null,
): Promise<{ entitiesLinked: number; relationshipsCreated: number }> {
  if (chunks.length === 0) return { entitiesLinked: 0, relationshipsCreated: 0 };

  await db.from('kg_relationships').delete().eq('document_id', docId);
  await db.from('kg_entity_mentions').delete().eq('document_id', docId);

  // Build overlapping chunk windows (4 chunks/window, stride 3)
  const windows: Array<Array<{ id: string; content: string }>> = [];
  for (let i = 0; i < chunks.length; i += KG_WINDOW_STRIDE) {
    const win = chunks.slice(i, i + KG_WINDOW_CHUNKS);
    if (win.length > 0) windows.push(win);
    if (i + KG_WINDOW_CHUNKS >= chunks.length) break;
  }

  // Extract windows with bounded concurrency
  const windowOutputs: Array<{
    windowChunks: Array<{ id: string; content: string }>;
    entities: KGEntity[];
    relationships: KGRelationship[];
  }> = new Array(windows.length);

  let nextWindow = 0;
  async function extractWorker() {
    while (nextWindow < windows.length) {
      const idx = nextWindow++;
      const win = windows[idx];
      const extracted = await extractWindowKG(win, title, author);
      windowOutputs[idx] = { windowChunks: win, ...extracted };
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(KG_CONCURRENCY, windows.length) }, () => extractWorker()),
  );

  // In-document pre-deduplication across all windows
  const mergedEntities = new Map<string, MergedEntity>();
  const pendingMentions: PendingMention[] = [];
  const pendingRels: PendingRelationship[] = [];
  const mentionDedup = new Set<string>();

  for (const out of windowOutputs) {
    if (!out || out.entities.length === 0) continue;

    const prepared = prepareWindowChunks(out.windowChunks);
    const localNameToKey = new Map<string, string>();

    for (const ent of out.entities) {
      const key = entityKeyOf(ent.name, ent.type);
      localNameToKey.set(ent.name.toLowerCase(), key);

      let entry = mergedEntities.get(key);
      if (!entry) {
        entry = { key, name: ent.name, type: ent.type, aliases: new Set<string>() };
        mergedEntities.set(key, entry);
      }
      for (const a of ent.aliases ?? []) {
        if (typeof a === 'string' && a.trim() && a.trim().toLowerCase() !== entry.name.toLowerCase()) {
          entry.aliases.add(a.trim());
        }
      }

      const matchedChunkId = matchMentionToWindowChunk(prepared, ent.excerpt ?? '', ent.name);
      const mentionSig = `${key}::${matchedChunkId ?? 'null'}`;
      if (!mentionDedup.has(mentionSig)) {
        mentionDedup.add(mentionSig);
        pendingMentions.push({
          entityKey: key,
          chunkId: matchedChunkId,
          excerpt: (ent.excerpt ?? '').slice(0, 200) || null,
          confidence:
            typeof ent.confidence === 'number'
              ? Math.max(0, Math.min(1, ent.confidence))
              : 0.8,
        });
      }
    }

    for (const rel of out.relationships) {
      const sourceKey = localNameToKey.get(rel.sourceEntity.toLowerCase());
      const targetKey = localNameToKey.get(rel.targetEntity.toLowerCase());
      if (!sourceKey || !targetKey || sourceKey === targetKey) continue;

      pendingRels.push({
        sourceKey,
        targetKey,
        type: rel.type,
        evidence: (rel.evidence ?? '').slice(0, 200) || null,
        weight: typeof rel.weight === 'number' ? Math.max(0, Math.min(1, rel.weight)) : 0.7,
      });
    }
  }

  const uniqueEntities = [...mergedEntities.values()];
  if (uniqueEntities.length === 0) {
    return { entitiesLinked: 0, relationshipsCreated: 0 };
  }

  // Single batched embedding call for all unique entities in this document
  const entityVectors = await embedBatch(uniqueEntities.map((e) => e.name), {
    taskType: 'RETRIEVAL_DOCUMENT',
  });

  // Resolve entities against kg_entities with bounded concurrency
  const keyToEntityId = new Map<string, string>();
  let nextEnt = 0;

  async function resolveWorker() {
    while (nextEnt < uniqueEntities.length) {
      const idx = nextEnt++;
      const ent = uniqueEntities[idx];
      const vecStr = `[${entityVectors[idx].join(',')}]`;
      try {
        const id = await resolveKGEntity(db, ent, vecStr);
        keyToEntityId.set(ent.key, id);
      } catch (err) {
        console.warn(`[ingest-document] Failed to resolve KG entity "${ent.name}":`, err);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(RESOLVE_CONCURRENCY, uniqueEntities.length) }, () => resolveWorker()),
  );

  // Bulk insert mentions (deduplicated by resolved entity_id + chunk_id)
  const mentionRows: Array<{
    entity_id: string;
    document_id: string;
    chunk_id: string | null;
    excerpt: string | null;
    confidence: number;
  }> = [];
  const finalMentionDedup = new Set<string>();

  for (const m of pendingMentions) {
    const entityId = keyToEntityId.get(m.entityKey);
    if (!entityId) continue;
    const sig = `${entityId}::${m.chunkId ?? 'null'}`;
    if (finalMentionDedup.has(sig)) continue;
    finalMentionDedup.add(sig);
    mentionRows.push({
      entity_id: entityId,
      document_id: docId,
      chunk_id: m.chunkId,
      excerpt: m.excerpt,
      confidence: m.confidence,
    });
  }

  for (let i = 0; i < mentionRows.length; i += 200) {
    const batch = mentionRows.slice(i, i + 200);
    const { error } = await db.from('kg_entity_mentions').insert(batch);
    if (error) {
      // Fallback row-by-row if a race condition hits unique chunk constraint
      for (const row of batch) {
        await db.from('kg_entity_mentions').insert(row);
      }
    }
  }

  // Bulk upsert relationships (deduplicated by edge key)
  const relMap = new Map<
    string,
    {
      source_entity_id: string;
      target_entity_id: string;
      relationship_type: string;
      document_id: string;
      weight: number;
      evidence_excerpt: string | null;
    }
  >();

  for (const r of pendingRels) {
    const sourceId = keyToEntityId.get(r.sourceKey);
    const targetId = keyToEntityId.get(r.targetKey);
    if (!sourceId || !targetId || sourceId === targetId) continue;
    const edgeKey = `${sourceId}::${targetId}::${r.type}`;
    const existing = relMap.get(edgeKey);
    if (!existing || r.weight > existing.weight) {
      relMap.set(edgeKey, {
        source_entity_id: sourceId,
        target_entity_id: targetId,
        relationship_type: r.type,
        document_id: docId,
        weight: r.weight,
        evidence_excerpt: r.evidence,
      });
    }
  }

  const relRows = [...relMap.values()];
  let relationshipsCreated = 0;
  for (let i = 0; i < relRows.length; i += 200) {
    const batch = relRows.slice(i, i + 200);
    const { error } = await db.from('kg_relationships').upsert(batch, {
      onConflict: 'source_entity_id,target_entity_id,relationship_type,document_id',
      ignoreDuplicates: true,
    });
    if (!error) relationshipsCreated += batch.length;
  }

  console.log(
    `[ingest-document] KG Windowed Indexing Complete: ${windows.length} windows (${chunks.length} chunks) | ${keyToEntityId.size} entities | ${mentionRows.length} mentions | ${relationshipsCreated} relationships`,
  );

  return { entitiesLinked: keyToEntityId.size, relationshipsCreated };
}

async function resolveKGEntity(
  db: ReturnType<typeof createClient>,
  entity: MergedEntity,
  vectorStr: string,
): Promise<string> {
  const name = entity.name.trim();
  const aliasList = [...entity.aliases];

  // 1. Exact case-insensitive match
  const { data: exactMatch } = await db
    .from('kg_entities')
    .select('id, aliases')
    .ilike('name', name)
    .eq('entity_type', entity.type)
    .limit(1)
    .maybeSingle();

  if (exactMatch) {
    if (aliasList.length > 0) {
      await mergeAliases(db, exactMatch.id, (exactMatch.aliases as string[]) ?? [], aliasList);
    }
    return exactMatch.id;
  }

  // 2. Alias match (backed by GIN index kg_entities_aliases_gin_idx)
  const { data: aliasMatch } = await db
    .from('kg_entities')
    .select('id, aliases')
    .eq('entity_type', entity.type)
    .contains('aliases', [name])
    .limit(1)
    .maybeSingle();

  if (aliasMatch) {
    if (aliasList.length > 0) {
      await mergeAliases(db, aliasMatch.id, (aliasMatch.aliases as string[]) ?? [], aliasList);
    }
    return aliasMatch.id;
  }

  // 3. Embedding similarity match via HNSW-backed RPC
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: similar } = await (db as any).rpc('find_kg_entities_by_embedding', {
    query_vector: vectorStr,
    match_count: 3,
    min_similarity: ENTITY_SIMILARITY_THRESHOLD,
  });

  if (similar && similar.length > 0) {
    const sameType = (similar as Array<{ entity_id: string; entity_type: string }>).find(
      (e) => e.entity_type === entity.type,
    );
    if (sameType) {
      const { data: existing } = await db
        .from('kg_entities')
        .select('aliases')
        .eq('id', sameType.entity_id)
        .maybeSingle();
      if (existing) {
        await mergeAliases(db, sameType.entity_id, (existing.aliases as string[]) ?? [], [
          name,
          ...aliasList,
        ]);
      }
      return sameType.entity_id;
    }
  }

  // 4. Create new entity
  const { data: newEntity, error } = await db
    .from('kg_entities')
    .insert({
      name,
      entity_type: entity.type,
      aliases: aliasList,
      embedding: vectorStr,
      metadata: {},
    })
    .select('id')
    .single();

  if (error || !newEntity) {
    throw new Error(`Failed to create KG entity "${name}": ${error?.message}`);
  }

  return newEntity.id;
}

async function mergeAliases(
  db: ReturnType<typeof createClient>,
  entityId: string,
  existingAliases: string[],
  newAliases: string[],
): Promise<void> {
  const merged = new Set<string>(existingAliases);
  const before = merged.size;
  for (const a of newAliases) {
    const clean = a.trim();
    if (clean) merged.add(clean);
  }
  if (merged.size > before) {
    await db.from('kg_entities').update({ aliases: [...merged] }).eq('id', entityId);
  }
}
