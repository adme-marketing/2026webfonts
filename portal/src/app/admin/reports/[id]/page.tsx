import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { loadReportData } from '@/lib/reports';
import { ReportView } from '@/components/ReportView';
import { Badge, Card, btnGhost, btnPrimary, inputCls } from '@/components/ui';
import { REPORT_WIDGETS } from '@/lib/widgets/registry';
import { deleteReport, saveReportAsTemplate, setReportStatus, updateReport } from '@/app/admin/actions';
import type { Client, Report } from '@/lib/types';

export const metadata = { title: 'Report builder' };
export const dynamic = 'force-dynamic';

export default async function ReportBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireTeam();
  const { id } = await params;
  const supabase = await createClient();

  const { data: reportData } = await supabase.from('reports').select('*').eq('id', id).maybeSingle();
  if (!reportData) notFound();
  const report = reportData as Report;

  const { data: clientData } = await supabase.from('clients').select('*').eq('id', report.client_id).single();
  const client = clientData as Client;

  const data = await loadReportData(supabase, report, client);
  const commentary = report.commentary ?? {};
  const activeKeys = report.widgets.map((w) => w.key);
  const shareUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/r/${report.share_token}`;

  // Commentary boxes for content widgets only.
  const commentableKeys = activeKeys.filter((k) => !['report_header', 'commentary'].includes(k));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{report.title}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {client.name} · <Badge tone={report.status === 'published' ? 'good' : 'neutral'}>{report.status}</Badge>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {report.status === 'published' ? (
            <>
              <a href={shareUrl} target="_blank" rel="noreferrer" className={btnGhost}>
                Open share link ↗
              </a>
              <form action={setReportStatus}>
                <input type="hidden" name="id" value={report.id} />
                <input type="hidden" name="status" value="draft" />
                <button className={btnGhost}>Unpublish</button>
              </form>
            </>
          ) : (
            <form action={setReportStatus}>
              <input type="hidden" name="id" value={report.id} />
              <input type="hidden" name="status" value="published" />
              <button className={btnPrimary}>Publish to client</button>
            </form>
          )}
          <form action={deleteReport}>
            <input type="hidden" name="id" value={report.id} />
            <button className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
              Delete
            </button>
          </form>
        </div>
      </div>

      {report.status === 'published' && (
        <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">
          Published — visible in {client.name}&apos;s portal, and shareable/printable at{' '}
          <code className="rounded bg-white/60 px-1">{shareUrl}</code> (use the browser&apos;s Print → PDF to export).
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[24rem_1fr]">
        {/* Builder controls */}
        <div className="space-y-6">
          <Card title="Report settings">
            <form action={updateReport} className="space-y-3">
              <input type="hidden" name="id" value={report.id} />
              <label className="block text-sm font-medium">
                Title
                <input name="title" defaultValue={report.title} required className={`${inputCls} mt-1`} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm font-medium">
                  From
                  <input name="period_start" type="date" defaultValue={report.period_start} className={`${inputCls} mt-1`} />
                </label>
                <label className="block text-sm font-medium">
                  To
                  <input name="period_end" type="date" defaultValue={report.period_end} className={`${inputCls} mt-1`} />
                </label>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">Widgets</legend>
                <div className="space-y-1">
                  {REPORT_WIDGETS.map((w) => (
                    <label key={w.key} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="widget_keys" value={w.key} defaultChecked={activeKeys.includes(w.key)} />
                      {w.name}
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-medium">Commentary</legend>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Overall commentary
                  <textarea
                    name="commentary.overall"
                    rows={4}
                    defaultValue={commentary.overall ?? ''}
                    className={`${inputCls} mt-1`}
                    placeholder="Summary for the client…"
                  />
                </label>
                {commentableKeys.map((k) => (
                  <label key={k} className="mt-2 block text-xs font-medium text-[var(--text-secondary)]">
                    Note under “{REPORT_WIDGETS.find((w) => w.key === k)?.name ?? k}”
                    <textarea
                      name={`commentary.${k}`}
                      rows={2}
                      defaultValue={commentary[k] ?? ''}
                      className={`${inputCls} mt-1`}
                    />
                  </label>
                ))}
              </fieldset>

              <button className={btnPrimary}>Save draft</button>
            </form>
          </Card>

          <Card title="Save as template">
            <form action={saveReportAsTemplate} className="flex gap-2">
              <input type="hidden" name="id" value={report.id} />
              <input name="template_name" placeholder={`${client.name} monthly template`} className={inputCls} />
              <button className={btnGhost}>Save</button>
            </form>
            <p className="mt-2 text-xs text-[var(--text-muted)]">Saves this widget layout as a template for {client.name}.</p>
          </Card>
        </div>

        {/* Live preview */}
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Live preview (what the client sees)
          </div>
          <div className="rounded-xl border border-black/10 bg-white p-6">
            <ReportView data={data} />
          </div>
        </div>
      </div>
    </div>
  );
}
