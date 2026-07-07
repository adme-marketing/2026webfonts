import Link from 'next/link';
import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, EmptyState, btnPrimary, inputCls } from '@/components/ui';
import { createClientRecord } from '@/app/admin/actions';
import type { Client } from '@/lib/types';

export const metadata = { title: 'Clients' };
export const dynamic = 'force-dynamic';

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireTeam();
  const params = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from('clients').select('*').order('name');
  const clients = (data ?? []) as Client[];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Clients</h1>

      {params.error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{params.error}</p>
      )}

      <Card title="Create client">
        <form action={createClientRecord} className="flex flex-wrap items-end gap-3">
          <label className="flex-1 text-sm font-medium">
            Client name
            <input name="name" required className={`${inputCls} mt-1`} placeholder="e.g. Sunshine Beverages" />
          </label>
          <label className="w-32 text-sm font-medium">
            Currency
            <select name="currency" defaultValue="ZAR" className={`${inputCls} mt-1`}>
              <option>ZAR</option>
              <option>USD</option>
              <option>EUR</option>
              <option>GBP</option>
            </select>
          </label>
          <button className={btnPrimary}>Create</button>
        </form>
      </Card>

      <Card title="All clients">
        {clients.length === 0 ? (
          <EmptyState>No clients yet.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {clients.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <Link href={`/admin/clients/${c.id}`} className="text-sm font-semibold text-brand-600 hover:underline">
                    {c.name}
                  </Link>
                  <div className="text-xs text-[var(--text-muted)]">{c.currency}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/admin/clients/${c.id}/metrics`} className="text-xs font-medium text-brand-600 hover:underline">
                    Metrics
                  </Link>
                  <Badge tone={c.status === 'active' ? 'good' : 'neutral'}>{c.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
