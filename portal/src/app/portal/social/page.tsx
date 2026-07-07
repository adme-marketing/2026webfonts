import { redirect } from 'next/navigation';
import { requirePortalContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fmtDateTime } from '@/lib/format';
import { Badge, Card, EmptyState } from '@/components/ui';
import type { ScheduledPost } from '@/lib/types';

export const metadata = { title: 'Social Media Planner' };
export const dynamic = 'force-dynamic';

export default async function SocialPlannerPage() {
  const { client } = await requirePortalContext();
  const supabase = await createClient();

  // Optional section: default OFF unless explicitly enabled for this client.
  const { data: section } = await supabase
    .from('client_sections')
    .select('enabled')
    .eq('client_id', client.id)
    .eq('section_key', 'social_planner')
    .maybeSingle();
  if (!section?.enabled) redirect('/portal');

  const { data } = await supabase
    .from('scheduled_posts')
    .select('*')
    .eq('client_id', client.id)
    .gte('scheduled_at', new Date(Date.now() - 7 * 86400_000).toISOString())
    .order('scheduled_at');

  const posts = (data ?? []) as ScheduledPost[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Social Media Planner</h1>
        <p className="text-sm text-[var(--text-secondary)]">Upcoming scheduled content for {client.name}</p>
      </div>

      {posts.length === 0 ? (
        <EmptyState>No scheduled posts right now. New content lands here as soon as it&apos;s planned.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {posts.map((p) => (
            <Card key={p.id}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {p.platform}
                </span>
                <Badge tone={p.status === 'approved' ? 'good' : p.status === 'needs_approval' ? 'warn' : 'neutral'}>
                  {p.status.replace('_', ' ')}
                </Badge>
              </div>
              <div className="mt-2 text-sm font-semibold">{fmtDateTime(p.scheduled_at)}</div>
              {p.media_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.media_url}
                  alt="Post media preview"
                  className="mt-3 aspect-square w-full rounded-lg border border-black/10 object-cover"
                />
              )}
              {p.caption && (
                <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{p.caption}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
