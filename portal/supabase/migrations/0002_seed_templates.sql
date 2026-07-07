-- Global (client_id = null) starter report templates.
-- Widget keys reference src/lib/widgets/registry.ts (REPORT_WIDGETS).

insert into public.report_templates (name, description, widgets) values
(
  'Monthly Paid Media Report',
  'MTD paid media performance across all connected ad platforms.',
  '[
    {"key": "report_header"},
    {"key": "kpi_summary"},
    {"key": "platform_breakdown"},
    {"key": "top_campaigns"},
    {"key": "top_ads"},
    {"key": "whats_working"},
    {"key": "commentary"}
  ]'::jsonb
),
(
  'Monthly Social Media Report',
  'Scheduled and published social content plus engagement highlights.',
  '[
    {"key": "report_header"},
    {"key": "social_posts"},
    {"key": "highlights"},
    {"key": "commentary"}
  ]'::jsonb
),
(
  'Combined Monthly Marketing Report',
  'Full-funnel monthly overview: paid media, social, and highlights.',
  '[
    {"key": "report_header"},
    {"key": "kpi_summary"},
    {"key": "platform_breakdown"},
    {"key": "top_campaigns"},
    {"key": "social_posts"},
    {"key": "highlights"},
    {"key": "whats_working"},
    {"key": "commentary"}
  ]'::jsonb
),
(
  'Campaign Performance Report',
  'Deep dive into a specific campaign window.',
  '[
    {"key": "report_header"},
    {"key": "kpi_summary"},
    {"key": "top_campaigns"},
    {"key": "top_ads"},
    {"key": "commentary"}
  ]'::jsonb
);
