import { authGuard } from '@/src/lib/supabase/authGuard';
import { createClient } from '@/src/lib/supabase/server';
import ChatInterface from '@/src/features/chat/components/ChatInterface';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'New Inquiry — Istifsar AI' };

export default async function NewConversationPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string }>;
}) {
  await authGuard({ requireAuth: true });

  const resolvedParams = searchParams ? await searchParams : {};
  const initialQuery = typeof resolvedParams?.q === 'string' ? resolvedParams.q : undefined;

  const supabase = await createClient();
  const { data: tags } = await supabase
    .from('tags')
    .select('id, name')
    .order('name');

  const topics = (tags ?? []).map((t) => ({ id: t.id, name: t.name }));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ChatInterface
        conversationId={null}
        initialMessages={[]}
        topics={topics}
        initialQuery={initialQuery}
      />
    </div>
  );
}
