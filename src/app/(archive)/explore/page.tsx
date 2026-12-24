import { createAdminClient } from '@/src/lib/supabase/admin';
import { createClient } from '@/src/lib/supabase/server';
import ExploreHero from '@/src/features/explore/components/ExploreHero';
import ContentionExplorer from '@/src/features/explore/components/ContentionExplorer';
import CommunityForumBoard, { ExtendedArchiveGap } from '@/src/features/explore/components/CommunityForumBoard';
import type { Metadata } from 'next';
import type { ContentionMeta } from '@/src/types/contention';

export const metadata: Metadata = {
  title: 'Explore — Istifsar Archive',
};

export default async function ExplorePage() {
  const adminSupabase = createAdminClient();
  const serverSupabase = await createClient();

  const [
    { data: { user } },
    { data: rawContentions },
    { data: rawInquiries },
    { count: publishedDocsCount },
    { count: openContentionsCount },
    { count: totalInquiriesCount },
  ] = await Promise.all([
    serverSupabase.auth.getUser(),
    adminSupabase
      .from('contentions')
      .select('id, title, description, topic, claims, status, document_ids, updated_at')
      .eq('status', 'open')
      .order('updated_at', { ascending: false })
      .limit(6),
    adminSupabase
      .from('archive_gaps')
      .select(`
        id,
        title,
        query_text,
        description,
        status,
        source_type,
        upvote_count,
        era,
        geography,
        subject,
        created_at,
        user_id,
        profiles!archive_gaps_user_id_fkey(username, display_name, avatar_url, role)
      `)
      .order('upvote_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(24),
    adminSupabase
      .from('documents')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'published'),
    adminSupabase
      .from('contentions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'open'),
    adminSupabase
      .from('archive_gaps')
      .select('id', { count: 'exact', head: true }),
  ]);

  // 1. Resolve contention documents & scholar metadata
  let resolvedContentions: ContentionMeta[] = [];

  if (rawContentions && rawContentions.length > 0) {
    const contentionDocIds = [...new Set(rawContentions.flatMap((c) => c.document_ids))];
    const { data: contentionDocs } = await adminSupabase
      .from('documents')
      .select('id, title, author_name, profiles!documents_submitter_id_fkey(username, display_name)')
      .in('id', contentionDocIds);

    const docTitleMap = new Map<string, string>();
    const docAuthorMap = new Map<string, { username: string; display_name: string }>();
    if (contentionDocs) {
      for (const doc of contentionDocs) {
        docTitleMap.set(doc.id, doc.title);
        const profile = doc.profiles as unknown as { username: string; display_name: string } | null;
        if (doc.author_name || profile) {
          docAuthorMap.set(doc.id, {
            username: profile?.username ?? '',
            display_name: doc.author_name ?? profile?.display_name ?? 'Unknown Scholar',
          });
        }
      }
    }

    resolvedContentions = rawContentions.map((c) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawClaims: any[] = Array.isArray(c.claims) ? (c.claims as any[]) : [];
      const claims = rawClaims
        .filter((cl) => typeof cl?.document_id === 'string' && typeof cl?.claim === 'string')
        .map((cl) => {
          const author = docAuthorMap.get(cl.document_id);
          const finalHistorianName = cl.historian_name ?? author?.display_name ?? 'Unknown Scholar';
          return {
            documentId: cl.document_id as string,
            documentTitle: docTitleMap.get(cl.document_id) ?? 'Unknown Document',
            scholarName: finalHistorianName,
            scholarUsername: author?.username ?? '',
            historianName: cl.historian_name ?? null,
            argumentHeadline: cl.argument_headline ?? cl.claim,
            claim: cl.claim as string,
            excerpt: typeof cl.excerpt === 'string' ? cl.excerpt : null,
          };
        });

      return {
        contentionId: c.id,
        title: c.title,
        description: c.description,
        topic: c.topic,
        claims,
        status: c.status as 'open' | 'resolved' | 'disputed',
        documentIds: c.document_ids,
        documentTitles: c.document_ids.map((id: string) => docTitleMap.get(id) ?? 'Unknown Document'),
        scholarNames: c.document_ids.map((id: string) => docAuthorMap.get(id)?.display_name ?? 'Unknown Scholar'),
        scholarUsernames: c.document_ids.map((id: string) => docAuthorMap.get(id)?.username ?? ''),
      };
    });
  }

  // 2. Fetch comment counts & user upvotes for inquiries in parallel
  const gapIds = (rawInquiries ?? []).map((item) => item.id);

  const [commentRowsRes, userUpvotesRes] = await Promise.all([
    gapIds.length > 0
      ? adminSupabase
          .from('archive_gap_comments')
          .select('gap_id')
          .in('gap_id', gapIds)
      : Promise.resolve({ data: [] as { gap_id: string }[] }),
    user && gapIds.length > 0
      ? adminSupabase
          .from('archive_gap_upvotes')
          .select('gap_id')
          .eq('user_id', user.id)
          .in('gap_id', gapIds)
      : Promise.resolve({ data: [] as { gap_id: string }[] }),
  ]);

  const commentCountMap = new Map<string, number>();
  for (const row of commentRowsRes.data ?? []) {
    commentCountMap.set(row.gap_id, (commentCountMap.get(row.gap_id) ?? 0) + 1);
  }

  const userUpvotedGapIds = new Set<string>(
    (userUpvotesRes.data ?? []).map((u) => u.gap_id)
  );

  const extendedInquiries: ExtendedArchiveGap[] = (rawInquiries || []).map((item) => {
    const profile = item.profiles as unknown as {
      username: string;
      display_name: string;
      avatar_url: string | null;
      role?: string;
    } | null;

    return {
      id: item.id,
      title: item.title,
      query_text: item.query_text,
      description: item.description,
      status: item.status || 'open',
      source_type: item.source_type || 'user_post',
      upvote_count: item.upvote_count || 0,
      comment_count: commentCountMap.get(item.id) ?? 0,
      era: item.era,
      geography: item.geography,
      subject: item.subject,
      created_at: item.created_at,
      user_id: item.user_id,
      author: profile
        ? {
            username: profile.username,
            display_name: profile.display_name,
            avatar_url: profile.avatar_url,
            role: profile.role,
          }
        : null,
      hasUpvoted: userUpvotedGapIds.has(item.id),
    };
  });

  return (
    <div className="min-h-full px-4 py-8 sm:px-6 lg:px-10 xl:px-12 relative max-w-6xl mx-auto">
      <ExploreHero
        stats={{
          sourcesCount: publishedDocsCount ?? 0,
          debatesCount: openContentionsCount ?? resolvedContentions.length,
          inquiriesCount: totalInquiriesCount ?? extendedInquiries.length,
        }}
      />

      <ContentionExplorer contentions={resolvedContentions} />

      <CommunityForumBoard
        inquiries={extendedInquiries}
        isAuthenticated={!!user}
      />
    </div>
  );
}
