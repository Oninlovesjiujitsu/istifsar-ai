'use server';

/**
 * Server action to trigger Knowledge Graph entity extraction for a manuscript.
 * Can be triggered by the authoring Verified Historian or an Admin.
 */

import { createAdminClient } from '@/src/lib/supabase/admin';
import { createClient } from '@/src/lib/supabase/server';
import { extractEntitiesAndRelationshipsWindowed } from '@/src/lib/ai/kg/extractor';
import { linkToGraph, clearDocumentKG } from '@/src/lib/ai/kg/linker';
import { revalidatePath } from 'next/cache';

/**
 * Direct execution helper for KG extraction without auth checks (uses admin client).
 * Includes auto-retry loop while waiting for background chunk ingestion to finish.
 */
export async function processDocumentKGDirect(documentId: string): Promise<{
  entities: number;
  relationships: number;
}> {
  const adminDb = createAdminClient();

  // Fetch document with metadata
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: doc } = await (adminDb as any)
    .from('documents')
    .select('id, title, author_name, submitter_id, profiles!documents_submitter_id_fkey(display_name)')
    .eq('id', documentId)
    .single();

  if (!doc) throw new Error(`Document ${documentId} not found`);

  // Retry loop: wait up to 12s for background text chunking to complete if uploading fresh document
  let chunks: { id: string; chunk_index: number; content: string }[] | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: fetchedChunks } = await adminDb
      .from('document_chunks')
      .select('id, chunk_index, content')
      .eq('document_id', documentId)
      .order('chunk_index');

    if (fetchedChunks && fetchedChunks.length > 0) {
      chunks = fetchedChunks;
      break;
    }
    // Wait 2.5 seconds before next poll
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }

  if (!chunks || chunks.length === 0) {
    throw new Error(`No text chunks found for document ${documentId}. Ensure text ingestion finishes.`);
  }

  const authorName =
    (doc.author_name as string | null)?.replace(/[\r\n\t]+/g, ' ').trim() ||
    (doc.profiles as { display_name?: string } | null)?.display_name ||
    null;

  // Clear existing KG data for clean re-extraction
  await clearDocumentKG(adminDb, documentId);

  const chunkCandidates = chunks.map((c) => ({
    id: c.id,
    chunkIndex: c.chunk_index,
    content: c.content,
  }));

  // Extract entities and relationships across all chunk windows (no 30k truncation)
  const extraction = await extractEntitiesAndRelationshipsWindowed(
    chunkCandidates,
    doc.title,
    authorName,
  );

  // Link to graph (with deduplication and chunk-level mention linkage)
  const result = await linkToGraph(adminDb, documentId, extraction, chunkCandidates);
  return {
    entities: result.entitiesLinked,
    relationships: result.relationshipsCreated,
  };
}

export async function extractDocumentKG(documentId: string): Promise<{
  success: boolean;
  error?: string;
  entities?: number;
  relationships?: number;
}> {
  // Auth check
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const role = profile?.role;

  try {
    const adminDb = createAdminClient();

    // Fetch document submitter
    const { data: doc } = await adminDb
      .from('documents')
      .select('submitter_id')
      .eq('id', documentId)
      .single();

    if (!doc) return { success: false, error: 'Document not found' };

    // Authorization check: User must be author OR admin
    const isAuthor = doc.submitter_id === user.id;
    const isAdmin = role === 'admin';
    if (!isAuthor && !isAdmin) {
      return { success: false, error: 'Only the authoring historian or an admin can re-scan connections.' };
    }

    const result = await processDocumentKGDirect(documentId);

    revalidatePath(`/publications/${documentId}`);

    return {
      success: true,
      entities: result.entities,
      relationships: result.relationships,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[KG Extract] Error:', msg);
    return { success: false, error: msg };
  }
}
