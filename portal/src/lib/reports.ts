import type { ReportData } from '@/components/ReportView';
import { fetchPeriodTotals } from '@/lib/metrics';
import type { CampaignMetric, Client, Highlight, Report, ScheduledPost } from '@/lib/types';

interface AnySupabase {
  // Minimal structural type shared by the anon (RLS) and service-role clients.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any;
}

/** Fetch all data a report's widgets need for its period. RLS applies for non-admin clients. */
export async function loadReportData(supabase: AnySupabase, report: Report, client: Client): Promise<ReportData> {
  const [totals, campaigns, highlights, posts] = await Promise.all([
    fetchPeriodTotals(supabase as never, client.id, report.period_start, report.period_end),
    supabase
      .from('campaign_metrics')
      .select('*')
      .eq('client_id', client.id)
      .lte('period_start', report.period_end)
      .gte('period_end', report.period_start)
      .order('revenue', { ascending: false }) as PromiseLike<{ data: CampaignMetric[] | null }>,
    supabase
      .from('highlights')
      .select('*')
      .eq('client_id', client.id)
      .gte('month', report.period_start.slice(0, 8) + '01')
      .lte('month', report.period_end)
      .order('position') as PromiseLike<{ data: Highlight[] | null }>,
    supabase
      .from('scheduled_posts')
      .select('*')
      .eq('client_id', client.id)
      .gte('scheduled_at', `${report.period_start}T00:00:00Z`)
      .lte('scheduled_at', `${report.period_end}T23:59:59Z`)
      .order('scheduled_at') as PromiseLike<{ data: ScheduledPost[] | null }>,
  ]);

  return {
    client,
    report,
    totals,
    campaigns: (campaigns as { data: CampaignMetric[] | null }).data ?? [],
    highlights: (highlights as { data: Highlight[] | null }).data ?? [],
    posts: (posts as { data: ScheduledPost[] | null }).data ?? [],
  };
}
