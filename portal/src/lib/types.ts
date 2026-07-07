export type UserRole = 'super_admin' | 'team_member' | 'client';
export type ReportStatus = 'draft' | 'published' | 'archived';
export type Platform = 'meta' | 'google' | 'tiktok' | 'pinterest' | 'takealot' | 'other';

export const PLATFORMS: Platform[] = ['meta', 'google', 'tiktok', 'pinterest', 'takealot', 'other'];

export const PLATFORM_LABELS: Record<Platform, string> = {
  meta: 'Meta Ads',
  google: 'Google Ads',
  tiktok: 'TikTok Ads',
  pinterest: 'Pinterest Ads',
  takealot: 'Takealot Ads',
  other: 'Other',
};

/** Fixed entity→color mapping (validated categorical slots; never reassigned). */
export const PLATFORM_COLORS: Record<Platform, string> = {
  meta: 'var(--series-1)',
  google: 'var(--series-2)',
  tiktok: 'var(--series-5)',
  pinterest: 'var(--series-6)',
  takealot: 'var(--series-8)',
  other: 'var(--series-7)',
};

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
}

export interface Client {
  id: string;
  name: string;
  slug: string;
  status: 'active' | 'archived';
  logo_url: string | null;
  currency: string;
  slack_channel_url: string | null;
  meeting_booking_url: string | null;
  notes: string | null;
}

export interface ClientSection {
  client_id: string;
  section_key: SectionKey;
  enabled: boolean;
}

export type SectionKey = 'paid_media' | 'social_planner' | 'reports';

export interface ClientWidget {
  client_id: string;
  widget_key: string;
  enabled: boolean;
  position: number;
  settings: Record<string, unknown>;
}

export interface MetricsDaily {
  id: string;
  client_id: string;
  platform: Platform;
  date: string;
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  leads: number;
  source: 'manual' | 'api';
}

export interface CampaignMetric {
  id: string;
  client_id: string;
  platform: Platform;
  kind: 'campaign' | 'ad';
  name: string;
  period_start: string;
  period_end: string;
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  notes: string | null;
}

export interface Highlight {
  id: string;
  client_id: string;
  month: string;
  kind: 'highlight' | 'whats_working';
  title: string;
  body: string | null;
  position: number;
}

export interface ClientRequest {
  id: string;
  client_id: string;
  title: string;
  status: string;
  due_date: string | null;
  source: 'manual' | 'notion';
}

export interface ScheduledPost {
  id: string;
  client_id: string;
  platform: string;
  scheduled_at: string;
  caption: string | null;
  media_url: string | null;
  status: string;
  source: 'manual' | 'rella';
}

export interface ReportWidgetInstance {
  key: string;
  settings?: Record<string, unknown>;
}

export interface ReportTemplate {
  id: string;
  name: string;
  description: string | null;
  client_id: string | null;
  widgets: ReportWidgetInstance[];
}

export interface Report {
  id: string;
  client_id: string;
  template_id: string | null;
  title: string;
  period_start: string;
  period_end: string;
  status: ReportStatus;
  widgets: ReportWidgetInstance[];
  commentary: Record<string, string>;
  share_token: string;
  published_at: string | null;
}

export interface DataConnection {
  id: string;
  client_id: string;
  provider: string;
  display_name: string | null;
  account_ref: string | null;
  status: 'disconnected' | 'connected' | 'error';
  last_synced_at: string | null;
}

export interface EmailSummarySetting {
  id: string;
  name: string;
  recipients: string[];
  frequency: 'daily' | 'weekly' | 'monthly';
  include_all_clients: boolean;
  client_ids: string[];
  enabled: boolean;
  last_sent_at: string | null;
}

export interface PlatformTotals {
  platform: Platform;
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  leads: number;
}

export interface DerivedTotals extends PlatformTotals {
  roas: number | null;
  cpc: number | null;
  ctr: number | null;
}
