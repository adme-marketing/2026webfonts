import 'server-only';
import { fmtCurrency, monthLabel } from '@/lib/format';
import { PLATFORM_LABELS, type Platform, type PlatformTotals } from '@/lib/types';

export interface ClientSpendRow {
  name: string;
  currency: string;
  totals: PlatformTotals[];
  totalSpend: number;
  totalBudget: number;
  flag: 'overspend' | 'underspend' | null;
}

const COLUMNS: Platform[] = ['meta', 'google', 'tiktok', 'pinterest', 'takealot'];

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Plain-table HTML email: client MTD spend per platform + pacing flags. */
export function buildSpendSummaryEmail(rows: ClientSpendRow[]): { subject: string; html: string } {
  const subject = `ADMe MTD spend summary · ${monthLabel()}`;

  const cellStyle = 'padding:6px 10px;border-bottom:1px solid #e1e0d9;font-size:13px;';
  const numStyle = `${cellStyle}text-align:right;font-variant-numeric:tabular-nums;`;

  const bodyRows = rows
    .map((r) => {
      const flag =
        r.flag === 'overspend'
          ? ' <span style="color:#d03b3b;font-weight:bold">▲ overspend</span>'
          : r.flag === 'underspend'
            ? ' <span style="color:#b45309;font-weight:bold">▼ underspend</span>'
            : '';
      const cells = COLUMNS.map((p) => {
        const t = r.totals.find((x) => x.platform === p);
        return `<td style="${numStyle}">${t ? esc(fmtCurrency(t.spend, r.currency)) : '—'}</td>`;
      }).join('');
      return `<tr>
        <td style="${cellStyle}"><strong>${esc(r.name)}</strong>${flag}</td>
        ${cells}
        <td style="${numStyle}"><strong>${esc(fmtCurrency(r.totalSpend, r.currency))}</strong></td>
        <td style="${numStyle}">${r.totalBudget > 0 ? esc(fmtCurrency(r.totalBudget, r.currency)) : '—'}</td>
      </tr>`;
    })
    .join('');

  const headCell = 'padding:6px 10px;border-bottom:2px solid #0b0b0b;font-size:12px;text-align:right;';

  const html = `
  <div style="font-family:Helvetica,Arial,sans-serif;color:#0b0b0b;max-width:720px">
    <h2 style="font-size:16px">Month-to-date platform spend · ${esc(monthLabel())}</h2>
    <table style="border-collapse:collapse;width:100%">
      <thead>
        <tr>
          <th style="${headCell}text-align:left;">Client</th>
          ${COLUMNS.map((p) => `<th style="${headCell}">${esc(PLATFORM_LABELS[p].replace(' Ads', ''))}</th>`).join('')}
          <th style="${headCell}">Total MTD</th>
          <th style="${headCell}">Budget</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
    <p style="font-size:11px;color:#898781">
      Flags: spend pace vs. linear monthly budget (±20%). Sent automatically by the ADMe client portal.
    </p>
  </div>`;

  return { subject, html };
}

/** Minimal Resend REST call — no SDK dependency. Falls back to logging when unconfigured. */
export async function sendEmail(to: string[], subject: string, html: string): Promise<{ sent: boolean; detail: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? 'ADMe Portal <portal@adme-marketing.com>';
  if (!apiKey) {
    console.warn(`[email] RESEND_API_KEY not set — would send "${subject}" to ${to.join(', ')}`);
    return { sent: false, detail: 'RESEND_API_KEY not configured' };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) {
    return { sent: false, detail: `Resend error ${res.status}: ${await res.text()}` };
  }
  return { sent: true, detail: 'ok' };
}
