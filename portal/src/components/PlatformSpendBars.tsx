import { PLATFORM_COLORS, PLATFORM_LABELS, type PlatformTotals } from '@/lib/types';
import { fmtCurrency } from '@/lib/format';

/**
 * Horizontal spend-by-platform bars. Color follows the platform (fixed
 * entity→slot mapping), labels and values stay in ink, bars are thin with
 * rounded data ends and a baseline anchor.
 */
export function PlatformSpendBars({ rows, currency }: { rows: PlatformTotals[]; currency: string }) {
  const max = Math.max(...rows.map((r) => r.spend), 1);
  const sorted = [...rows].sort((a, b) => b.spend - a.spend);

  return (
    <div className="space-y-2">
      {sorted.map((r) => (
        <div
          key={r.platform}
          className="grid grid-cols-[7rem_1fr_6.5rem] items-center gap-3"
          title={`${PLATFORM_LABELS[r.platform]}: ${fmtCurrency(r.spend, currency)} MTD`}
        >
          <span className="truncate text-sm text-[var(--text-secondary)]">{PLATFORM_LABELS[r.platform]}</span>
          <div className="h-4 rounded-r border-l border-[var(--gridline)]">
            <div
              className="h-4 rounded-r"
              style={{
                width: `${Math.max((r.spend / max) * 100, r.spend > 0 ? 2 : 0)}%`,
                background: PLATFORM_COLORS[r.platform],
              }}
            />
          </div>
          <span className="text-right text-sm font-semibold tnum">{fmtCurrency(r.spend, currency)}</span>
        </div>
      ))}
    </div>
  );
}
