import type { DerivedTotals, PlatformTotals } from '@/lib/types';

export function derive(t: PlatformTotals): DerivedTotals {
  return {
    ...t,
    roas: t.spend > 0 ? t.revenue / t.spend : null,
    cpc: t.clicks > 0 ? t.spend / t.clicks : null,
    ctr: t.impressions > 0 ? t.clicks / t.impressions : null,
  };
}

export function sumTotals(rows: PlatformTotals[]): DerivedTotals {
  const total = rows.reduce(
    (acc, r) => ({
      platform: 'other' as const,
      spend: acc.spend + Number(r.spend),
      revenue: acc.revenue + Number(r.revenue),
      impressions: acc.impressions + Number(r.impressions),
      clicks: acc.clicks + Number(r.clicks),
      conversions: acc.conversions + Number(r.conversions),
      leads: acc.leads + Number(r.leads),
    }),
    { platform: 'other' as const, spend: 0, revenue: 0, impressions: 0, clicks: 0, conversions: 0, leads: 0 },
  );
  return derive(total);
}

interface MetricsQueryClient {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, v: string) => {
        gte: (col: string, v: string) => {
          lte: (col: string, v: string) => PromiseLike<{ data: unknown }>;
        };
      };
    };
  };
}

/** Per-platform totals for an arbitrary date range (report periods). RLS applies. */
export async function fetchPeriodTotals(
  supabase: MetricsQueryClient,
  clientId: string,
  start: string,
  end: string,
): Promise<PlatformTotals[]> {
  const { data } = await supabase
    .from('metrics_daily')
    .select('platform, spend, revenue, impressions, clicks, conversions, leads')
    .eq('client_id', clientId)
    .gte('date', start)
    .lte('date', end);

  const byPlatform = new Map<string, PlatformTotals>();
  for (const row of (data as PlatformTotals[] | null) ?? []) {
    const acc = byPlatform.get(row.platform) ?? {
      platform: row.platform,
      spend: 0,
      revenue: 0,
      impressions: 0,
      clicks: 0,
      conversions: 0,
      leads: 0,
    };
    acc.spend += Number(row.spend);
    acc.revenue += Number(row.revenue);
    acc.impressions += Number(row.impressions);
    acc.clicks += Number(row.clicks);
    acc.conversions += Number(row.conversions);
    acc.leads += Number(row.leads);
    byPlatform.set(row.platform, acc);
  }
  return [...byPlatform.values()].sort((a, b) => b.spend - a.spend);
}

/**
 * MTD totals per platform for a client. Runs under the caller's Supabase
 * client, so RLS decides what is visible.
 */
export async function fetchMtdTotals(
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> },
  clientId: string,
): Promise<PlatformTotals[]> {
  const { data } = await supabase.rpc('mtd_platform_totals', { target_client: clientId });
  return ((data as PlatformTotals[]) ?? []).map((r) => ({
    ...r,
    spend: Number(r.spend),
    revenue: Number(r.revenue),
    impressions: Number(r.impressions),
    clicks: Number(r.clicks),
    conversions: Number(r.conversions),
    leads: Number(r.leads),
  }));
}
