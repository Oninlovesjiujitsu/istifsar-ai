/**
 * scripts/repair-kg-chunk-links.ts
 *
 * Repairs existing `kg_entity_mentions` rows where `chunk_id IS NULL` by
 * deterministically matching each mention's `excerpt` (and entity name)
 * against `document_chunks.content` within the same `document_id`.
 *
 * Usage:
 *   npx tsx scripts/repair-kg-chunk-links.ts --dry-run
 *   npx tsx scripts/repair-kg-chunk-links.ts
 */

import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import {
  prepareChunks,
  matchMentionToChunk,
  type MatchMethod,
} from '../src/lib/ai/kg/chunkMatcher';

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("bb'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

loadEnv();

const DRY_RUN = process.argv.includes('--dry-run');

async function fetchAllPaginated<T>(
  queryBuilder: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 1000,
): Promise<T[]> {
  const all: T[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await queryBuilder(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
    process.exit(1);
  }

  const db = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`Repair KG chunk links (dryRun=${DRY_RUN})...`);

  type MentionRow = {
    id: string;
    document_id: string;
    excerpt: string | null;
    kg_entities: { name: string } | { name: string }[] | null;
  };

  const nullMentions = await fetchAllPaginated<MentionRow>((from, to) =>
    db
      .from('kg_entity_mentions')
      .select('id, document_id, excerpt, kg_entities(name)')
      .is('chunk_id', null)
      .order('id')
      .range(from, to),
  );

  console.log(`Found ${nullMentions.length} kg_entity_mentions with chunk_id IS NULL.`);
  if (nullMentions.length === 0) return;

  // Group mentions by document_id
  const byDoc = new Map<string, MentionRow[]>();
  for (const m of nullMentions) {
    const list = byDoc.get(m.document_id) ?? [];
    list.push(m);
    byDoc.set(m.document_id, list);
  }

  const stats: Record<MatchMethod, number> = {
    exact_raw: 0,
    exact_norm: 0,
    anchor_slice: 0,
    token_overlap: 0,
    entity_name: 0,
    unmatched: 0,
  };

  let updatedCount = 0;
  let updateErrors = 0;

  for (const [docId, mentions] of byDoc.entries()) {
    const chunks = await fetchAllPaginated<{ id: string; chunk_index: number; content: string }>((from, to) =>
      db
        .from('document_chunks')
        .select('id, chunk_index, content')
        .eq('document_id', docId)
        .order('chunk_index')
        .range(from, to),
    );

    const prepared = prepareChunks(
      chunks.map((c) => ({ id: c.id, chunkIndex: c.chunk_index, content: c.content })),
    );

    const updates: Array<{ id: string; chunkId: string }> = [];

    for (const m of mentions) {
      const entityRef = m.kg_entities;
      const entityName = Array.isArray(entityRef)
        ? (entityRef[0]?.name ?? null)
        : (entityRef?.name ?? null);
      const res = matchMentionToChunk(prepared, m.excerpt, entityName);
      stats[res.method]++;
      if (res.chunkId) {
        updates.push({ id: m.id, chunkId: res.chunkId });
      }
    }

    if (!DRY_RUN && updates.length > 0) {
      // Update in parallel batches of 25
      for (let i = 0; i < updates.length; i += 25) {
        const batch = updates.slice(i, i + 25);
        const results = await Promise.all(
          batch.map((u) =>
            db.from('kg_entity_mentions').update({ chunk_id: u.chunkId }).eq('id', u.id),
          ),
        );
        for (const r of results) {
          if (r.error) {
            updateErrors++;
            console.error('Update error:', r.error.message);
          } else {
            updatedCount++;
          }
        }
      }
    }
  }

  const matchedTotal = nullMentions.length - stats.unmatched;
  const pct = ((matchedTotal / nullMentions.length) * 100).toFixed(1);
  console.log('\nMatch summary:', stats);
  console.log(`Matched: ${matchedTotal} / ${nullMentions.length} (${pct}%)`);
  if (!DRY_RUN) {
    console.log(`Updated rows: ${updatedCount}, errors: ${updateErrors}`);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
