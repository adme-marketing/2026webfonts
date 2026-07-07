import type { SectionKey } from '@/lib/types';

/**
 * Code-level widget registry. Adding a widget later = add an entry here plus a
 * component in src/components/widgets, then enable it per client from the
 * admin area. `available: false` widgets show in admin as "coming soon" and
 * render a placeholder if enabled — so future integrations slot in without
 * schema changes.
 */
export interface WidgetDef {
  key: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
  available: boolean;
}

export const DASHBOARD_WIDGETS: WidgetDef[] = [
  {
    key: 'requests_summary',
    name: 'Requests & status',
    description: 'Open requests and their statuses (synced from Notion; manual until Phase 4).',
    defaultEnabled: true,
    available: true,
  },
  {
    key: 'mtd_spend',
    name: 'Month-to-date ad spend',
    description: 'Total MTD spend across all connected ad platforms.',
    defaultEnabled: true,
    available: true,
  },
  {
    key: 'roas',
    name: 'Company-level ROAS',
    description: 'Blended MTD return on ad spend.',
    defaultEnabled: true,
    available: true,
  },
  {
    key: 'highlights',
    name: 'Key performance highlights',
    description: 'Curated wins and callouts for the current month.',
    defaultEnabled: true,
    available: true,
  },
  {
    key: 'quick_links',
    name: 'Quick links',
    description: 'Book a meeting and join the client Slack channel.',
    defaultEnabled: true,
    available: true,
  },
  {
    key: 'top_campaigns',
    name: 'Top-performing campaigns',
    description: 'Best campaigns this month by ROAS/spend.',
    defaultEnabled: false,
    available: true,
  },
  {
    key: 'upcoming_posts',
    name: 'Upcoming social posts',
    description: 'Next scheduled posts (Rella; manual until Phase 4).',
    defaultEnabled: false,
    available: true,
  },
  {
    key: 'social_followers',
    name: 'Social follower growth',
    description: 'Follower growth across social platforms.',
    defaultEnabled: false,
    available: false,
  },
  {
    key: 'email_performance',
    name: 'Email marketing performance',
    description: 'Campaign sends, open and click rates.',
    defaultEnabled: false,
    available: false,
  },
  {
    key: 'website_traffic',
    name: 'Website traffic',
    description: 'Sessions and conversion rate from analytics.',
    defaultEnabled: false,
    available: false,
  },
  {
    key: 'outstanding_approvals',
    name: 'Outstanding approvals',
    description: 'Items waiting on client sign-off.',
    defaultEnabled: false,
    available: false,
  },
];

export const SECTIONS: { key: SectionKey; name: string; description: string }[] = [
  { key: 'paid_media', name: 'Paid Media Performance', description: 'Live MTD ad performance with platform toggles.' },
  { key: 'social_planner', name: 'Social Media Planner', description: 'Upcoming scheduled posts from Rella. Optional per client.' },
  { key: 'reports', name: 'Reports', description: 'Published reports the client can view.' },
];

/** Report builder building blocks. */
export const REPORT_WIDGETS: WidgetDef[] = [
  { key: 'report_header', name: 'Header', description: 'Client, period and branding.', defaultEnabled: true, available: true },
  { key: 'kpi_summary', name: 'KPI summary', description: 'Spend, revenue, ROAS, CPC, CTR for the period.', defaultEnabled: true, available: true },
  { key: 'platform_breakdown', name: 'Platform breakdown', description: 'Per-platform performance table + spend bars.', defaultEnabled: true, available: true },
  { key: 'top_campaigns', name: 'Top campaigns', description: 'Best campaigns in the period.', defaultEnabled: true, available: true },
  { key: 'top_ads', name: 'Top ads / creatives', description: 'Best ads in the period.', defaultEnabled: false, available: true },
  { key: 'whats_working', name: "What's working", description: 'Creative insight callouts.', defaultEnabled: false, available: true },
  { key: 'social_posts', name: 'Social posts', description: 'Scheduled/published posts in the period.', defaultEnabled: false, available: true },
  { key: 'highlights', name: 'Highlights', description: 'Key performance highlights.', defaultEnabled: false, available: true },
  { key: 'commentary', name: 'Commentary', description: 'Written analysis from the ADMe team.', defaultEnabled: true, available: true },
];

export function widgetDef(key: string): WidgetDef | undefined {
  return [...DASHBOARD_WIDGETS, ...REPORT_WIDGETS].find((w) => w.key === key);
}
