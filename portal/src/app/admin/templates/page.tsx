import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, EmptyState, btnPrimary, inputCls } from '@/components/ui';
import { REPORT_WIDGETS } from '@/lib/widgets/registry';
import { deleteTemplate, saveTemplate } from '@/app/admin/actions';
import type { Client, ReportTemplate } from '@/lib/types';

export const metadata = { title: 'Report templates' };
export const dynamic = 'force-dynamic';

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireTeam();
  const { edit } = await searchParams;
  const supabase = await createClient();

  const [templatesRes, clientsRes] = await Promise.all([
    supabase.from('report_templates').select('*').order('client_id', { nullsFirst: true }).order('name'),
    supabase.from('clients').select('id, name').eq('status', 'active').order('name'),
  ]);
  const templates = (templatesRes.data ?? []) as ReportTemplate[];
  const clients = (clientsRes.data ?? []) as Pick<Client, 'id' | 'name'>[];
  const editing = templates.find((t) => t.id === edit);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Report templates</h1>

      <Card title={editing ? `Edit: ${editing.name}` : 'New template'}>
        <form action={saveTemplate} className="space-y-3">
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block text-sm font-medium">
              Name
              <input name="name" required defaultValue={editing?.name ?? ''} className={`${inputCls} mt-1`} />
            </label>
            <label className="block text-sm font-medium">
              Scope
              <select name="client_id" defaultValue={editing?.client_id ?? ''} className={`${inputCls} mt-1`}>
                <option value="">Global (all clients)</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} only
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Description
              <input name="description" defaultValue={editing?.description ?? ''} className={`${inputCls} mt-1`} />
            </label>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Widgets (in order)</legend>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {REPORT_WIDGETS.map((w) => {
                const checked = editing ? editing.widgets.some((x) => x.key === w.key) : w.defaultEnabled;
                return (
                  <label key={w.key} className="flex items-start gap-2 rounded-lg border border-black/10 p-3 text-sm">
                    <input type="checkbox" name="widget_keys" value={w.key} defaultChecked={checked} className="mt-0.5" />
                    <span>
                      <span className="font-medium">{w.name}</span>
                      <span className="block text-xs text-[var(--text-muted)]">{w.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <button className={btnPrimary}>{editing ? 'Save template' : 'Create template'}</button>
        </form>
      </Card>

      <Card title="Saved templates">
        {templates.length === 0 ? (
          <EmptyState>No templates yet.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {templates.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="text-sm font-semibold">{t.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {t.client_id ? clients.find((c) => c.id === t.client_id)?.name ?? 'Client-specific' : 'Global'} ·{' '}
                    {t.widgets.length} widgets
                    {t.description ? ` · ${t.description}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <a href={`/admin/templates?edit=${t.id}`} className="text-xs font-medium text-brand-600 hover:underline">
                    Edit
                  </a>
                  <form action={deleteTemplate}>
                    <input type="hidden" name="id" value={t.id} />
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
