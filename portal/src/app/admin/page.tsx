import Link from 'next/link';
import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fetchMtdTotals, sumTotals } from '@/lib/metrics';
import { fmtCurrency, monthLabel } from '@/lib/format';
import { Badge, Card, EmptyState, StatTile, tdCls, tdNumCls, thCls, thNumCls } from '@/components/ui';
import { PLATFORM_LABELS, type Client, type Platform } from '@/lib/types';

export const metadata = { title: 'Team overview' };
export const dynamic = 'force-dynamic';

const SPEND_COLUMNS: Platform[] = ['meta', 'google', 'tiktok', 'pinterest', 'takealot'];

export default async function AdminOverview() {
  await requireTeam();
  const supabase = await createClient();

  const { data: clientsData } = await supabase.from('clients').select('*').eq('status', 'active').order('name');
  const clients = (clientsData ?? []) as Client[];

  const { data: budgetsData } = await supabase.from('client_budgets').select('client_id, platform, monthly_budget');
  const budgets = (budgetsData ?? []) as { client_id: string; platform: Platform; monthly_budget: number }[];

  const rows = await Promise.all(
    clients.map(async (client) => {
      const totals = await fetchMtdTotals(supabase, client.id);
      const totalBudget = budgets
        .filter((b) => b.client_id === client.id)
        .reduce((s, b) => s + Number(b.monthly_budget), 0);
      return { client, totals, total: sumTotals(totals), totalBudget };
    }),
  );

  const grandTotal = rows.reduce((s, r) => s + r.total.spend, 0);
  // Pace check: flag clients >20% off the linear month pace of their budget.
  const dayOfMonth = new Date().getDate();
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const paceFactor = dayOfMonth / daysInMonth;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold">All clients · MTD platform spend</h1>
          <p className="text-sm text-[var(--text-secondary)]">{monthLabel()}</p>
        </div>
        <Link href="/admin/clients" className="text-sm font-medium text-brand-600 hover:underline">
          Manage clients →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatTile label="Total MTD spend" value={fmtCurrency(grandTotal)} hint="all clients" />
        <StatTile label="Active clients" value={String(clients.length)} />
        <StatTile
          label="Month pace"
          value={`${Math.round(paceFactor * 100)}%`}
          hint={`day ${dayOfMonth} of ${daysInMonth}`}
        />
      </div>

      <Card title="Spend per client">
        {rows.length === 0 ? (
          <EmptyState>
            No clients yet. <Link href="/admin/clients" className="text-brand-600 underline">Create your first client</Link>.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--gridline)]">
                  <th className={thCls}>Client</th>
                  {SPEND_COLUMNS.map((p) => (
                    <th key={p} className={thNumCls}>
                      {PLATFORM_LABELS[p].replace(' Ads', '')}
                    </th>
                  ))}
                  <th className={thNumCls}>Total MTD</th>
                  <th className={thCls}>Pacing</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ client, totals, total, totalBudget }) => {
                  const expected = totalBudget * paceFactor;
                  let pace: { label: string; tone: 'neutral' | 'good' | 'warn' } = { label: 'no budget', tone: 'neutral' };
                  if (totalBudget > 0) {
                    if (expected > 0 && total.spend > expected * 1.2) pace = { label: 'overspend', tone: 'warn' };
                    else if (expected > 0 && total.spend < expected * 0.8) pace = { label: 'underspend', tone: 'warn' };
                    else pace = { label: 'on pace', tone: 'good' };
                  }
                  return (
                    <tr key={client.id} className="border-b border-black/5 last:border-0">
                      <td className={tdCls}>
                        <Link href={`/admin/clients/${client.id}`} className="font-medium text-brand-600 hover:underline">
                          {client.name}
                        </Link>
                      </td>
                      {SPEND_COLUMNS.map((p) => {
                        const t = totals.find((x) => x.platform === p);
                        return (
                          <td key={p} className={tdNumCls}>
                            {t ? fmtCurrency(t.spend, client.currency) : '—'}
                          </td>
                        );
                      })}
                      <td className={`${tdNumCls} font-semibold`}>{fmtCurrency(total.spend, client.currency)}</td>
                      <td className={tdCls}>
                        <Badge tone={pace.tone}>{pace.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
