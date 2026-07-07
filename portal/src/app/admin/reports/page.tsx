import Link from 'next/link';
import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, EmptyState, btnPrimary, inputCls } from '@/components/ui';
import { fmtDate, monthStart, today } from '@/lib/format';
import { createReport } from '@/app/admin/actions';
import type { Client, Report, ReportTemplate } from '@/lib/types';

export const metadata = { title: 'Reports' };
export const dynamic = 'force-dynamic';

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireTeam();
  const { error } = await searchParams;
  const supabase = await createClient();

  const [reportsRes, clientsRes, templatesRes] = await Promise.all([
    supabase.from('reports').select('*').order('updated_at', { ascending: false }).limit(50),
    supabase.from('clients').select('id, name').eq('status', 'active').order('name'),
    supabase.from('report_templates').select('id, name, client_id').order('name'),
  ]);
  const reports = (reportsRes.data ?? []) as Report[];
  const clients = (clientsRes.data ?? []) as Pick<Client, 'id' | 'name'>[];
  const templates = (templatesRes.data ?? []) as Pick<ReportTemplate, 'id' | 'name' | 'client_id'>[];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Reports</h1>
      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <Card title="Create report">
        <form action={createReport} className="grid gap-3 md:grid-cols-5">
          <label className="block text-sm font-medium md:col-span-2">
            Client
            <select name="client_id" required className={`${inputCls} mt-1`}>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium md:col-span-2">
            Template
            <select name="template_id" className={`${inputCls} mt-1`}>
              <option value="">Blank report</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.client_id ? ' (client-specific)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium md:col-span-2">
            Title
            <input name="title" placeholder="e.g. June 2026 Paid Media Report" className={`${inputCls} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            From
            <input name="period_start" type="date" required defaultValue={monthStart()} className={`${inputCls} mt-1`} />
          </label>
          <label className="block text-sm font-medium">
            To
            <input name="period_end" type="date" required defaultValue={today()} className={`${inputCls} mt-1`} />
          </label>
          <div className="flex items-end">
            <button className={btnPrimary}>Create draft</button>
          </div>
        </form>
      </Card>

      <Card title="All reports">
        {reports.length === 0 ? (
          <EmptyState>No reports yet.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <Link href={`/admin/reports/${r.id}`} className="text-sm font-semibold text-brand-600 hover:underline">
                    {r.title}
                  </Link>
                  <div className="text-xs text-[var(--text-muted)]">
                    {clients.find((c) => c.id === r.client_id)?.name ?? '—'} · {fmtDate(r.period_start)} –{' '}
                    {fmtDate(r.period_end)}
                  </div>
                </div>
                <Badge tone={r.status === 'published' ? 'good' : 'neutral'}>{r.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
