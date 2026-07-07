'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireTeam } from '@/lib/auth';
import { DASHBOARD_WIDGETS, SECTIONS } from '@/lib/widgets/registry';
import type { Platform, SectionKey } from '@/lib/types';

/**
 * All admin mutations live here. Every action:
 *  1. verifies the caller is internal team (requireTeam),
 *  2. runs under the caller's RLS-scoped client (team policies),
 *  3. writes an audit_log entry via the log_audit definer function.
 */

async function audit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  action: string,
  targetType: string,
  targetId: string,
  meta: Record<string, unknown> = {},
) {
  await supabase.rpc('log_audit', {
    p_action: action,
    p_target_type: targetType,
    p_target_id: targetId,
    p_meta: meta,
  });
}

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '').trim();
}

function num(formData: FormData, key: string): number {
  const v = Number(formData.get(key));
  return Number.isFinite(v) ? v : 0;
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'client';
}

// ---------- Clients ----------

export async function createClientRecord(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const name = str(formData, 'name');
  if (!name) redirect('/admin/clients?error=Name%20is%20required');

  const { data, error } = await supabase
    .from('clients')
    .insert({
      name,
      slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`,
      currency: str(formData, 'currency') || 'ZAR',
    })
    .select('id')
    .single();
  if (error || !data) redirect(`/admin/clients?error=${encodeURIComponent(error?.message ?? 'Failed')}`);

  // Seed section defaults: social planner is opt-in, the rest opt-out.
  await supabase.from('client_sections').insert(
    SECTIONS.map((s) => ({ client_id: data.id, section_key: s.key, enabled: s.key !== 'social_planner' })),
  );
  // Seed widget defaults from the registry.
  await supabase.from('client_widgets').insert(
    DASHBOARD_WIDGETS.map((w, i) => ({
      client_id: data.id,
      widget_key: w.key,
      enabled: w.defaultEnabled,
      position: i,
    })),
  );

  await audit(supabase, 'client.create', 'client', data.id, { name });
  revalidatePath('/admin/clients');
  redirect(`/admin/clients/${data.id}`);
}

export async function updateClientDetails(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'client_id');

  const patch = {
    name: str(formData, 'name'),
    currency: str(formData, 'currency') || 'ZAR',
    slack_channel_url: str(formData, 'slack_channel_url') || null,
    meeting_booking_url: str(formData, 'meeting_booking_url') || null,
    notes: str(formData, 'notes') || null,
    status: str(formData, 'status') === 'archived' ? 'archived' : 'active',
  };
  const { error } = await supabase.from('clients').update(patch).eq('id', id);
  if (!error) await audit(supabase, 'client.update', 'client', id, patch);
  revalidatePath(`/admin/clients/${id}`);
}

// ---------- Access (approved emails + memberships) ----------

export async function addAllowedEmail(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');
  const email = str(formData, 'email').toLowerCase();
  if (!email.includes('@')) return;

  const { error } = await supabase.from('client_allowed_emails').insert({ client_id: clientId, email });
  if (!error) await audit(supabase, 'access.email_approved', 'client', clientId, { email });
  revalidatePath(`/admin/clients/${clientId}`);
}

export async function removeAllowedEmail(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const clientId = str(formData, 'client_id');
  const email = str(formData, 'email').toLowerCase();

  await supabase.from('client_allowed_emails').delete().eq('id', id);
  // Approved-email removal also revokes the linked user's membership.
  const { data: user } = await supabase.from('profiles').select('id').ilike('email', email).maybeSingle();
  if (user) {
    await supabase.from('client_members').delete().eq('client_id', clientId).eq('user_id', user.id);
  }
  await audit(supabase, 'access.email_removed', 'client', clientId, { email });
  revalidatePath(`/admin/clients/${clientId}`);
}

// ---------- Sections + widgets ----------

export async function toggleSection(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');
  const sectionKey = str(formData, 'section_key') as SectionKey;
  const enabled = formData.get('enabled') === 'true';

  await supabase
    .from('client_sections')
    .upsert({ client_id: clientId, section_key: sectionKey, enabled }, { onConflict: 'client_id,section_key' });
  await audit(supabase, 'client.section_toggle', 'client', clientId, { sectionKey, enabled });
  revalidatePath(`/admin/clients/${clientId}`);
}

export async function toggleWidget(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');
  const widgetKey = str(formData, 'widget_key');
  const enabled = formData.get('enabled') === 'true';

  await supabase
    .from('client_widgets')
    .upsert(
      { client_id: clientId, widget_key: widgetKey, enabled, position: num(formData, 'position') },
      { onConflict: 'client_id,widget_key' },
    );
  await audit(supabase, 'client.widget_toggle', 'client', clientId, { widgetKey, enabled });
  revalidatePath(`/admin/clients/${clientId}`);
}

// ---------- Data connections ----------

export async function upsertConnection(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');
  const provider = str(formData, 'provider');
  const credentialsRaw = str(formData, 'credentials');

  let credentials: Record<string, unknown> = {};
  if (credentialsRaw) {
    try {
      credentials = JSON.parse(credentialsRaw);
    } catch {
      redirect(`/admin/clients/${clientId}?error=${encodeURIComponent('Credentials must be valid JSON')}`);
    }
  }

  await supabase.from('data_connections').upsert(
    {
      client_id: clientId,
      provider,
      display_name: str(formData, 'display_name') || null,
      account_ref: str(formData, 'account_ref') || null,
      ...(credentialsRaw ? { credentials } : {}),
      status: str(formData, 'status') || 'disconnected',
    },
    { onConflict: 'client_id,provider' },
  );
  // Never log credential contents — only that they changed.
  await audit(supabase, 'connection.upsert', 'client', clientId, {
    provider,
    credentialsChanged: Boolean(credentialsRaw),
  });
  revalidatePath(`/admin/clients/${clientId}`);
}

// ---------- Budgets ----------

export async function upsertBudget(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');
  const platform = str(formData, 'platform') as Platform;

  await supabase
    .from('client_budgets')
    .upsert(
      { client_id: clientId, platform, monthly_budget: num(formData, 'monthly_budget') },
      { onConflict: 'client_id,platform' },
    );
  await audit(supabase, 'budget.upsert', 'client', clientId, { platform });
  revalidatePath(`/admin/clients/${clientId}`);
}

// ---------- Manual metrics ----------

export async function upsertDailyMetrics(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');
  const platform = str(formData, 'platform') as Platform;
  const date = str(formData, 'date');
  if (!date) return;

  const row = {
    client_id: clientId,
    platform,
    date,
    spend: num(formData, 'spend'),
    revenue: num(formData, 'revenue'),
    impressions: num(formData, 'impressions'),
    clicks: num(formData, 'clicks'),
    conversions: num(formData, 'conversions'),
    leads: num(formData, 'leads'),
    source: 'manual' as const,
  };
  const { error } = await supabase.from('metrics_daily').upsert(row, { onConflict: 'client_id,platform,date' });
  if (!error) await audit(supabase, 'metrics.manual_entry', 'client', clientId, { platform, date });
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function deleteDailyMetrics(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const clientId = str(formData, 'client_id');
  await supabase.from('metrics_daily').delete().eq('id', id);
  await audit(supabase, 'metrics.delete', 'metrics_daily', id, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function addCampaignMetric(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');

  const { error } = await supabase.from('campaign_metrics').insert({
    client_id: clientId,
    platform: str(formData, 'platform') as Platform,
    kind: str(formData, 'kind') === 'ad' ? 'ad' : 'campaign',
    name: str(formData, 'name'),
    period_start: str(formData, 'period_start'),
    period_end: str(formData, 'period_end'),
    spend: num(formData, 'spend'),
    revenue: num(formData, 'revenue'),
    impressions: num(formData, 'impressions'),
    clicks: num(formData, 'clicks'),
    conversions: num(formData, 'conversions'),
    notes: str(formData, 'notes') || null,
    source: 'manual',
  });
  if (!error) await audit(supabase, 'campaign_metric.add', 'client', clientId, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function deleteCampaignMetric(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const clientId = str(formData, 'client_id');
  await supabase.from('campaign_metrics').delete().eq('id', id);
  await audit(supabase, 'campaign_metric.delete', 'campaign_metrics', id, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function addHighlight(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');

  const { error } = await supabase.from('highlights').insert({
    client_id: clientId,
    month: str(formData, 'month') + '-01',
    kind: str(formData, 'kind') === 'whats_working' ? 'whats_working' : 'highlight',
    title: str(formData, 'title'),
    body: str(formData, 'body') || null,
    position: num(formData, 'position'),
  });
  if (!error) await audit(supabase, 'highlight.add', 'client', clientId, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function deleteHighlight(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const clientId = str(formData, 'client_id');
  await supabase.from('highlights').delete().eq('id', id);
  await audit(supabase, 'highlight.delete', 'highlights', id, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function addClientRequest(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');

  await supabase.from('client_requests').insert({
    client_id: clientId,
    title: str(formData, 'title'),
    status: str(formData, 'status') || 'open',
    due_date: str(formData, 'due_date') || null,
    source: 'manual',
  });
  await audit(supabase, 'request.add', 'client', clientId, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function deleteClientRequest(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const clientId = str(formData, 'client_id');
  await supabase.from('client_requests').delete().eq('id', id);
  await audit(supabase, 'request.delete', 'client_requests', id, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function addScheduledPost(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');

  await supabase.from('scheduled_posts').insert({
    client_id: clientId,
    platform: str(formData, 'platform'),
    scheduled_at: str(formData, 'scheduled_at'),
    caption: str(formData, 'caption') || null,
    media_url: str(formData, 'media_url') || null,
    status: str(formData, 'status') || 'scheduled',
    source: 'manual',
  });
  await audit(supabase, 'post.add', 'client', clientId, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

export async function deleteScheduledPost(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const clientId = str(formData, 'client_id');
  await supabase.from('scheduled_posts').delete().eq('id', id);
  await audit(supabase, 'post.delete', 'scheduled_posts', id, {});
  revalidatePath(`/admin/clients/${clientId}/metrics`);
}

// ---------- Report templates ----------

export async function saveTemplate(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const widgetKeys = formData.getAll('widget_keys').map(String);

  const row = {
    name: str(formData, 'name'),
    description: str(formData, 'description') || null,
    client_id: str(formData, 'client_id') || null,
    widgets: widgetKeys.map((key) => ({ key })),
  };

  if (id) {
    await supabase.from('report_templates').update(row).eq('id', id);
    await audit(supabase, 'template.update', 'report_template', id, { name: row.name });
  } else {
    const { data } = await supabase.from('report_templates').insert(row).select('id').single();
    if (data) await audit(supabase, 'template.create', 'report_template', data.id, { name: row.name });
  }
  revalidatePath('/admin/templates');
  redirect('/admin/templates');
}

export async function deleteTemplate(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  await supabase.from('report_templates').delete().eq('id', id);
  await audit(supabase, 'template.delete', 'report_template', id, {});
  revalidatePath('/admin/templates');
}

// ---------- Reports ----------

export async function createReport(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const clientId = str(formData, 'client_id');
  const templateId = str(formData, 'template_id');

  let widgets: { key: string }[] = [{ key: 'report_header' }, { key: 'kpi_summary' }, { key: 'commentary' }];
  if (templateId) {
    const { data: tpl } = await supabase.from('report_templates').select('widgets').eq('id', templateId).single();
    if (tpl?.widgets) widgets = tpl.widgets as { key: string }[];
  }

  const { data, error } = await supabase
    .from('reports')
    .insert({
      client_id: clientId,
      template_id: templateId || null,
      title: str(formData, 'title') || 'Untitled report',
      period_start: str(formData, 'period_start'),
      period_end: str(formData, 'period_end'),
      widgets,
      status: 'draft',
    })
    .select('id')
    .single();
  if (error || !data) redirect(`/admin/reports?error=${encodeURIComponent(error?.message ?? 'Failed')}`);

  await audit(supabase, 'report.create', 'report', data.id, { clientId });
  redirect(`/admin/reports/${data.id}`);
}

export async function updateReport(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const widgetKeys = formData.getAll('widget_keys').map(String);

  // Commentary fields arrive as commentary.<widgetKey> + commentary.overall.
  const commentary: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith('commentary.') && String(value).trim()) {
      commentary[key.slice('commentary.'.length)] = String(value).trim();
    }
  }

  await supabase
    .from('reports')
    .update({
      title: str(formData, 'title'),
      period_start: str(formData, 'period_start'),
      period_end: str(formData, 'period_end'),
      widgets: widgetKeys.map((key) => ({ key })),
      commentary,
    })
    .eq('id', id);
  await audit(supabase, 'report.update', 'report', id, {});
  revalidatePath(`/admin/reports/${id}`);
}

export async function setReportStatus(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  const status = str(formData, 'status');
  if (!['draft', 'published', 'archived'].includes(status)) return;

  await supabase
    .from('reports')
    .update({ status, ...(status === 'published' ? { published_at: new Date().toISOString() } : {}) })
    .eq('id', id);
  await audit(supabase, `report.${status}`, 'report', id, {});
  revalidatePath(`/admin/reports/${id}`);
}

export async function saveReportAsTemplate(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');

  const { data: report } = await supabase.from('reports').select('client_id, title, widgets').eq('id', id).single();
  if (!report) return;

  const { data } = await supabase
    .from('report_templates')
    .insert({
      name: str(formData, 'template_name') || `${report.title} template`,
      client_id: report.client_id, // saved per client
      widgets: report.widgets,
    })
    .select('id')
    .single();
  if (data) await audit(supabase, 'template.create_from_report', 'report_template', data.id, { reportId: id });
  revalidatePath('/admin/templates');
}

export async function deleteReport(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  await supabase.from('reports').delete().eq('id', id);
  await audit(supabase, 'report.delete', 'report', id, {});
  revalidatePath('/admin/reports');
  redirect('/admin/reports');
}

// ---------- Email summary settings ----------

export async function saveEmailSummarySetting(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');

  const recipients = str(formData, 'recipients')
    .split(/[,\n;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));
  const clientIds = formData.getAll('client_ids').map(String).filter(Boolean);

  const row = {
    name: str(formData, 'name') || 'MTD spend summary',
    recipients,
    frequency: (['daily', 'weekly', 'monthly'].includes(str(formData, 'frequency'))
      ? str(formData, 'frequency')
      : 'weekly') as 'daily' | 'weekly' | 'monthly',
    include_all_clients: formData.get('include_all_clients') === 'on',
    client_ids: clientIds,
    enabled: formData.get('enabled') === 'on',
  };

  if (id) {
    await supabase.from('email_summary_settings').update(row).eq('id', id);
    await audit(supabase, 'email_summary.update', 'email_summary_settings', id, { recipients: recipients.length });
  } else {
    const { data } = await supabase.from('email_summary_settings').insert(row).select('id').single();
    if (data) await audit(supabase, 'email_summary.create', 'email_summary_settings', data.id, {});
  }
  revalidatePath('/admin/email-summaries');
}

export async function deleteEmailSummarySetting(formData: FormData): Promise<void> {
  await requireTeam();
  const supabase = await createClient();
  const id = str(formData, 'id');
  await supabase.from('email_summary_settings').delete().eq('id', id);
  await audit(supabase, 'email_summary.delete', 'email_summary_settings', id, {});
  revalidatePath('/admin/email-summaries');
}

// ---------- Team management (super admin) ----------

export async function setUserRole(formData: FormData): Promise<void> {
  const me = await requireTeam();
  if (me.role !== 'super_admin') redirect('/admin/team?error=Super%20admin%20only');

  const supabase = await createClient();
  const userId = str(formData, 'user_id');
  const role = str(formData, 'role');
  if (!['super_admin', 'team_member', 'client'].includes(role)) return;
  if (userId === me.id) redirect('/admin/team?error=You%20cannot%20change%20your%20own%20role');

  await supabase.from('profiles').update({ role }).eq('id', userId);
  await audit(supabase, 'user.role_change', 'profile', userId, { role });
  revalidatePath('/admin/team');
}
