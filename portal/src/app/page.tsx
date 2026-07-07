import { redirect } from 'next/navigation';
import { getProfile, isTeam } from '@/lib/auth';

export default async function Home() {
  const profile = await getProfile();
  if (!profile) redirect('/login');
  redirect(isTeam(profile) ? '/admin' : '/portal');
}
