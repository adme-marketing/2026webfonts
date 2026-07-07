import type { ReactNode } from 'react';

export function Card({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-black/10 bg-[var(--surface-1)] p-5 shadow-sm">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-bold text-[var(--text-primary)]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * Stat tile — the "not a chart" form for a single headline figure.
 * Value in primary ink (never series color); delta in the good/critical text tokens.
 */
export function StatTile({
  label,
  value,
  hint,
  delta,
  deltaGood,
}: {
  label: string;
  value: string;
  hint?: string;
  delta?: string;
  deltaGood?: boolean;
}) {
  return (
    <div className="rounded-xl border border-black/10 bg-[var(--surface-1)] p-5 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">{label}</div>
      <div className="mt-1 text-3xl font-bold text-[var(--text-primary)]">{value}</div>
      <div className="mt-1 flex items-baseline gap-2 text-xs">
        {delta && (
          <span
            className="font-semibold"
            style={{ color: deltaGood ? 'var(--delta-good)' : 'var(--status-critical)' }}
          >
            {delta}
          </span>
        )}
        {hint && <span className="text-[var(--text-muted)]">{hint}</span>}
      </div>
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-black/15 px-4 py-8 text-center text-sm text-[var(--text-muted)]">
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warn' }) {
  const tones = {
    neutral: 'bg-black/5 text-[var(--text-secondary)]',
    good: 'bg-green-50 text-green-800 border border-green-200',
    warn: 'bg-amber-50 text-amber-800 border border-amber-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export const inputCls =
  'w-full rounded-md border border-black/15 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none';
export const btnPrimary =
  'inline-flex items-center rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50';
export const btnGhost =
  'inline-flex items-center rounded-md border border-black/15 px-3 py-2 text-sm font-medium hover:bg-black/5';
export const thCls =
  'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]';
export const tdCls = 'px-3 py-2 text-sm text-[var(--text-primary)]';
export const tdNumCls = 'px-3 py-2 text-sm text-right tnum';
export const thNumCls =
  'px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]';
