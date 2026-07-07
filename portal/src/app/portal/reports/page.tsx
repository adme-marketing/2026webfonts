import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requirePortalContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fmtDate } from '@/lib/format';
import { Card, EmptyState } from '@/components/ui';
import type { Report } from '@/lib/types';

export const metadata = { title: 'Reports' };
export const dynamic = 'force-dynamic';

export default async function ClientReportsPage() {
  const { client } = await requirePortalContext();
  const supabase = await createClient();

  const { data: section } = await supabase
    .from('client_sections')
    .select('enabled')
    .eq('client_id', client.id)
    .eq('section_key', 'reports')
    .maybeSingle();
  if (section && !section.enabled) redirect('/portal');

  // RLS additionally restricts clients to published reports only.
  const { data } = await supabase
    .from('reports')
    .select('*')
    .eq('client_id', client.id)
    .eq('status', 'published')
    .order('period_start', { ascending: false });

  const reports = (data ?? []) as Report[];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Reports</h1>
      <Card>
        {reports.length === 0 ? (
          <EmptyState>No reports published yet — your first report will appear here.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <Link href={`/portal/reports/${r.id}`} className="text-sm font-semibold text-brand-600 hover:underline">
                    {r.title}
                  </Link>
                  <div className="text-xs text-[var(--text-muted)]">
                    {fmtDate(r.period_start)} – {fmtDate(r.period_end)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
