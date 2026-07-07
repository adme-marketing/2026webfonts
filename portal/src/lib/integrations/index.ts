import 'server-only';
import type { MetricsProvider } from './types';
import { metaAdsProvider } from './metaAds';
import { googleAdsProvider } from './googleAds';

/**
 * Provider registry (Phase 3+). Ad platforms register here; Notion and Rella
 * have their own fetchers (notion.ts / rella.ts) since they sync requests and
 * posts rather than daily metrics.
 */
const PROVIDERS: Record<string, MetricsProvider> = {
  meta_ads: metaAdsProvider,
  google_ads: googleAdsProvider,
};

export function getMetricsProvider(provider: string): MetricsProvider | null {
  return PROVIDERS[provider] ?? null;
}
