import Link from 'next/link';
import { requirePortalContext, isTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { SECTIONS } from '@/lib/widgets/registry';
import { signOut } from '@/app/login/actions';
import { setActiveClient } from './actions';
import type { ClientSection, SectionKey } from '@/lib/types';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { profile, client, clients } = await requirePortalContext();
  const supabase = await createClient();

  const { data: sectionRows } = await supabase
    .from('client_sections')
    .select('client_id, section_key, enabled')
    .eq('client_id', client.id);

  const enabled = (key: SectionKey) => {
    const row = (sectionRows as ClientSection[] | null)?.find((s) => s.section_key === key);
    return row ? row.enabled : true; // missing row = enabled (matches RLS helper)
  };

  const nav: { href: string; label: string }[] = [{ href: '/portal', label: 'Dashboard' }];
  for (const s of SECTIONS) {
    if (!enabled(s.key)) continue;
    if (s.key === 'paid_media') nav.push({ href: '/portal/paid-media', label: 'Paid Media Performance' });
    if (s.key === 'social_planner') nav.push({ href: '/portal/social', label: 'Social Media Planner' });
    if (s.key === 'reports') nav.push({ href: '/portal/reports', label: 'Reports' });
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-3">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold tracking-tight">ADMe</span>
            <span className="text-black/20">/</span>
            <span className="text-sm font-semibold">{client.name}</span>
          </div>
          <nav className="flex flex-1 flex-wrap items-center gap-1 text-sm">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-md px-3 py-1.5 font-medium text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)]">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            {clients.length > 1 && (
              <form action={setActiveClient}>
                <select
                  name="client_id"
                  defaultValue={client.id}
                  className="rounded-md border border-black/15 px-2 py-1 text-xs"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button className="ml-1 rounded-md border border-black/15 px-2 py-1 text-xs hover:bg-black/5">Switch</button>
              </form>
            )}
            {isTeam(profile) && (
              <Link href="/admin" className="text-xs font-medium text-brand-600 hover:underline">
                Admin
              </Link>
            )}
            <form action={signOut}>
              <button className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
