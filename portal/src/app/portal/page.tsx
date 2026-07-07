import { requirePortalContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fetchMtdTotals } from '@/lib/metrics';
import { monthStart, today, monthLabel } from '@/lib/format';
import { DASHBOARD_WIDGETS } from '@/lib/widgets/registry';
import { DashboardWidget, type DashboardData } from '@/components/widgets/dashboard';
import type { CampaignMetric, ClientRequest, ClientWidget, Highlight, ScheduledPost } from '@/lib/types';

export const metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

export default async function ClientDashboard() {
  const { client } = await requirePortalContext();
  const supabase = await createClient();

  const [widgetRows, totals, requests, highlights, campaigns, posts] = await Promise.all([
    supabase.from('client_widgets').select('*').eq('client_id', client.id),
    fetchMtdTotals(supabase, client.id),
    supabase.from('client_requests').select('*').eq('client_id', client.id).order('updated_at', { ascending: false }).limit(12),
    supabase.from('highlights').select('*').eq('client_id', client.id).eq('month', monthStart()).order('position'),
    supabase
      .from('campaign_metrics')
      .select('*')
      .eq('client_id', client.id)
      .gte('period_start', monthStart())
      .order('revenue', { ascending: false })
      .limit(10),
    supabase
      .from('scheduled_posts')
      .select('*')
      .eq('client_id', client.id)
      .gte('scheduled_at', new Date().toISOString())
      .order('scheduled_at')
      .limit(6),
  ]);

  // Resolve enabled widgets: explicit rows win; registry defaults fill gaps.
  const rows = (widgetRows.data ?? []) as ClientWidget[];
  const enabledWidgets = DASHBOARD_WIDGETS.filter((def) => {
    const row = rows.find((r) => r.widget_key === def.key);
    return row ? row.enabled : def.defaultEnabled;
  }).sort((a, b) => {
    const pa = rows.find((r) => r.widget_key === a.key)?.position ?? 99;
    const pb = rows.find((r) => r.widget_key === b.key)?.position ?? 99;
    return pa - pb;
  });

  const data: DashboardData = {
    client,
    totals,
    requests: (requests.data ?? []) as ClientRequest[],
    highlights: (highlights.data ?? []) as Highlight[],
    topCampaigns: (campaigns.data ?? []) as CampaignMetric[],
    upcomingPosts: (posts.data ?? []) as ScheduledPost[],
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold">Welcome back</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {client.name} · {monthLabel()} · data as of {today()}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {enabledWidgets.map((w) => (
          <div key={w.key} className={w.key === 'top_campaigns' ? 'md:col-span-2' : undefined}>
            <DashboardWidget widgetKey={w.key} data={data} />
          </div>
        ))}
      </div>
    </div>
  );
}
