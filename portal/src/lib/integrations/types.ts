import 'server-only';
import type { Platform } from '@/lib/types';

/**
 * Integration layer contract. Every data source (Meta, Google, Notion, Rella,
 * …) implements this interface server-side. Credentials come from the
 * data_connections table (service role only) and NEVER reach the browser —
 * providers run inside cron routes / server actions exclusively.
 */
export interface DailyMetricRow {
  platform: Platform;
  date: string; // yyyy-mm-dd
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  leads: number;
}

export interface SyncContext {
  clientId: string;
  accountRef: string | null;
  credentials: Record<string, unknown>;
  since: string;
  until: string;
}

export interface MetricsProvider {
  provider: string;
  /** Pull daily metrics for the window; the sync job upserts them. */
  fetchDailyMetrics(ctx: SyncContext): Promise<DailyMetricRow[]>;
}

export class NotConfiguredError extends Error {
  constructor(provider: string) {
    super(`${provider} integration is not configured yet (planned phase).`);
  }
}
