/**
 * KG Graph Linker
 *
 * Persists extracted entities and relationships into the knowledge graph,
 * deduplicating entities in-memory per document and across documents via:
 *   1. Case-insensitive exact name match (indexed)
 *   2. Alias match (GIN-indexed)
 *   3. Embedding similarity (HNSW-backed find_kg_entities_by_embedding RPC)
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { embedChunks } from '@/src/lib/ingestion/embedder';
import {
  prepareChunks,
  matchMentionToChunk,
  type ChunkCandidate,
} from './chunkMatcher';
import type {
  ExtractedEntity,
  ExtractionResult,
} from './extractor';

const ENTITY_SIMILARITY_THRESHOLD = 0.85;
const RESOLVE_CONCURRENCY = 5;

type UniqueEntity = {
  key: string;
  name: string;
  type: ExtractedEntity['type'];
  aliases: string[];
};

function entityKeyOf(name: string, type: string): string {
  return `${type}::${name.trim().toLowerCase()}`;
}

/**
 * Persist extracted entities and relationships into the KG tables.
 * Deduplicates entities in-memory first, batch-embeds unique names once,
 * resolves with bounded concurrency, and bulk-inserts mentions & edges.
 */
export async function linkToGraph(
  db: SupabaseClient,
  documentId: string,
  extraction: ExtractionResult,
  chunks?: ChunkCandidate[],
): Promise<{ entitiesLinked: number; relationshipsCreated: number }> {
  const { entities, relationships } = extraction;
  if (entities.length === 0) return { entitiesLinked: 0, relationshipsCreated: 0 };

  let chunkCandidates = chunks;
  if (!chunkCandidates) {
    const { data: fetchedChunks } = await db
      .from('document_chunks')
      .select('id, chunk_index, content')
      .eq('document_id', documentId)
      .order('chunk_index');
    chunkCandidates = (fetchedChunks ?? []).map(
      (c: { id: string; chunk_index: number; content: string }) => ({
        id: c.id,
        chunkIndex: c.chunk_index,
        content: c.content,
      }),
    );
  }
  const preparedChunks = prepareChunks(chunkCandidates);

  // Step 1: Pre-deduplicate entities within the document before embedding
  const uniqueByKey = new Map<string, { name: string; type: ExtractedEntity['type']; aliases: Set<string> }>();
  const nameLowerToKey = new Map<string, string>();

  for (const ent of entities) {
    const key = entityKeyOf(ent.name, ent.type);
    nameLowerToKey.set(ent.name.trim().toLowerCase(), key);
    let entry = uniqueByKey.get(key);
    if (!entry) {
      entry = { name: ent.name.trim(), type: ent.type, aliases: new Set<string>() };
      uniqueByKey.set(key, entry);
    }
    for (const a of ent.aliases) {
      if (a.trim() && a.trim().toLowerCase() !== entry.name.toLowerCase()) {
        entry.aliases.add(a.trim());
      }
    }
  }

  const uniqueEntities: UniqueEntity[] = [...uniqueByKey.entries()].map(([key, v]) => ({
    key,
    name: v.name,
    type: v.type,
    aliases: [...v.aliases],
  }));

  // Step 2: Embed all unique entity names in one batched call
  const entityEmbeddings = await embedChunks(
    uniqueEntities.map((e, i) => ({ chunkIndex: i, content: e.name })),
    'RETRIEVAL_DOCUMENT',
  );

  // Step 3: Resolve unique entities in parallel batches
  const keyToEntityId = new Map<string, string>();
  let nextIdx = 0;

  async function resolveWorker() {
    while (nextIdx < uniqueEntities.length) {
      const idx = nextIdx++;
      const ent = uniqueEntities[idx];
      const vec = entityEmbeddings[idx].vector;
      try {
        const resolvedId = await resolveEntity(db, ent, vec);
        keyToEntityId.set(ent.key, resolvedId);
      } catch (err) {
        console.warn(`[KG Linker] Failed to resolve entity "${ent.name}":`, err);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(RESOLVE_CONCURRENCY, uniqueEntities.length) }, () => resolveWorker()),
  );

  // Step 4: Match mentions to chunks & bulk-insert deduplicated mentions
  const mentionRows: Array<{
    entity_id: string;
    document_id: string;
    chunk_id: string | null;
    excerpt: string | null;
    confidence: number;
  }> = [];
  const seenMention = new Set<string>();

  for (const ent of entities) {
    const key = entityKeyOf(ent.name, ent.type);
    const entityId = keyToEntityId.get(key);
    if (!entityId) continue;

    const chunkId =
      ent.chunkId ?? matchMentionToChunk(preparedChunks, ent.excerpt, ent.name).chunkId;
    const sig = `${entityId}::${chunkId ?? ent.excerpt.slice(0, 60)}`;
    if (seenMention.has(sig)) continue;
    seenMention.add(sig);

    mentionRows.push({
      entity_id: entityId,
      document_id: documentId,
      chunk_id: chunkId,
      excerpt: ent.excerpt || null,
      confidence: ent.confidence,
    });
  }

  for (let i = 0; i < mentionRows.length; i += 200) {
    const batch = mentionRows.slice(i, i + 200);
    const { error } = await db.from('kg_entity_mentions').insert(batch);
    if (error) {
      for (const row of batch) {
        await db.from('kg_entity_mentions').insert(row);
      }
    }
  }

  // Step 5: Deduplicate & bulk-upsert relationships
  const relByEdge = new Map<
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

  for (const rel of relationships) {
    const srcKey = nameLowerToKey.get(rel.sourceEntity.trim().toLowerCase());
    const tgtKey = nameLowerToKey.get(rel.targetEntity.trim().toLowerCase());
    if (!srcKey || !tgtKey) continue;

    const sourceId = keyToEntityId.get(srcKey);
    const targetId = keyToEntityId.get(tgtKey);
    if (!sourceId || !targetId || sourceId === targetId) continue;

    const edgeKey = `${sourceId}::${targetId}::${rel.type}`;
    const existing = relByEdge.get(edgeKey);
    if (!existing || rel.weight > existing.weight) {
      relByEdge.set(edgeKey, {
        source_entity_id: sourceId,
        target_entity_id: targetId,
        relationship_type: rel.type,
        document_id: documentId,
        weight: rel.weight,
        evidence_excerpt: rel.evidence || null,
      });
    }
  }

  const relRows = [...relByEdge.values()];
  let relationshipsCreated = 0;
  for (let i = 0; i < relRows.length; i += 200) {
    const batch = relRows.slice(i, i + 200);
    const { error } = await db.from('kg_relationships').upsert(batch, {
      onConflict: 'source_entity_id,target_entity_id,relationship_type,document_id',
      ignoreDuplicates: true,
    });
    if (!error) relationshipsCreated += batch.length;
  }

  return { entitiesLinked: keyToEntityId.size, relationshipsCreated };
}

async function resolveEntity(
  db: SupabaseClient,
  entity: UniqueEntity,
  embeddingVector: string,
): Promise<string> {
  const name = entity.name;

  // 1. Case-insensitive exact match
  const { data: exactMatch } = await db
    .from('kg_entities')
    .select('id, aliases')
    .ilike('name', name)
    .eq('entity_type', entity.type)
    .limit(1)
    .maybeSingle();

  if (exactMatch) {
    if (entity.aliases.length > 0) {
      await mergeAliases(db, exactMatch.id, (exactMatch.aliases as string[]) ?? [], entity.aliases);
    }
    return exactMatch.id;
  }

  // 2. Alias match (GIN-indexed)
  const { data: aliasMatch } = await db
    .from('kg_entities')
    .select('id, aliases')
    .eq('entity_type', entity.type)
    .contains('aliases', [name])
    .limit(1)
    .maybeSingle();

  if (aliasMatch) {
    if (entity.aliases.length > 0) {
      await mergeAliases(db, aliasMatch.id, (aliasMatch.aliases as string[]) ?? [], entity.aliases);
    }
    return aliasMatch.id;
  }

  // 3. Embedding similarity match (HNSW-backed)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: similarEntities } = await (db as any).rpc(
    'find_kg_entities_by_embedding',
    {
      query_vector: embeddingVector,
      match_count: 3,
      min_similarity: ENTITY_SIMILARITY_THRESHOLD,
    },
  );

  if (similarEntities && similarEntities.length > 0) {
    const sameType = (
      similarEntities as Array<{
        entity_id: string;
        entity_name: string;
        entity_type: string;
        similarity: number;
      }>
    ).find((e) => e.entity_type === entity.type);

    if (sameType) {
      const { data: existing } = await db
        .from('kg_entities')
        .select('aliases')
        .eq('id', sameType.entity_id)
        .maybeSingle();
      if (existing) {
        await mergeAliases(db, sameType.entity_id, (existing.aliases as string[]) ?? [], [
          name,
          ...entity.aliases,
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
      aliases: entity.aliases,
      embedding: embeddingVector,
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
  db: SupabaseClient,
  entityId: string,
  existingAliases: string[],
  newAliases: string[],
): Promise<void> {
  const existing = new Set<string>(existingAliases);
  const before = existing.size;
  for (const alias of newAliases) {
    if (alias.trim()) existing.add(alias.trim());
  }
  if (existing.size > before) {
    await db
      .from('kg_entities')
      .update({ aliases: [...existing] })
      .eq('id', entityId);
  }
}

/**
 * Remove all KG data for a document (for re-ingestion).
 */
export async function clearDocumentKG(
  db: SupabaseClient,
  documentId: string,
): Promise<void> {
  await db.from('kg_relationships').delete().eq('document_id', documentId);
  await db.from('kg_entity_mentions').delete().eq('document_id', documentId);
}
