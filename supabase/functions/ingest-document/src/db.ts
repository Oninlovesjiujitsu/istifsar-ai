import { createClient } from 'npm:@supabase/supabase-js@2';

export type IngestionStage =
  | 'extracting'
  | 'chunking'
  | 'contextualizing'
  | 'embedding'
  | 'indexing_kg'
  | 'done'
  | 'failed';

export function createDbClient(url: string, key: string) {
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function setStage(
  db: ReturnType<typeof createClient>,
  docId: string,
  stage: IngestionStage,
): Promise<void> {
  const { error } = await db
    .from('documents')
    .update({ ingestion_stage: stage })
    .eq('id', docId);

  if (error) {
    console.warn(`[ingest-document] Failed to update ingestion_stage=${stage}:`, error.message);
  }
}

export async function setStatus(
  db: ReturnType<typeof createClient>,
  docId: string,
  status: 'processing' | 'done' | 'failed',
  errorMsg?: string,
  submitterId?: string,
  currentStatus?: string,
  stage?: IngestionStage,
) {
  console.log(
    `[ingest-document] setStatus: docId=${docId}, status=${status}, stage=${stage ?? 'unchanged'}`,
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updatePayload: Record<string, any> = {
    ingestion_status: status,
    ingestion_error: errorMsg ?? null,
  };

  if (stage) {
    updatePayload.ingestion_stage = stage;
  } else if (status === 'failed') {
    updatePayload.ingestion_stage = 'failed';
  }

  if (status === 'done' && submitterId && currentStatus === 'under_review') {
    try {
      const { data: profile, error: profErr } = await db
        .from('profiles')
        .select('role')
        .eq('id', submitterId)
        .single();

      if (profErr) {
        console.error('[ingest-document] profiles fetch error:', profErr);
      } else {
        const isVerified = profile?.role === 'verified_historian' || profile?.role === 'admin';
        if (isVerified) {
          updatePayload.status = 'published';
          updatePayload.published_at = new Date().toISOString();
          console.log(`[ingest-document] Auto-publishing document ${docId}`);
        }
      }
    } catch (err) {
      console.error('[ingest-document] Failed to check submitter role for auto-publish:', err);
    }
  }

  const { error: updateErr } = await db
    .from('documents')
    .update(updatePayload)
    .eq('id', docId);

  if (updateErr) {
    console.error('[ingest-document] Failed to update documents table:', updateErr.message);
  }
}
