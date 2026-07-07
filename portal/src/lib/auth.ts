import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import type { Client, Profile } from '@/lib/types';

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('id', user.id)
    .single();
  return (data as Profile) ?? null;
}

export function isTeam(profile: Profile | null): boolean {
  return profile?.role === 'super_admin' || profile?.role === 'team_member';
}

/** Gate for /admin — redirects clients to their portal. */
export async function requireTeam(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect('/login');
  if (!isTeam(profile)) redirect('/portal');
  return profile;
}

const ACTIVE_CLIENT_COOKIE = 'adme_active_client';

/**
 * Resolves the portal user + active client. Clients only ever resolve to
 * clients they are members of (RLS enforces this again at the data layer);
 * team members may preview any client's portal.
 */
export async function requirePortalContext(): Promise<{ profile: Profile; client: Client; clients: Client[] }> {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  const supabase = await createClient();
  // RLS: clients see only their memberships' clients; team sees all.
  const { data: clients } = await supabase
    .from('clients')
    .select('id, name, slug, status, logo_url, currency, slack_channel_url, meeting_booking_url, notes')
    .eq('status', 'active')
    .order('name');

  const list = (clients ?? []) as Client[];
  if (list.length === 0) redirect('/no-access');

  const cookieStore = await cookies();
  const preferred = cookieStore.get(ACTIVE_CLIENT_COOKIE)?.value;
  const client = list.find((c) => c.id === preferred) ?? list[0];

  return { profile, client, clients: list };
}

export { ACTIVE_CLIENT_COOKIE };
