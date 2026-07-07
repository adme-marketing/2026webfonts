import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Badge, Card, EmptyState, inputCls } from '@/components/ui';
import { setUserRole } from '@/app/admin/actions';
import type { Profile } from '@/lib/types';

export const metadata = { title: 'Team & users' };
export const dynamic = 'force-dynamic';

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireTeam();
  const { error } = await searchParams;
  const supabase = await createClient();

  const [profilesRes, membersRes] = await Promise.all([
    supabase.from('profiles').select('id, email, full_name, role').order('role').order('email'),
    supabase.from('client_members').select('user_id, clients(name)'),
  ]);
  const profiles = (profilesRes.data ?? []) as Profile[];
  const members = (membersRes.data ?? []) as unknown as { user_id: string; clients: { name: string } | null }[];

  const isSuperAdmin = me.role === 'super_admin';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Team & users</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Users sign up via the login page (approved client emails auto-link to their client). Super admins can promote
          teammates here. Client-to-client assignments are managed on each client&apos;s Access tab.
        </p>
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <Card title="All users">
        {profiles.length === 0 ? (
          <EmptyState>No users yet.</EmptyState>
        ) : (
          <ul className="divide-y divide-black/5">
            {profiles.map((p) => {
              const clientNames = members
                .filter((m) => m.user_id === p.id)
                .map((m) => m.clients?.name)
                .filter(Boolean)
                .join(', ');
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-sm font-medium">
                      {p.full_name || p.email}
                      {p.id === me.id && <span className="ml-2 text-xs text-[var(--text-muted)]">(you)</span>}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {p.email}
                      {clientNames && ` · client of: ${clientNames}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.role === 'client' ? 'neutral' : 'good'}>{p.role.replace('_', ' ')}</Badge>
                    {isSuperAdmin && p.id !== me.id && (
                      <form action={setUserRole} className="flex items-center gap-1">
                        <input type="hidden" name="user_id" value={p.id} />
                        <select name="role" defaultValue={p.role} className={`${inputCls} !w-auto !py-1 text-xs`}>
                          <option value="client">client</option>
                          <option value="team_member">team member</option>
                          <option value="super_admin">super admin</option>
                        </select>
                        <button className="rounded-md border border-black/15 px-2 py-1 text-xs hover:bg-black/5">
                          Set
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {!isSuperAdmin && (
        <p className="text-xs text-[var(--text-muted)]">Role changes require a super admin.</p>
      )}
    </div>
  );
}
