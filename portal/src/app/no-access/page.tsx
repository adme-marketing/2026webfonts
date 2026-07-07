import { signOut } from '@/app/login/actions';

export const metadata = { title: 'No access' };

export default function NoAccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md rounded-xl border border-black/10 bg-white p-8 text-center shadow-sm">
        <h1 className="text-lg font-bold">Your account isn&apos;t linked to a client yet</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Your sign-in worked, but this email address hasn&apos;t been approved for a client portal. Contact your ADMe
          account manager at{' '}
          <a href="mailto:hello@adme-marketing.com" className="font-medium text-brand-600 underline">
            hello@adme-marketing.com
          </a>{' '}
          to request access.
        </p>
        <form action={signOut} className="mt-6">
          <button className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/5">
            Sign out
          </button>
        </form>
      </div>
    </main>
  );
}
