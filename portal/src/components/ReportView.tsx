import { Card, EmptyState, StatTile, tdCls, tdNumCls, thCls, thNumCls } from '@/components/ui';
import { PlatformSpendBars } from '@/components/PlatformSpendBars';
import { fmtCurrency, fmtDate, fmtDateTime, fmtNumber, fmtPercent, fmtRoas } from '@/lib/format';
import { derive, sumTotals } from '@/lib/metrics';
import {
  PLATFORM_LABELS,
  type CampaignMetric,
  type Client,
  type Highlight,
  type PlatformTotals,
  type Report,
  type ScheduledPost,
} from '@/lib/types';

/** Everything a report render needs — fetched by the caller for the report period. */
export interface ReportData {
  client: Client;
  report: Report;
  totals: PlatformTotals[];
  campaigns: CampaignMetric[];
  highlights: Highlight[];
  posts: ScheduledPost[];
}

function Commentary({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{text}</p>;
}

export function ReportView({ data }: { data: ReportData }) {
  const { report, client } = data;
  const commentary = report.commentary ?? {};

  return (
    <div className="space-y-6">
      {report.widgets.map((w, i) => {
        const note = commentary[w.key];
        switch (w.key) {
          case 'report_header':
            return (
              <div key={i} className="rounded-xl bg-brand-950 p-8 text-white">
                <div className="text-xs font-semibold uppercase tracking-widest text-brand-300">ADMe Marketing</div>
                <h1 className="mt-2 text-2xl font-bold">{report.title}</h1>
                <p className="mt-1 text-sm text-brand-200">
                  {client.name} · {fmtDate(report.period_start)} – {fmtDate(report.period_end)}
                </p>
              </div>
            );
          case 'kpi_summary': {
            const total = sumTotals(data.totals);
            return (
              <div key={i}>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <StatTile label="Spend" value={fmtCurrency(total.spend, client.currency)} />
                  <StatTile label="Revenue" value={fmtCurrency(total.revenue, client.currency)} />
                  <StatTile label="ROAS" value={fmtRoas(total.roas)} />
                  <StatTile label="CTR" value={fmtPercent(total.ctr)} />
                </div>
                <Commentary text={note} />
              </div>
            );
          }
          case 'platform_breakdown':
            return (
              <Card key={i} title="Platform breakdown">
                {data.totals.length === 0 ? (
                  <EmptyState>No platform data in this period.</EmptyState>
                ) : (
                  <>
                    <PlatformSpendBars rows={data.totals} currency={client.currency} />
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-[var(--gridline)]">
                            <th className={thCls}>Platform</th>
                            <th className={thNumCls}>Spend</th>
                            <th className={thNumCls}>Revenue</th>
                            <th className={thNumCls}>ROAS</th>
                            <th className={thNumCls}>CPC</th>
                            <th className={thNumCls}>CTR</th>
                            <th className={thNumCls}>Conv.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.totals.map((t) => {
                            const d = derive(t);
                            return (
                              <tr key={t.platform} className="border-b border-black/5 last:border-0">
                                <td className={tdCls}>{PLATFORM_LABELS[t.platform]}</td>
                                <td className={tdNumCls}>{fmtCurrency(d.spend, client.currency)}</td>
                                <td className={tdNumCls}>{fmtCurrency(d.revenue, client.currency)}</td>
                                <td className={tdNumCls}>{fmtRoas(d.roas)}</td>
                                <td className={tdNumCls}>{d.cpc === null ? '—' : fmtCurrency(d.cpc, client.currency)}</td>
                                <td className={tdNumCls}>{fmtPercent(d.ctr)}</td>
                                <td className={tdNumCls}>{fmtNumber(d.conversions)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <Commentary text={note} />
                  </>
                )}
              </Card>
            );
          case 'top_campaigns':
          case 'top_ads': {
            const kind = w.key === 'top_ads' ? 'ad' : 'campaign';
            const rows = data.campaigns.filter((c) => c.kind === kind).slice(0, 10);
            return (
              <Card key={i} title={kind === 'ad' ? 'Top ads & creatives' : 'Top campaigns'}>
                {rows.length === 0 ? (
                  <EmptyState>No {kind} data recorded for this period.</EmptyState>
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
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((c) => (
                          <tr key={c.id} className="border-b border-black/5 last:border-0">
                            <td className={tdCls}>{c.name}</td>
                            <td className={tdCls}>{PLATFORM_LABELS[c.platform]}</td>
                            <td className={tdNumCls}>{fmtCurrency(Number(c.spend), client.currency)}</td>
                            <td className={tdNumCls}>{fmtCurrency(Number(c.revenue), client.currency)}</td>
                            <td className={tdNumCls}>
                              {fmtRoas(Number(c.spend) > 0 ? Number(c.revenue) / Number(c.spend) : null)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <Commentary text={note} />
              </Card>
            );
          }
          case 'whats_working': {
            const rows = data.highlights.filter((h) => h.kind === 'whats_working');
            return (
              <Card key={i} title="What’s working">
                {rows.length === 0 ? (
                  <EmptyState>No creative insights recorded for this period.</EmptyState>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {rows.map((h) => (
                      <div key={h.id} className="rounded-lg border-l-4 border-brand-500 bg-brand-50 p-4">
                        <div className="text-sm font-semibold">{h.title}</div>
                        {h.body && <p className="mt-1 text-sm text-[var(--text-secondary)]">{h.body}</p>}
                      </div>
                    ))}
                  </div>
                )}
                <Commentary text={note} />
              </Card>
            );
          }
          case 'highlights': {
            const rows = data.highlights.filter((h) => h.kind === 'highlight');
            return (
              <Card key={i} title="Highlights">
                {rows.length === 0 ? (
                  <EmptyState>No highlights recorded for this period.</EmptyState>
                ) : (
                  <ul className="space-y-3">
                    {rows.map((h) => (
                      <li key={h.id}>
                        <div className="text-sm font-semibold">{h.title}</div>
                        {h.body && <p className="text-sm text-[var(--text-secondary)]">{h.body}</p>}
                      </li>
                    ))}
                  </ul>
                )}
                <Commentary text={note} />
              </Card>
            );
          }
          case 'social_posts':
            return (
              <Card key={i} title="Social posts">
                {data.posts.length === 0 ? (
                  <EmptyState>No posts in this period.</EmptyState>
                ) : (
                  <ul className="divide-y divide-black/5">
                    {data.posts.map((p) => (
                      <li key={p.id} className="py-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                            {p.platform}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">{fmtDateTime(p.scheduled_at)}</span>
                        </div>
                        {p.caption && <p className="mt-1 text-sm text-[var(--text-secondary)]">{p.caption}</p>}
                      </li>
                    ))}
                  </ul>
                )}
                <Commentary text={note} />
              </Card>
            );
          case 'commentary':
            return (
              <Card key={i} title="Commentary from your ADMe team">
                {commentary.overall ? (
                  <p className="whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{commentary.overall}</p>
                ) : (
                  <EmptyState>No commentary added yet.</EmptyState>
                )}
              </Card>
            );
          default:
            return null;
        }
      })}
      <p className="pb-8 text-center text-xs text-[var(--text-muted)]">
        Prepared by ADMe Marketing · hello@adme-marketing.com
      </p>
    </div>
  );
}
