import 'server-only';
import { NotConfiguredError, type MetricsProvider, type SyncContext, type DailyMetricRow } from './types';

/**
 * Meta Ads provider — Phase 3.
 * Implementation plan: Marketing API insights endpoint
 * (act_{accountRef}/insights, level=account, time_increment=1) with fields
 * spend, purchase_roas, impressions, clicks, actions. Credentials: long-lived
 * system-user access token stored in data_connections.credentials.
 */
export const metaAdsProvider: MetricsProvider = {
  provider: 'meta_ads',
  async fetchDailyMetrics(_ctx: SyncContext): Promise<DailyMetricRow[]> {
    throw new NotConfiguredError('meta_ads');
  },
};
