import Link from 'next/link';
import { requireTeam } from '@/lib/auth';
import { signOut } from '@/app/login/actions';

const NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/clients', label: 'Clients' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/templates', label: 'Templates' },
  { href: '/admin/email-summaries', label: 'Email summaries' },
  { href: '/admin/team', label: 'Team' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireTeam();

  return (
    <div className="min-h-screen">
      <header className="border-b border-black/10 bg-brand-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-tight">ADMe</span>
            <span className="rounded bg-brand-700 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              Team
            </span>
          </div>
          <nav className="flex flex-1 flex-wrap items-center gap-1 text-sm">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-1.5 font-medium text-brand-100 hover:bg-white/10 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-brand-200">
              {profile.email} · {profile.role.replace('_', ' ')}
            </span>
            <Link href="/portal" className="font-medium text-brand-200 hover:text-white">
              Client view
            </Link>
            <form action={signOut}>
              <button className="text-brand-200 hover:text-white">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
