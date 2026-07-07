import 'server-only';
import { NotConfiguredError, type MetricsProvider, type SyncContext, type DailyMetricRow } from './types';

/**
 * Google Ads provider — Phase 3.
 * Implementation plan: Google Ads API GAQL query over customer metrics
 * segmented by date (metrics.cost_micros, conversions_value, impressions,
 * clicks, conversions). Credentials: OAuth refresh token + developer token in
 * data_connections.credentials.
 */
export const googleAdsProvider: MetricsProvider = {
  provider: 'google_ads',
  async fetchDailyMetrics(_ctx: SyncContext): Promise<DailyMetricRow[]> {
    throw new NotConfiguredError('google_ads');
  },
};
