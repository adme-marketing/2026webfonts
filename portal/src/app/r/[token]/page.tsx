import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { loadReportData } from '@/lib/reports';
import { ReportView } from '@/components/ReportView';
import type { Client, Report } from '@/lib/types';

export const metadata = { title: 'Shared report', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Public tokenized report view (for export/share). Only PUBLISHED reports
 * resolve; the token is an unguessable UUID minted per report. Uses the
 * service-role client because viewers are unauthenticated — the token +
 * published check is the access control.
 */
export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID_RE.test(token)) notFound();

  const supabase = createAdminClient();
  const { data: report } = await supabase
    .from('reports')
    .select('*')
    .eq('share_token', token)
    .eq('status', 'published')
    .maybeSingle();
  if (!report) notFound();

  const { data: client } = await supabase.from('clients').select('*').eq('id', report.client_id).single();
  if (!client) notFound();

  const reportData = await loadReportData(supabase, report as Report, client as Client);

  return (
    <main className="mx-auto max-w-4xl px-6 py-10 print:py-0">
      <ReportView data={reportData} />
    </main>
  );
}
