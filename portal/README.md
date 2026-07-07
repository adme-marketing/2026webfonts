# ADMe Client Portal

Secure multi-client reporting portal for ADMe Marketing — a tailored alternative to AgencyAnalytics, deployed at **clientportal.adme-marketing.com**.

**Stack:** Next.js 15 (App Router, server components + server actions) · Supabase (auth, Postgres, row-level security) · Tailwind CSS · Vercel (hosting + cron).

## What's built (Phases 1–2, with scaffolding for 3–6)

| Area | Status |
|---|---|
| Auth (password + magic link), roles (`super_admin` / `team_member` / `client`) | ✅ |
| Client records, approved-email access, auto-linking on signup | ✅ |
| Client dashboard with modular, per-client-configurable widgets | ✅ |
| Paid Media Performance (platform toggles, MTD KPIs, top campaigns/ads, "What's working") | ✅ |
| Social Media Planner (optional per client — hidden when disabled) | ✅ |
| Report builder: templates, date range, widget toggles, per-widget commentary, draft → publish, tokenized share/print link | ✅ |
| Admin area: client CRUD, section/widget config, connections, budgets, manual data entry, all-client MTD spend overview | ✅ |
| Internal MTD spend email summaries (recipients, frequency, client selection, over/underspend flags) | ✅ |
| Audit log of admin actions (super-admin readable) | ✅ |
| Meta/Google/Notion/Rella providers | 🔜 stubs in `src/lib/integrations/` — wiring points ready |
| AI report commentary | 🔜 Phase 6 (commentary fields already stored per widget) |

## Local development

```bash
cd portal
npm install
cp .env.example .env.local   # fill in Supabase keys
npm run dev
```

## Supabase setup

1. Create a Supabase project.
2. Run the migrations in order in the SQL editor (or `supabase db push`):
   - `supabase/migrations/0001_init.sql` — schema, triggers, RLS policies
   - `supabase/migrations/0002_seed_templates.sql` — the four starter report templates
3. In **Auth → URL configuration** set the site URL to `https://clientportal.adme-marketing.com` and add `/auth/callback` to redirect URLs.
4. Create your own account via the login page (magic link), then promote it in the SQL editor:
   ```sql
   update public.profiles set role = 'super_admin' where email = 'hello@adme-marketing.com';
   ```
   From then on, roles are managed in **Admin → Team**.

## Vercel deployment

1. Import the repo into Vercel; set the **Root Directory** to `portal/`.
2. Add the env vars from `.env.example` (`SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` are server-side secrets — never prefix them with `NEXT_PUBLIC_`).
3. Add the custom domain `clientportal.adme-marketing.com` (CNAME → `cname.vercel-dns.com`).
4. `vercel.json` registers two crons: metric refresh every 6h and the email summary daily at 06:00 UTC. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.
5. Email sending uses [Resend](https://resend.com) — set `RESEND_API_KEY` and verify the `adme-marketing.com` sending domain. Until then, summaries log to the function output instead of sending.

## Security model

- **Row-level security everywhere.** Clients can only `select` rows for clients they are members of; all writes go through team-only policies. The service-role key is used solely in cron routes and the public share view (`src/lib/supabase/admin.ts`, guarded by a `server-only` import).
- **Approved emails gate access.** Signing up is open, but a client user sees nothing until the team approves their email (Admin → client → Access). Approval before or after signup both auto-link via DB triggers.
- **Sections gate data, not just UI.** Disabling e.g. the Social Planner hides the nav *and* blocks the underlying rows at the RLS layer (`section_enabled()` in policies).
- **Credentials never reach the browser.** `data_connections.credentials` is team-write, no client read; integrations run server-side only. (Recommended follow-up: move token payloads into Supabase Vault.)
- **Audit log** (`audit_log`) records admin actions via a `security definer` function; readable by super admins.
- **Verified:** the policies in `0001_init.sql` were smoke-tested against Postgres 16 — tenant isolation, section gating, published-only reports, self-role-escalation rejection, and client write rejection all pass.

## Architecture notes

- **Widgets are a code-level registry** (`src/lib/widgets/registry.ts`) + per-client rows (`client_widgets`). To add a widget: add a registry entry, add a component case in `src/components/widgets/dashboard.tsx` (or `ReportView.tsx` for report widgets), then toggle it on per client in the admin. Unavailable widgets show as "coming soon".
- **Manual first, API later.** Manual entry writes the same tables (`metrics_daily`, `campaign_metrics`, `client_requests`, `scheduled_posts`) that the integrations will upsert into with `source='api'` — so Phases 3–4 don't change any UI.
- **Integrations** implement `MetricsProvider` (`src/lib/integrations/types.ts`) and register in `index.ts`; the `/api/cron/refresh-metrics` job walks connected `data_connections` and syncs. Notion/Rella have their own sync functions for requests/posts.
- **Reports** store an ordered widget list + per-widget commentary JSON. Publishing makes a report visible in the client portal and at `/r/<share_token>` (unguessable UUID, print-to-PDF friendly) for export/sharing.

## Roadmap (remaining phases)

- **Phase 3** — implement `metaAds.ts` / `googleAds.ts` (tokens already stored per client), then TikTok/Pinterest/Takealot.
- **Phase 4** — implement `notion.ts` (requests) and `rella.ts` (scheduled posts) syncs.
- **Phase 5** — already functional with manual budgets; tighten alert thresholds as needed.
- **Phase 6** — AI-drafted commentary: generate drafts from the same `loadReportData()` payload the report renders from, editable in the existing commentary fields.
