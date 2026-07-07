'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ACTIVE_CLIENT_COOKIE } from '@/lib/auth';

/** Switch the active client. RLS-backed check: only clients visible to the caller qualify. */
export async function setActiveClient(formData: FormData): Promise<void> {
  const clientId = String(formData.get('client_id') ?? '');
  const supabase = await createClient();
  const { data } = await supabase.from('clients').select('id').eq('id', clientId).maybeSingle();

  if (data) {
    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_CLIENT_COOKIE, clientId, { httpOnly: true, sameSite: 'lax', path: '/' });
  }
  redirect('/portal');
}
