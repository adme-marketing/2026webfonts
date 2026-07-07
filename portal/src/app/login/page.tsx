import { signInWithPassword, signInWithMagicLink } from './actions';

export const metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string; next?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-2xl font-bold tracking-tight">ADMe Marketing</div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Client reporting portal</p>
        </div>

        {params.error && (
          <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {params.error}
          </p>
        )}
        {params.sent && (
          <p className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
            Check your inbox — we sent you a sign-in link.
          </p>
        )}

        <form action={signInWithPassword} className="space-y-3 rounded-xl border border-black/10 bg-white p-6 shadow-sm">
          <input type="hidden" name="next" value={params.next ?? '/'} />
          <label className="block text-sm font-medium">
            Email
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              className="mt-1 w-full rounded-md border border-black/15 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className="mt-1 w-full rounded-md border border-black/15 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Sign in
          </button>
        </form>

        <form action={signInWithMagicLink} className="mt-4 rounded-xl border border-black/10 bg-white p-6 shadow-sm">
          <p className="mb-2 text-sm text-[var(--text-secondary)]">Prefer a magic link?</p>
          <div className="flex gap-2">
            <input
              type="email"
              name="email"
              required
              placeholder="you@company.com"
              className="w-full rounded-md border border-black/15 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-md border border-black/15 px-3 py-2 text-sm font-medium hover:bg-black/5"
            >
              Send link
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
          Access is limited to email addresses approved by the ADMe team.
        </p>
      </div>
    </main>
  );
}
