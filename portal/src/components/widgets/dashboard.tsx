import Link from 'next/link';
import { Badge, Card, EmptyState, StatTile, tdCls, tdNumCls, thCls, thNumCls } from '@/components/ui';
import { PlatformSpendBars } from '@/components/PlatformSpendBars';
import { fmtCurrency, fmtDate, fmtDateTime, fmtRoas, monthLabel } from '@/lib/format';
import { sumTotals } from '@/lib/metrics';
import { widgetDef } from '@/lib/widgets/registry';
import {
  PLATFORM_LABELS,
  type CampaignMetric,
  type Client,
  type ClientRequest,
  type Highlight,
  type PlatformTotals,
  type ScheduledPost,
} from '@/lib/types';

/** Everything a dashboard render needs — fetched once by the page. */
export interface DashboardData {
  client: Client;
  totals: PlatformTotals[];
  requests: ClientRequest[];
  highlights: Highlight[];
  topCampaigns: CampaignMetric[];
  upcomingPosts: ScheduledPost[];
}

function RequestsSummaryWidget({ data }: { data: DashboardData }) {
  const open = data.requests.filter((r) => r.status.toLowerCase() !== 'done');
  return (
    <Card title="Requests & status">
      {open.length === 0 ? (
        <EmptyState>No open requests right now.</EmptyState>
      ) : (
        <ul className="divide-y divide-black/5">
          {open.slice(0, 6).map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <div className="text-sm font-medium">{r.title}</div>
                {r.due_date && <div className="text-xs text-[var(--text-muted)]">Due {fmtDate(r.due_date)}</div>}
              </div>
              <Badge tone={r.status.toLowerCase() === 'in progress' ? 'good' : 'neutral'}>{r.status}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function MtdSpendWidget({ data }: { data: DashboardData }) {
  const total = sumTotals(data.totals);
  return (
    <div className="space-y-4">
      <StatTile
        label={`Ad spend · ${monthLabel()} MTD`}
        value={fmtCurrency(total.spend, data.client.currency)}
        hint="across all platforms"
      />
      {data.totals.length > 1 && (
        <Card title="Spend by platform">
          <PlatformSpendBars rows={data.totals} currency={data.client.currency} />
        </Card>
      )}
    </div>
  );
}

function RoasWidget({ data }: { data: DashboardData }) {
  const total = sumTotals(data.totals);
  return (
    <StatTile
      label={`ROAS · ${monthLabel()} MTD`}
      value={fmtRoas(total.roas)}
      hint={total.revenue > 0 ? `${fmtCurrency(total.revenue, data.client.currency)} attributed revenue` : 'no revenue tracked yet'}
    />
  );
}

function HighlightsWidget({ data }: { data: DashboardData }) {
  const items = data.highlights.filter((h) => h.kind === 'highlight');
  return (
    <Card title="Key performance highlights">
      {items.length === 0 ? (
        <EmptyState>Highlights for this month are being prepared.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {items.map((h) => (
            <li key={h.id}>
              <div className="text-sm font-semibold">{h.title}</div>
              {h.body && <p className="text-sm text-[var(--text-secondary)]">{h.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function QuickLinksWidget({ data }: { data: DashboardData }) {
  const { meeting_booking_url, slack_channel_url } = data.client;
  return (
    <Card title="Quick links">
      <div className="flex flex-col gap-2">
        {meeting_booking_url ? (
          <a
            href={meeting_booking_url}
            target="_blank"
            rel="noreferrer"
            className="rounded-md bg-brand-600 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-brand-700"
          >
            Schedule a meeting
          </a>
        ) : (
          <a
            href="mailto:hello@adme-marketing.com?subject=Meeting%20request"
            className="rounded-md bg-brand-600 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-brand-700"
          >
            Request a meeting
          </a>
        )}
        {slack_channel_url ? (
          <a
            href={slack_channel_url}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-black/15 px-3 py-2 text-center text-sm font-medium hover:bg-black/5"
          >
            Join our Slack channel
          </a>
        ) : (
          <a
            href="mailto:hello@adme-marketing.com?subject=Slack%20channel%20access"
            className="rounded-md border border-black/15 px-3 py-2 text-center text-sm font-medium hover:bg-black/5"
          >
            Request Slack access
          </a>
        )}
      </div>
    </Card>
  );
}

function TopCampaignsWidget({ data }: { data: DashboardData }) {
  const rows = data.topCampaigns.filter((c) => c.kind === 'campaign').slice(0, 5);
  return (
    <Card title="Top-performing campaigns" action={<Link href="/portal/paid-media" className="text-xs font-medium text-brand-600 hover:underline">View all</Link>}>
      {rows.length === 0 ? (
        <EmptyState>No campaign data for this month yet.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--gridline)]">
                <th className={thCls}>Campaign</th>
                <th className={thNumCls}>Spend</th>
                <th className={thNumCls}>ROAS</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b border-black/5 last:border-0">
                  <td className={tdCls}>
                    <span className="font-medium">{c.name}</span>
                    <span className="ml-2 text-xs text-[var(--text-muted)]">{PLATFORM_LABELS[c.platform]}</span>
                  </td>
                  <td className={tdNumCls}>{fmtCurrency(Number(c.spend), data.client.currency)}</td>
                  <td className={tdNumCls}>{fmtRoas(Number(c.spend) > 0 ? Number(c.revenue) / Number(c.spend) : null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function UpcomingPostsWidget({ data }: { data: DashboardData }) {
  const rows = data.upcomingPosts.slice(0, 4);
  return (
    <Card
      title="Upcoming social posts"
      action={<Link href="/portal/social" className="text-xs font-medium text-brand-600 hover:underline">Open planner</Link>}
    >
      {rows.length === 0 ? (
        <EmptyState>No posts scheduled.</EmptyState>
      ) : (
        <ul className="divide-y divide-black/5">
          {rows.map((p) => (
            <li key={p.id} className="py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">{p.platform}</span>
                <span className="text-xs text-[var(--text-muted)]">{fmtDateTime(p.scheduled_at)}</span>
              </div>
              {p.caption && <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">{p.caption}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ComingSoonWidget({ widgetKey }: { widgetKey: string }) {
  const def = widgetDef(widgetKey);
  return (
    <Card title={def?.name ?? widgetKey}>
      <EmptyState>{def?.description} Coming soon.</EmptyState>
    </Card>
  );
}

/** widget_key → component. Add new widgets here + in the registry. */
export function DashboardWidget({ widgetKey, data }: { widgetKey: string; data: DashboardData }) {
  switch (widgetKey) {
    case 'requests_summary':
      return <RequestsSummaryWidget data={data} />;
    case 'mtd_spend':
      return <MtdSpendWidget data={data} />;
    case 'roas':
      return <RoasWidget data={data} />;
    case 'highlights':
      return <HighlightsWidget data={data} />;
    case 'quick_links':
      return <QuickLinksWidget data={data} />;
    case 'top_campaigns':
      return <TopCampaignsWidget data={data} />;
    case 'upcoming_posts':
      return <UpcomingPostsWidget data={data} />;
    default:
      return <ComingSoonWidget widgetKey={widgetKey} />;
  }
}
