import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, EmptyState, btnGhost, btnPrimary, inputCls } from '@/components/ui';
import { DASHBOARD_WIDGETS, SECTIONS } from '@/lib/widgets/registry';
import {
  addAllowedEmail,
  removeAllowedEmail,
  toggleSection,
  toggleWidget,
  updateClientDetails,
  upsertBudget,
  upsertConnection,
} from '@/app/admin/actions';
import {
  PLATFORMS,
  PLATFORM_LABELS,
  type Client,
  type ClientSection,
  type ClientWidget,
  type DataConnection,
  type Platform,
} from '@/lib/types';

export const metadata = { title: 'Client settings' };
export const dynamic = 'force-dynamic';

const CONNECTION_PROVIDERS = [
  { key: 'meta_ads', label: 'Meta Ads' },
  { key: 'google_ads', label: 'Google Ads' },
  { key: 'tiktok_ads', label: 'TikTok Ads' },
  { key: 'pinterest_ads', label: 'Pinterest Ads' },
  { key: 'takealot_ads', label: 'Takealot Ads' },
  { key: 'notion', label: 'Notion (requests)' },
  { key: 'rella', label: 'Rella (social planner)' },
];

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireTeam();
  const { id } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();

  const { data: clientData } = await supabase.from('clients').select('*').eq('id', id).maybeSingle();
  if (!clientData) notFound();
  const client = clientData as Client;

  const [emailsRes, membersRes, sectionsRes, widgetsRes, connectionsRes, budgetsRes] = await Promise.all([
    supabase.from('client_allowed_emails').select('*').eq('client_id', id).order('email'),
    supabase.from('client_members').select('user_id, profiles(email, full_name)').eq('client_id', id),
    supabase.from('client_sections').select('*').eq('client_id', id),
    supabase.from('client_widgets').select('*').eq('client_id', id),
    supabase.from('data_connections').select('id, client_id, provider, display_name, account_ref, status, last_synced_at').eq('client_id', id),
    supabase.from('client_budgets').select('*').eq('client_id', id),
  ]);

  const emails = (emailsRes.data ?? []) as { id: string; email: string }[];
  const members = (membersRes.data ?? []) as unknown as { user_id: string; profiles: { email: string; full_name: string | null } | null }[];
  const sections = (sectionsRes.data ?? []) as ClientSection[];
  const widgets = (widgetsRes.data ?? []) as ClientWidget[];
  const connections = (connectionsRes.data ?? []) as DataConnection[];
  const budgets = (budgetsRes.data ?? []) as { platform: Platform; monthly_budget: number }[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{client.name}</h1>
        <a href={`/admin/clients/${id}/metrics`} className={btnGhost}>
          Manual metrics & content →
        </a>
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Details */}
        <Card title="Client details">
          <form action={updateClientDetails} className="space-y-3">
            <input type="hidden" name="client_id" value={client.id} />
            <label className="block text-sm font-medium">
              Name
              <input name="name" defaultValue={client.name} required className={`${inputCls} mt-1`} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Currency
                <select name="currency" defaultValue={client.currency} className={`${inputCls} mt-1`}>
                  <option>ZAR</option>
                  <option>USD</option>
                  <option>EUR</option>
                  <option>GBP</option>
                </select>
              </label>
              <label className="block text-sm font-medium">
                Status
                <select name="status" defaultValue={client.status} className={`${inputCls} mt-1`}>
                  <option value="active">active</option>
                  <option value="archived">archived</option>
                </select>
              </label>
            </div>
            <label className="block text-sm font-medium">
              Slack channel link
              <input
                name="slack_channel_url"
                type="url"
                defaultValue={client.slack_channel_url ?? ''}
                placeholder="https://adme.slack.com/…"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="block text-sm font-medium">
              Meeting booking link
              <input
                name="meeting_booking_url"
                type="url"
                defaultValue={client.meeting_booking_url ?? ''}
                placeholder="https://calendly.com/…"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="block text-sm font-medium">
              Internal notes
              <textarea name="notes" defaultValue={client.notes ?? ''} rows={2} className={`${inputCls} mt-1`} />
            </label>
            <button className={btnPrimary}>Save details</button>
          </form>
        </Card>

        {/* Access */}
        <Card title="Client access">
          <p className="mb-3 text-xs text-[var(--text-muted)]">
            Approved emails can sign in and are auto-linked to this client. Removing an email also revokes the linked
            user&apos;s access.
          </p>
          <form action={addAllowedEmail} className="mb-4 flex gap-2">
            <input type="hidden" name="client_id" value={client.id} />
            <input name="email" type="email" required placeholder="client@company.com" className={inputCls} />
            <button className={btnPrimary}>Approve</button>
          </form>
          {emails.length === 0 ? (
            <EmptyState>No approved emails yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-black/5">
              {emails.map((e) => {
                const linked = members.some((m) => m.profiles?.email?.toLowerCase() === e.email.toLowerCase());
                return (
                  <li key={e.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="text-sm">{e.email}</span>
                    <div className="flex items-center gap-2">
                      <Badge tone={linked ? 'good' : 'neutral'}>{linked ? 'signed up' : 'invited'}</Badge>
                      <form action={removeAllowedEmail}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="client_id" value={client.id} />
                        <input type="hidden" name="email" value={e.email} />
                        <button className="text-xs text-red-600 hover:underline">Remove</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Sections */}
        <Card title="Portal sections">
          <ul className="divide-y divide-black/5">
            {SECTIONS.map((s) => {
              const row = sections.find((x) => x.section_key === s.key);
              const enabled = row ? row.enabled : s.key !== 'social_planner';
              return (
                <li key={s.key} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-medium">{s.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">{s.description}</div>
                  </div>
                  <form action={toggleSection}>
                    <input type="hidden" name="client_id" value={client.id} />
                    <input type="hidden" name="section_key" value={s.key} />
                    <input type="hidden" name="enabled" value={String(!enabled)} />
                    <button
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        enabled ? 'bg-green-100 text-green-800' : 'bg-black/10 text-[var(--text-secondary)]'
                      }`}
                    >
                      {enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* Widgets */}
        <Card title="Dashboard widgets">
          <ul className="divide-y divide-black/5">
            {DASHBOARD_WIDGETS.map((w, i) => {
              const row = widgets.find((x) => x.widget_key === w.key);
              const enabled = row ? row.enabled : w.defaultEnabled;
              return (
                <li key={w.key} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-medium">
                      {w.name}
                      {!w.available && <span className="ml-2 text-xs text-[var(--text-muted)]">(coming soon)</span>}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">{w.description}</div>
                  </div>
                  <form action={toggleWidget}>
                    <input type="hidden" name="client_id" value={client.id} />
                    <input type="hidden" name="widget_key" value={w.key} />
                    <input type="hidden" name="position" value={row?.position ?? i} />
                    <input type="hidden" name="enabled" value={String(!enabled)} />
                    <button
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        enabled ? 'bg-green-100 text-green-800' : 'bg-black/10 text-[var(--text-secondary)]'
                      }`}
                    >
                      {enabled ? 'On' : 'Off'}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* Budgets */}
        <Card title="Monthly budgets (spend pacing)">
          <p className="mb-3 text-xs text-[var(--text-muted)]">
            Used for overspend/underspend flags on the overview and in the internal spend email.
          </p>
          <div className="space-y-2">
            {PLATFORMS.filter((p) => p !== 'other').map((p) => {
              const b = budgets.find((x) => x.platform === p);
              return (
                <form key={p} action={upsertBudget} className="flex items-center gap-2">
                  <input type="hidden" name="client_id" value={client.id} />
                  <input type="hidden" name="platform" value={p} />
                  <span className="w-28 text-sm text-[var(--text-secondary)]">{PLATFORM_LABELS[p]}</span>
                  <input
                    name="monthly_budget"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={b ? Number(b.monthly_budget) : ''}
                    placeholder="0.00"
                    className={`${inputCls} max-w-40`}
                  />
                  <button className={btnGhost}>Save</button>
                </form>
              );
            })}
          </div>
        </Card>

        {/* Connections */}
        <Card title="Data source connections">
          <p className="mb-3 text-xs text-[var(--text-muted)]">
            Credentials are stored server-side and never sent to client browsers. Paste tokens as JSON, e.g.{' '}
            <code className="rounded bg-black/5 px-1">{'{"access_token":"…"}'}</code>. Leave blank to keep existing
            credentials.
          </p>
          <div className="space-y-4">
            {CONNECTION_PROVIDERS.map((p) => {
              const conn = connections.find((c) => c.provider === p.key);
              return (
                <form key={p.key} action={upsertConnection} className="rounded-lg border border-black/10 p-3">
                  <input type="hidden" name="client_id" value={client.id} />
                  <input type="hidden" name="provider" value={p.key} />
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-semibold">{p.label}</span>
                    <Badge tone={conn?.status === 'connected' ? 'good' : conn?.status === 'error' ? 'warn' : 'neutral'}>
                      {conn?.status ?? 'disconnected'}
                    </Badge>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      name="account_ref"
                      defaultValue={conn?.account_ref ?? ''}
                      placeholder="Account / database ID"
                      className={inputCls}
                    />
                    <select name="status" defaultValue={conn?.status ?? 'disconnected'} className={inputCls}>
                      <option value="disconnected">disconnected</option>
                      <option value="connected">connected</option>
                      <option value="error">error</option>
                    </select>
                    <input
                      name="credentials"
                      type="password"
                      placeholder="Credentials JSON (write-only)"
                      className={`${inputCls} sm:col-span-2`}
                      autoComplete="off"
                    />
                  </div>
                  <button className={`${btnGhost} mt-2`}>Save connection</button>
                </form>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
