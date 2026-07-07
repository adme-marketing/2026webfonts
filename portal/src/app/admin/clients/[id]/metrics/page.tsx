import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, EmptyState, btnGhost, btnPrimary, inputCls, tdCls, tdNumCls, thCls, thNumCls } from '@/components/ui';
import { fmtCurrency, fmtDate, fmtDateTime, monthStart, today } from '@/lib/format';
import {
  addCampaignMetric,
  addClientRequest,
  addHighlight,
  addScheduledPost,
  deleteCampaignMetric,
  deleteClientRequest,
  deleteDailyMetrics,
  deleteHighlight,
  deleteScheduledPost,
  upsertDailyMetrics,
} from '@/app/admin/actions';
import {
  PLATFORMS,
  PLATFORM_LABELS,
  type CampaignMetric,
  type Client,
  type ClientRequest,
  type Highlight,
  type MetricsDaily,
  type ScheduledPost,
} from '@/lib/types';

export const metadata = { title: 'Manual metrics' };
export const dynamic = 'force-dynamic';

function DeleteButton({
  action,
  id,
  clientId,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  clientId: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="client_id" value={clientId} />
      <button className="text-xs text-red-600 hover:underline">Delete</button>
    </form>
  );
}

function PlatformSelect({ name = 'platform' }: { name?: string }) {
  return (
    <select name={name} className={inputCls}>
      {PLATFORMS.map((p) => (
        <option key={p} value={p}>
          {PLATFORM_LABELS[p]}
        </option>
      ))}
    </select>
  );
}

export default async function ManualMetricsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireTeam();
  const { id } = await params;
  const supabase = await createClient();

  const { data: clientData } = await supabase.from('clients').select('*').eq('id', id).maybeSingle();
  if (!clientData) notFound();
  const client = clientData as Client;

  const [metricsRes, campaignsRes, highlightsRes, requestsRes, postsRes] = await Promise.all([
    supabase.from('metrics_daily').select('*').eq('client_id', id).gte('date', monthStart()).order('date', { ascending: false }),
    supabase.from('campaign_metrics').select('*').eq('client_id', id).order('period_start', { ascending: false }).limit(30),
    supabase.from('highlights').select('*').eq('client_id', id).order('month', { ascending: false }).limit(30),
    supabase.from('client_requests').select('*').eq('client_id', id).order('updated_at', { ascending: false }).limit(30),
    supabase.from('scheduled_posts').select('*').eq('client_id', id).order('scheduled_at', { ascending: false }).limit(30),
  ]);

  const metrics = (metricsRes.data ?? []) as MetricsDaily[];
  const campaigns = (campaignsRes.data ?? []) as CampaignMetric[];
  const highlights = (highlightsRes.data ?? []) as Highlight[];
  const requests = (requestsRes.data ?? []) as ClientRequest[];
  const posts = (postsRes.data ?? []) as ScheduledPost[];

  const thisMonth = today().slice(0, 7);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">{client.name} · manual data entry</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Phase 2 workflow: the team keys in metrics until platform APIs take over. API-synced rows will use the same
          tables, so nothing here changes later.
        </p>
      </div>

      {/* Daily platform metrics */}
      <Card title="Daily platform metrics">
        <form action={upsertDailyMetrics} className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-9">
          <input type="hidden" name="client_id" value={client.id} />
          <PlatformSelect />
          <input name="date" type="date" required defaultValue={today()} className={inputCls} />
          <input name="spend" type="number" step="0.01" min="0" placeholder="Spend" className={inputCls} />
          <input name="revenue" type="number" step="0.01" min="0" placeholder="Revenue" className={inputCls} />
          <input name="impressions" type="number" min="0" placeholder="Impr." className={inputCls} />
          <input name="clicks" type="number" min="0" placeholder="Clicks" className={inputCls} />
          <input name="conversions" type="number" step="0.01" min="0" placeholder="Conv." className={inputCls} />
          <input name="leads" type="number" step="0.01" min="0" placeholder="Leads" className={inputCls} />
          <button className={btnPrimary}>Save day</button>
        </form>
        <p className="mb-3 text-xs text-[var(--text-muted)]">
          Saving the same platform + date again overwrites that day (upsert). Tip: enter month-to-date totals as a
          single day if you don&apos;t track daily.
        </p>
        {metrics.length === 0 ? (
          <EmptyState>No entries for this month yet.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--gridline)]">
                  <th className={thCls}>Date</th>
                  <th className={thCls}>Platform</th>
                  <th className={thNumCls}>Spend</th>
                  <th className={thNumCls}>Revenue</th>
                  <th className={thNumCls}>Impr.</th>
                  <th className={thNumCls}>Clicks</th>
                  <th className={thNumCls}>Conv.</th>
                  <th className={thNumCls}>Leads</th>
                  <th className={thCls}>Source</th>
                  <th className={thCls} />
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.id} className="border-b border-black/5 last:border-0">
                    <td className={tdCls}>{fmtDate(m.date)}</td>
                    <td className={tdCls}>{PLATFORM_LABELS[m.platform]}</td>
                    <td className={tdNumCls}>{fmtCurrency(Number(m.spend), client.currency)}</td>
                    <td className={tdNumCls}>{fmtCurrency(Number(m.revenue), client.currency)}</td>
                    <td className={tdNumCls}>{Number(m.impressions).toLocaleString()}</td>
                    <td className={tdNumCls}>{Number(m.clicks).toLocaleString()}</td>
                    <td className={tdNumCls}>{Number(m.conversions).toLocaleString()}</td>
                    <td className={tdNumCls}>{Number(m.leads).toLocaleString()}</td>
                    <td className={tdCls}>{m.source}</td>
                    <td className={tdCls}>
                      <DeleteButton action={deleteDailyMetrics} id={m.id} clientId={client.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Campaigns / ads */}
      <Card title="Top campaigns & ads">
        <form action={addCampaignMetric} className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">
          <input type="hidden" name="client_id" value={client.id} />
          <input name="name" required placeholder="Campaign / ad name" className={`${inputCls} col-span-2`} />
          <PlatformSelect />
          <select name="kind" className={inputCls}>
            <option value="campaign">Campaign</option>
            <option value="ad">Ad / creative</option>
          </select>
          <input name="period_start" type="date" required defaultValue={monthStart()} className={inputCls} />
          <input name="period_end" type="date" required defaultValue={today()} className={inputCls} />
          <input name="spend" type="number" step="0.01" min="0" placeholder="Spend" className={inputCls} />
          <input name="revenue" type="number" step="0.01" min="0" placeholder="Revenue" className={inputCls} />
          <input name="clicks" type="number" min="0" placeholder="Clicks" className={inputCls} />
          <input name="conversions" type="number" step="0.01" min="0" placeholder="Conv." className={inputCls} />
          <input name="notes" placeholder="Insight note (optional)" className={`${inputCls} col-span-2`} />
          <button className={btnPrimary}>Add</button>
        </form>
        {campaigns.length === 0 ? (
          <EmptyState>No campaigns recorded.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {campaigns.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <div className="text-sm">
                  <span className="font-medium">{c.name}</span>{' '}
                  <span className="text-xs text-[var(--text-muted)]">
                    {c.kind} · {PLATFORM_LABELS[c.platform]} · {fmtDate(c.period_start)}–{fmtDate(c.period_end)} ·{' '}
                    {fmtCurrency(Number(c.spend), client.currency)} → {fmtCurrency(Number(c.revenue), client.currency)}
                  </span>
                </div>
                <DeleteButton action={deleteCampaignMetric} id={c.id} clientId={client.id} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Highlights */}
        <Card title="Highlights & “What’s working”">
          <form action={addHighlight} className="mb-4 space-y-2">
            <input type="hidden" name="client_id" value={client.id} />
            <div className="flex gap-2">
              <input name="month" type="month" required defaultValue={thisMonth} className={inputCls} />
              <select name="kind" className={inputCls}>
                <option value="highlight">Highlight</option>
                <option value="whats_working">What’s working</option>
              </select>
            </div>
            <input name="title" required placeholder="Title" className={inputCls} />
            <textarea name="body" rows={2} placeholder="Detail (optional)" className={inputCls} />
            <button className={btnPrimary}>Add</button>
          </form>
          {highlights.length === 0 ? (
            <EmptyState>No highlights recorded.</EmptyState>
          ) : (
            <ul className="divide-y divide-black/5">
              {highlights.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="text-sm">
                    <span className="font-medium">{h.title}</span>{' '}
                    <span className="text-xs text-[var(--text-muted)]">
                      {h.kind === 'whats_working' ? 'what’s working' : 'highlight'} · {h.month.slice(0, 7)}
                    </span>
                  </div>
                  <DeleteButton action={deleteHighlight} id={h.id} clientId={client.id} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Requests */}
        <Card title="Client requests (Notion sync in Phase 4)">
          <form action={addClientRequest} className="mb-4 space-y-2">
            <input type="hidden" name="client_id" value={client.id} />
            <input name="title" required placeholder="Request title" className={inputCls} />
            <div className="flex gap-2">
              <select name="status" className={inputCls}>
                <option value="open">Open</option>
                <option value="in progress">In progress</option>
                <option value="waiting on client">Waiting on client</option>
                <option value="done">Done</option>
              </select>
              <input name="due_date" type="date" className={inputCls} />
              <button className={btnPrimary}>Add</button>
            </div>
          </form>
          {requests.length === 0 ? (
            <EmptyState>No requests recorded.</EmptyState>
          ) : (
            <ul className="divide-y divide-black/5">
              {requests.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="text-sm">
                    <span className="font-medium">{r.title}</span>{' '}
                    <span className="text-xs text-[var(--text-muted)]">
                      {r.status}
                      {r.due_date ? ` · due ${fmtDate(r.due_date)}` : ''} · {r.source}
                    </span>
                  </div>
                  <DeleteButton action={deleteClientRequest} id={r.id} clientId={client.id} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Scheduled posts */}
      <Card title="Scheduled social posts (Rella sync in Phase 4)">
        <form action={addScheduledPost} className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-5">
          <input type="hidden" name="client_id" value={client.id} />
          <input name="platform" required placeholder="Platform (e.g. Instagram)" className={inputCls} />
          <input name="scheduled_at" type="datetime-local" required className={inputCls} />
          <select name="status" className={inputCls}>
            <option value="scheduled">Scheduled</option>
            <option value="needs_approval">Needs approval</option>
            <option value="approved">Approved</option>
            <option value="published">Published</option>
          </select>
          <input name="media_url" type="url" placeholder="Media URL (optional)" className={inputCls} />
          <button className={btnPrimary}>Add</button>
          <textarea name="caption" rows={2} placeholder="Caption" className={`${inputCls} col-span-2 md:col-span-5`} />
        </form>
        {posts.length === 0 ? (
          <EmptyState>No posts recorded.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {posts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                <div className="text-sm">
                  <span className="font-medium">{p.platform}</span>{' '}
                  <span className="text-xs text-[var(--text-muted)]">
                    {fmtDateTime(p.scheduled_at)} · {p.status} · {p.source}
                  </span>
                  {p.caption && <div className="line-clamp-1 text-xs text-[var(--text-secondary)]">{p.caption}</div>}
                </div>
                <DeleteButton action={deleteScheduledPost} id={p.id} clientId={client.id} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="text-xs text-[var(--text-muted)]">
        <a href={`/admin/clients/${client.id}`} className={btnGhost}>
          ← Back to client settings
        </a>
      </p>
    </div>
  );
}
