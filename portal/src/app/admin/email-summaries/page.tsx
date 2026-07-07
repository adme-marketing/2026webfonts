import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, EmptyState, btnPrimary, inputCls } from '@/components/ui';
import { deleteEmailSummarySetting, saveEmailSummarySetting } from '@/app/admin/actions';
import { fmtDateTime } from '@/lib/format';
import type { Client, EmailSummarySetting } from '@/lib/types';

export const metadata = { title: 'Email summaries' };
export const dynamic = 'force-dynamic';

export default async function EmailSummariesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireTeam();
  const { edit } = await searchParams;
  const supabase = await createClient();

  const [settingsRes, clientsRes] = await Promise.all([
    supabase.from('email_summary_settings').select('*').order('created_at'),
    supabase.from('clients').select('id, name').eq('status', 'active').order('name'),
  ]);
  const settings = (settingsRes.data ?? []) as EmailSummarySetting[];
  const clients = (clientsRes.data ?? []) as Pick<Client, 'id' | 'name'>[];
  const editing = settings.find((s) => s.id === edit);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Internal spend email summaries</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Sends selected team members an MTD platform-spend digest per client, with overspend/underspend flags based on
          each client&apos;s monthly budgets.
        </p>
      </div>

      <Card title={editing ? `Edit: ${editing.name}` : 'New summary email'}>
        <form action={saveEmailSummarySetting} className="space-y-3">
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block text-sm font-medium">
              Name
              <input name="name" defaultValue={editing?.name ?? 'MTD spend summary'} className={`${inputCls} mt-1`} />
            </label>
            <label className="block text-sm font-medium">
              Frequency
              <select name="frequency" defaultValue={editing?.frequency ?? 'weekly'} className={`${inputCls} mt-1`}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly (Mondays)</option>
                <option value="monthly">Monthly (1st)</option>
              </select>
            </label>
            <div className="flex items-end gap-4 pb-1 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="enabled" defaultChecked={editing ? editing.enabled : true} /> Enabled
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="include_all_clients" defaultChecked={editing ? editing.include_all_clients : true} />
                All clients
              </label>
            </div>
          </div>
          <label className="block text-sm font-medium">
            Recipients (team emails, comma-separated)
            <textarea
              name="recipients"
              rows={2}
              required
              defaultValue={editing?.recipients.join(', ') ?? ''}
              placeholder="hello@adme-marketing.com, team@adme-marketing.com"
              className={`${inputCls} mt-1`}
            />
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Clients included (when “All clients” is off)</legend>
            <div className="grid gap-1 sm:grid-cols-3">
              {clients.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="client_ids"
                    value={c.id}
                    defaultChecked={editing?.client_ids.includes(c.id)}
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          <button className={btnPrimary}>{editing ? 'Save changes' : 'Create summary email'}</button>
        </form>
      </Card>

      <Card title="Configured summaries">
        {settings.length === 0 ? (
          <EmptyState>None configured yet.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {settings.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-sm font-semibold">{s.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {s.frequency} · {s.recipients.length} recipient{s.recipients.length === 1 ? '' : 's'} ·{' '}
                    {s.include_all_clients ? 'all clients' : `${s.client_ids.length} clients`}
                    {s.last_sent_at ? ` · last sent ${fmtDateTime(s.last_sent_at)}` : ' · never sent'}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={s.enabled ? 'good' : 'neutral'}>{s.enabled ? 'enabled' : 'paused'}</Badge>
                  <a href={`/admin/email-summaries?edit=${s.id}`} className="text-xs font-medium text-brand-600 hover:underline">
                    Edit
                  </a>
                  <form action={deleteEmailSummarySetting}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className="text-xs text-red-600 hover:underline">Delete</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
