import { notFound } from 'next/navigation';
import { requirePortalContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { loadReportData } from '@/lib/reports';
import { ReportView } from '@/components/ReportView';
import type { Report } from '@/lib/types';

export const metadata = { title: 'Report' };
export const dynamic = 'force-dynamic';

export default async function ClientReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { client } = await requirePortalContext();
  const supabase = await createClient();

  // RLS: clients can only select their own published reports.
  const { data } = await supabase.from('reports').select('*').eq('id', id).eq('client_id', client.id).maybeSingle();
  if (!data) notFound();

  const reportData = await loadReportData(supabase, data as Report, client);
  return <ReportView data={reportData} />;
}
