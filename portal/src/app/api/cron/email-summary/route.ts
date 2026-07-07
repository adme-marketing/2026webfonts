import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildSpendSummaryEmail, sendEmail, type ClientSpendRow } from '@/lib/email/spendSummary';
import type { Client, EmailSummarySetting, Platform, PlatformTotals } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Scheduled internal spend summary (Vercel cron, daily). Each configured
 * summary decides for itself whether it is due today (daily / Monday /
 * 1st of month) and is deduped via last_sent_at.
 */
export async function GET(request: Request) {
  const auth = request.headers.get('authorization');
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const { data: settingsData } = await supabase.from('email_summary_settings').select('*').eq('enabled', true);
  const settings = (settingsData ?? []) as EmailSummarySetting[];

  const { data: clientsData } = await supabase.from('clients').select('*').eq('status', 'active').order('name');
  const clients = (clientsData ?? []) as Client[];

  const { data: budgetsData } = await supabase.from('client_budgets').select('client_id, platform, monthly_budget');
  const budgets = (budgetsData ?? []) as { client_id: string; platform: Platform; monthly_budget: number }[];

  const dayOfMonth = now.getUTCDate();
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const paceFactor = dayOfMonth / daysInMonth;

  // Compute MTD rows once for all clients.
  const allRows = new Map<string, ClientSpendRow>();
  for (const client of clients) {
    const { data } = await supabase.rpc('mtd_platform_totals', { target_client: client.id });
    const totals = ((data as PlatformTotals[]) ?? []).map((t) => ({ ...t, spend: Number(t.spend) }));
    const totalSpend = totals.reduce((s, t) => s + t.spend, 0);
    const totalBudget = budgets
      .filter((b) => b.client_id === client.id)
      .reduce((s, b) => s + Number(b.monthly_budget), 0);

    let flag: ClientSpendRow['flag'] = null;
    const expected = totalBudget * paceFactor;
    if (totalBudget > 0 && expected > 0) {
      if (totalSpend > expected * 1.2) flag = 'overspend';
      else if (totalSpend < expected * 0.8) flag = 'underspend';
    }
    allRows.set(client.id, { name: client.name, currency: client.currency, totals, totalSpend, totalBudget, flag });
  }

  const results: Record<string, string> = {};
  for (const setting of settings) {
    // Frequency gate.
    const due =
      setting.frequency === 'daily' ||
      (setting.frequency === 'weekly' && now.getUTCDay() === 1) ||
      (setting.frequency === 'monthly' && dayOfMonth === 1);
    if (!due) {
      results[setting.id] = 'not due';
      continue;
    }
    if (setting.last_sent_at && setting.last_sent_at.slice(0, 10) === todayStr) {
      results[setting.id] = 'already sent today';
      continue;
    }
    if (setting.recipients.length === 0) {
      results[setting.id] = 'no recipients';
      continue;
    }

    const rows = clients
      .filter((c) => setting.include_all_clients || setting.client_ids.includes(c.id))
      .map((c) => allRows.get(c.id)!)
      .filter(Boolean);
    if (rows.length === 0) {
      results[setting.id] = 'no clients';
      continue;
    }

    const { subject, html } = buildSpendSummaryEmail(rows);
    const { sent, detail } = await sendEmail(setting.recipients, subject, html);
    if (sent) {
      await supabase.from('email_summary_settings').update({ last_sent_at: now.toISOString() }).eq('id', setting.id);
      await supabase.rpc('log_audit', {
        p_action: 'email_summary.sent',
        p_target_type: 'email_summary_settings',
        p_target_id: setting.id,
        p_meta: { recipients: setting.recipients.length, clients: rows.length },
      });
    }
    results[setting.id] = detail;
  }

  return NextResponse.json({ ok: true, results });
}
