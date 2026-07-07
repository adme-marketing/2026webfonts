import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getMetricsProvider } from '@/lib/integrations';
import { NotConfiguredError } from '@/lib/integrations/types';
import { syncClientRequests } from '@/lib/integrations/notion';
import { syncScheduledPosts } from '@/lib/integrations/rella';
import { monthStart, today } from '@/lib/format';

export const dynamic = 'force-dynamic';

/**
 * Scheduled metric refresh (Vercel cron). Walks connected data sources and
 * asks each provider for MTD daily metrics, upserting into metrics_daily
 * with source='api'. Providers that aren't implemented yet (Phases 3–4)
 * report "pending integration" — wiring a provider up later requires no
 * change here.
 */
export async function GET(request: Request) {
  const auth = request.headers.get('authorization');
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: connectionsData } = await supabase
    .from('data_connections')
    .select('*')
    .eq('status', 'connected');

  const results: Record<string, string> = {};

  for (const conn of connectionsData ?? []) {
    const key = `${conn.provider}:${conn.client_id}`;
    try {
      if (conn.provider === 'notion') {
        const { synced } = await syncClientRequests(conn.client_id);
        results[key] = `synced ${synced} requests`;
        continue;
      }
      if (conn.provider === 'rella') {
        const { synced } = await syncScheduledPosts(conn.client_id);
        results[key] = `synced ${synced} posts`;
        continue;
      }

      const provider = getMetricsProvider(conn.provider);
      if (!provider) {
        results[key] = 'no provider registered';
        continue;
      }
      const rows = await provider.fetchDailyMetrics({
        clientId: conn.client_id,
        accountRef: conn.account_ref,
        credentials: conn.credentials ?? {},
        since: monthStart(),
        until: today(),
      });
      if (rows.length > 0) {
        await supabase.from('metrics_daily').upsert(
          rows.map((r) => ({ ...r, client_id: conn.client_id, source: 'api' })),
          { onConflict: 'client_id,platform,date' },
        );
        await supabase
          .from('data_connections')
          .update({ last_synced_at: new Date().toISOString() })
          .eq('id', conn.id);
      }
      results[key] = `upserted ${rows.length} rows`;
    } catch (err) {
      results[key] = err instanceof NotConfiguredError ? 'pending integration' : `error: ${String(err)}`;
    }
  }

  return NextResponse.json({ ok: true, results });
}
