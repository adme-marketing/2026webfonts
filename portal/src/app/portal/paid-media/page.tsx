import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requirePortalContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fetchMtdTotals, derive, sumTotals } from '@/lib/metrics';
import { fmtCurrency, fmtNumber, fmtPercent, fmtRoas, monthLabel, monthStart } from '@/lib/format';
import { Card, EmptyState, StatTile, tdCls, tdNumCls, thCls, thNumCls } from '@/components/ui';
import { PlatformSpendBars } from '@/components/PlatformSpendBars';
import { PLATFORM_LABELS, type CampaignMetric, type Highlight, type Platform } from '@/lib/types';

export const metadata = { title: 'Paid Media Performance' };
export const dynamic = 'force-dynamic';

export default async function PaidMediaPage({ searchParams }: { searchParams: Promise<{ platform?: string }> }) {
  const { client } = await requirePortalContext();
  const supabase = await createClient();

  const { data: section } = await supabase
    .from('client_sections')
    .select('enabled')
    .eq('client_id', client.id)
    .eq('section_key', 'paid_media')
    .maybeSingle();
  if (section && !section.enabled) redirect('/portal');

  const params = await searchParams;
  const allTotals = await fetchMtdTotals(supabase, client.id);
  const activePlatforms = allTotals.map((t) => t.platform);
  const selected = (activePlatforms.includes(params.platform as Platform) ? params.platform : 'all') as Platform | 'all';

  const totals = selected === 'all' ? sumTotals(allTotals) : derive(allTotals.find((t) => t.platform === selected)!);

  const [campaignsRes, highlightsRes] = await Promise.all([
    supabase
      .from('campaign_metrics')
      .select('*')
      .eq('client_id', client.id)
      .gte('period_start', monthStart())
      .order('revenue', { ascending: false }),
    supabase
      .from('highlights')
      .select('*')
      .eq('client_id', client.id)
      .eq('month', monthStart())
      .eq('kind', 'whats_working')
      .order('position'),
  ]);

  const campaignRows = ((campaignsRes.data ?? []) as CampaignMetric[]).filter(
    (c) => selected === 'all' || c.platform === selected,
  );
  const topCampaigns = campaignRows.filter((c) => c.kind === 'campaign').slice(0, 10);
  const topAds = campaignRows.filter((c) => c.kind === 'ad').slice(0, 10);
  const whatsWorking = (highlightsRes.data ?? []) as Highlight[];

  const tabs: { key: Platform | 'all'; label: string }[] = [
    { key: 'all', label: 'All platforms' },
    ...activePlatforms.map((p) => ({ key: p, label: PLATFORM_LABELS[p] })),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Paid Media Performance</h1>
        <p className="text-sm text-[var(--text-secondary)]">Month-to-date · {monthLabel()}</p>
      </div>

      {/* Platform toggles */}
      <div className="flex flex-wrap gap-1 rounded-lg border border-black/10 bg-white p-1">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.key === 'all' ? '/portal/paid-media' : `/portal/paid-media?platform=${t.key}`}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              selected === t.key ? 'bg-brand-600 text-white' : 'text-[var(--text-secondary)] hover:bg-black/5'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {allTotals.length === 0 ? (
        <EmptyState>No paid media data for this month yet. Your ADMe team updates this regularly.</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatTile label="Spend" value={fmtCurrency(totals.spend, client.currency)} />
            <StatTile label="Revenue" value={fmtCurrency(totals.revenue, client.currency)} />
            <StatTile label="ROAS" value={fmtRoas(totals.roas)} />
            <StatTile label="CPC" value={totals.cpc === null ? '—' : fmtCurrency(totals.cpc, client.currency)} />
            <StatTile label="CTR" value={fmtPercent(totals.ctr)} />
            <StatTile label="Impressions" value={fmtNumber(totals.impressions)} />
            <StatTile label="Clicks" value={fmtNumber(totals.clicks)} />
            <StatTile
              label={totals.leads > 0 ? 'Leads' : 'Conversions'}
              value={fmtNumber(totals.leads > 0 ? totals.leads : totals.conversions)}
            />
          </div>

          {selected === 'all' && allTotals.length > 1 && (
            <Card title="Spend by platform">
              <PlatformSpendBars rows={allTotals} currency={client.currency} />
            </Card>
          )}

          {whatsWorking.length > 0 && (
            <Card title="What’s working">
              <div className="grid gap-4 md:grid-cols-2">
                {whatsWorking.map((h) => (
                  <div key={h.id} className="rounded-lg border-l-4 border-brand-500 bg-brand-50 p-4">
                    <div className="text-sm font-semibold">{h.title}</div>
                    {h.body && <p className="mt-1 text-sm text-[var(--text-secondary)]">{h.body}</p>}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <CampaignTable title="Top-performing campaigns" rows={topCampaigns} currency={client.currency} />
          <CampaignTable title="Top-performing ads & creatives" rows={topAds} currency={client.currency} />
        </>
      )}
    </div>
  );
}

function CampaignTable({ title, rows, currency }: { title: string; rows: CampaignMetric[]; currency: string }) {
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <EmptyState>Nothing recorded for this period yet.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--gridline)]">
                <th className={thCls}>Name</th>
                <th className={thCls}>Platform</th>
                <th className={thNumCls}>Spend</th>
                <th className={thNumCls}>Revenue</th>
                <th className={thNumCls}>ROAS</th>
                <th className={thNumCls}>Clicks</th>
                <th className={thNumCls}>Conv.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const spend = Number(c.spend);
                const revenue = Number(c.revenue);
                return (
                  <tr key={c.id} className="border-b border-black/5 last:border-0">
                    <td className={tdCls}>
                      <span className="font-medium">{c.name}</span>
                      {c.notes && <div className="text-xs text-[var(--text-muted)]">{c.notes}</div>}
                    </td>
                    <td className={tdCls}>{PLATFORM_LABELS[c.platform]}</td>
                    <td className={tdNumCls}>{fmtCurrency(spend, currency)}</td>
                    <td className={tdNumCls}>{fmtCurrency(revenue, currency)}</td>
                    <td className={tdNumCls}>{fmtRoas(spend > 0 ? revenue / spend : null)}</td>
                    <td className={tdNumCls}>{fmtNumber(Number(c.clicks))}</td>
                    <td className={tdNumCls}>{fmtNumber(Number(c.conversions))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
