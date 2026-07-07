-- ============================================================
-- ADMe Client Portal — initial schema
-- Multi-tenant client reporting portal with strict RLS.
-- Roles: super_admin, team_member (internal), client (external).
-- Clients may only ever read rows scoped to clients they are
-- members of; all writes go through the internal team.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.user_role as enum ('super_admin', 'team_member', 'client');
create type public.report_status as enum ('draft', 'published', 'archived');
create type public.metric_platform as enum ('meta', 'google', 'tiktok', 'pinterest', 'takealot', 'other');
create type public.connection_status as enum ('disconnected', 'connected', 'error');
create type public.email_frequency as enum ('daily', 'weekly', 'monthly');

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role public.user_role not null default 'client',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Clients ----------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  status text not null default 'active' check (status in ('active', 'archived')),
  logo_url text,
  currency text not null default 'ZAR',
  slack_channel_url text,
  meeting_booking_url text,
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Which portal users belong to which client.
create table public.client_members (
  client_id uuid not null references public.clients (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (client_id, user_id)
);

-- Approved email addresses; on signup a matching user is
-- auto-linked to the client (see handle_new_user trigger).
create table public.client_allowed_emails (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  email text not null,
  added_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create unique index client_allowed_emails_unique on public.client_allowed_emails (client_id, lower(email));

-- ---------- Section + widget configuration ----------
-- Section keys: 'paid_media', 'social_planner', 'reports'.
create table public.client_sections (
  client_id uuid not null references public.clients (id) on delete cascade,
  section_key text not null,
  enabled boolean not null default true,
  primary key (client_id, section_key)
);

-- Widget keys come from the code-level registry (src/lib/widgets/registry.ts).
create table public.client_widgets (
  client_id uuid not null references public.clients (id) on delete cascade,
  widget_key text not null,
  enabled boolean not null default false,
  position integer not null default 0,
  settings jsonb not null default '{}'::jsonb,
  primary key (client_id, widget_key)
);

-- ---------- Data source connections ----------
-- Credentials are stored server-side only. RLS denies clients entirely;
-- the credentials column is only read by server code using the service
-- role (background jobs / integration layer). Never expose to the browser.
create table public.data_connections (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  provider text not null check (provider in (
    'meta_ads', 'google_ads', 'tiktok_ads', 'pinterest_ads', 'takealot_ads',
    'notion', 'rella', 'other'
  )),
  display_name text,
  account_ref text,                          -- e.g. ad account id / Notion database id
  credentials jsonb not null default '{}'::jsonb,
  status public.connection_status not null default 'disconnected',
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, provider)
);

-- ---------- Metrics ----------
-- Daily platform metrics. source = 'manual' (Phase 2) or 'api' (Phase 3+).
create table public.metrics_daily (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  platform public.metric_platform not null,
  date date not null,
  spend numeric(14, 2) not null default 0,
  revenue numeric(14, 2) not null default 0,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  conversions numeric(12, 2) not null default 0,
  leads numeric(12, 2) not null default 0,
  source text not null default 'manual' check (source in ('manual', 'api')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, platform, date)
);
create index metrics_daily_client_date on public.metrics_daily (client_id, date desc);

-- Top campaigns / ads (kind distinguishes them) for a period.
create table public.campaign_metrics (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  platform public.metric_platform not null,
  kind text not null default 'campaign' check (kind in ('campaign', 'ad')),
  name text not null,
  period_start date not null,
  period_end date not null,
  spend numeric(14, 2) not null default 0,
  revenue numeric(14, 2) not null default 0,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  conversions numeric(12, 2) not null default 0,
  notes text,
  source text not null default 'manual' check (source in ('manual', 'api')),
  created_at timestamptz not null default now()
);
create index campaign_metrics_client_period on public.campaign_metrics (client_id, period_start desc);

-- Monthly budgets per platform — drives overspend/underspend flags.
create table public.client_budgets (
  client_id uuid not null references public.clients (id) on delete cascade,
  platform public.metric_platform not null,
  monthly_budget numeric(14, 2) not null default 0,
  primary key (client_id, platform)
);

-- Key performance highlights + "What's working" creative insights.
create table public.highlights (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  month date not null,                        -- first day of the month
  kind text not null default 'highlight' check (kind in ('highlight', 'whats_working')),
  title text not null,
  body text,
  position integer not null default 0,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index highlights_client_month on public.highlights (client_id, month desc);

-- Cache of client requests pulled from Notion (Phase 4). Manual rows allowed meanwhile.
create table public.client_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null,
  status text not null default 'open',
  due_date date,
  external_ref text,                          -- Notion page id once synced
  source text not null default 'manual' check (source in ('manual', 'notion')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Cache of scheduled social posts pulled from Rella (Phase 4).
create table public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  platform text not null,
  scheduled_at timestamptz not null,
  caption text,
  media_url text,
  status text not null default 'scheduled',
  external_ref text,                          -- Rella post id once synced
  source text not null default 'manual' check (source in ('manual', 'rella')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index scheduled_posts_client_time on public.scheduled_posts (client_id, scheduled_at);

-- ---------- Reporting ----------
-- widgets jsonb: ordered array of { key, settings } from the report widget registry.
create table public.report_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  client_id uuid references public.clients (id) on delete cascade,  -- null = global template
  widgets jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  template_id uuid references public.report_templates (id) on delete set null,
  title text not null,
  period_start date not null,
  period_end date not null,
  status public.report_status not null default 'draft',
  widgets jsonb not null default '[]'::jsonb,
  commentary jsonb not null default '{}'::jsonb,  -- { overall: text, [widgetKey]: text }
  share_token uuid not null default gen_random_uuid(),
  published_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reports_client on public.reports (client_id, created_at desc);

-- ---------- Internal spend email summaries ----------
create table public.email_summary_settings (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'MTD spend summary',
  recipients text[] not null default '{}',
  frequency public.email_frequency not null default 'weekly',
  include_all_clients boolean not null default true,
  client_ids uuid[] not null default '{}',
  enabled boolean not null default true,
  last_sent_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Audit log ----------
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_email text,
  action text not null,
  target_type text,
  target_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Helper functions
-- ============================================================

create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_team()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.current_user_role() in ('super_admin', 'team_member'), false);
$$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.current_user_role() = 'super_admin', false);
$$;

create or replace function public.is_member_of(target_client uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.client_members
    where client_id = target_client and user_id = auth.uid()
  );
$$;

-- Section gate used by client-readable policies: clients only see data for
-- sections that are enabled for them (missing row = enabled by default).
create or replace function public.section_enabled(target_client uuid, section text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select enabled from public.client_sections
      where client_id = target_client and section_key = section),
    true
  );
$$;

-- ============================================================
-- New-user handling: create profile, auto-link approved emails
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''));

  -- Link to every client that approved this email address.
  insert into public.client_members (client_id, user_id)
  select cae.client_id, new.id
  from public.client_allowed_emails cae
  where lower(cae.email) = lower(new.email)
  on conflict do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- If an email is approved after the user already signed up, link immediately.
create or replace function public.handle_allowed_email_added()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.client_members (client_id, user_id)
  select new.client_id, p.id
  from public.profiles p
  where lower(p.email) = lower(new.email)
  on conflict do nothing;
  return new;
end;
$$;

create trigger on_allowed_email_added
  after insert on public.client_allowed_emails
  for each row execute function public.handle_allowed_email_added();

-- updated_at maintenance
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'clients', 'data_connections', 'metrics_daily',
    'client_requests', 'scheduled_posts', 'report_templates', 'reports',
    'email_summary_settings'
  ] loop
    execute format(
      'create trigger touch_%1$s before update on public.%1$s
         for each row execute function public.touch_updated_at()', t);
  end loop;
end;
$$;

-- ============================================================
-- Row-level security
-- ============================================================

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.client_members enable row level security;
alter table public.client_allowed_emails enable row level security;
alter table public.client_sections enable row level security;
alter table public.client_widgets enable row level security;
alter table public.data_connections enable row level security;
alter table public.metrics_daily enable row level security;
alter table public.campaign_metrics enable row level security;
alter table public.client_budgets enable row level security;
alter table public.highlights enable row level security;
alter table public.client_requests enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.report_templates enable row level security;
alter table public.reports enable row level security;
alter table public.email_summary_settings enable row level security;
alter table public.audit_log enable row level security;

-- profiles
create policy "profiles: read own" on public.profiles
  for select using (id = auth.uid());
create policy "profiles: team reads all" on public.profiles
  for select using (public.is_team());
create policy "profiles: update own (not role)" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid()));
create policy "profiles: super admin manages" on public.profiles
  for update using (public.is_super_admin()) with check (public.is_super_admin());

-- clients
create policy "clients: team full access" on public.clients
  for all using (public.is_team()) with check (public.is_team());
create policy "clients: members read own" on public.clients
  for select using (public.is_member_of(id));

-- client_members
create policy "client_members: team full access" on public.client_members
  for all using (public.is_team()) with check (public.is_team());
create policy "client_members: read own memberships" on public.client_members
  for select using (user_id = auth.uid());

-- client_allowed_emails — internal only
create policy "allowed_emails: team only" on public.client_allowed_emails
  for all using (public.is_team()) with check (public.is_team());

-- client_sections
create policy "sections: team full access" on public.client_sections
  for all using (public.is_team()) with check (public.is_team());
create policy "sections: members read own" on public.client_sections
  for select using (public.is_member_of(client_id));

-- client_widgets
create policy "widgets: team full access" on public.client_widgets
  for all using (public.is_team()) with check (public.is_team());
create policy "widgets: members read own" on public.client_widgets
  for select using (public.is_member_of(client_id));

-- data_connections — clients must never see these (credentials live here)
create policy "connections: team only" on public.data_connections
  for all using (public.is_team()) with check (public.is_team());

-- metrics
create policy "metrics: team full access" on public.metrics_daily
  for all using (public.is_team()) with check (public.is_team());
create policy "metrics: members read own" on public.metrics_daily
  for select using (public.is_member_of(client_id) and public.section_enabled(client_id, 'paid_media'));

create policy "campaigns: team full access" on public.campaign_metrics
  for all using (public.is_team()) with check (public.is_team());
create policy "campaigns: members read own" on public.campaign_metrics
  for select using (public.is_member_of(client_id) and public.section_enabled(client_id, 'paid_media'));

-- budgets — internal only (drives internal overspend alerts)
create policy "budgets: team only" on public.client_budgets
  for all using (public.is_team()) with check (public.is_team());

-- highlights
create policy "highlights: team full access" on public.highlights
  for all using (public.is_team()) with check (public.is_team());
create policy "highlights: members read own" on public.highlights
  for select using (public.is_member_of(client_id));

-- client_requests
create policy "requests: team full access" on public.client_requests
  for all using (public.is_team()) with check (public.is_team());
create policy "requests: members read own" on public.client_requests
  for select using (public.is_member_of(client_id));

-- scheduled_posts (social planner is optional per client)
create policy "posts: team full access" on public.scheduled_posts
  for all using (public.is_team()) with check (public.is_team());
create policy "posts: members read own" on public.scheduled_posts
  for select using (public.is_member_of(client_id) and public.section_enabled(client_id, 'social_planner'));

-- report templates — internal only
create policy "templates: team only" on public.report_templates
  for all using (public.is_team()) with check (public.is_team());

-- reports — clients read their own published reports only
create policy "reports: team full access" on public.reports
  for all using (public.is_team()) with check (public.is_team());
create policy "reports: members read published" on public.reports
  for select using (public.is_member_of(client_id) and status = 'published');

-- email summary settings — internal only
create policy "email_settings: team only" on public.email_summary_settings
  for all using (public.is_team()) with check (public.is_team());

-- audit log — super admins read; inserts happen via definer function
create policy "audit: super admin reads" on public.audit_log
  for select using (public.is_super_admin());

create or replace function public.log_audit(
  p_action text,
  p_target_type text default null,
  p_target_id text default null,
  p_meta jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, actor_email, action, target_type, target_id, meta)
  values (
    auth.uid(),
    (select email from public.profiles where id = auth.uid()),
    p_action, p_target_type, p_target_id, coalesce(p_meta, '{}'::jsonb)
  );
end;
$$;

-- ============================================================
-- Aggregate helper used by dashboards: month-to-date totals per
-- platform for a client. SECURITY INVOKER — RLS still applies.
-- ============================================================
create or replace function public.mtd_platform_totals(target_client uuid, as_of date default current_date)
returns table (
  platform public.metric_platform,
  spend numeric,
  revenue numeric,
  impressions bigint,
  clicks bigint,
  conversions numeric,
  leads numeric
)
language sql stable
as $$
  select m.platform,
         coalesce(sum(m.spend), 0),
         coalesce(sum(m.revenue), 0),
         coalesce(sum(m.impressions), 0)::bigint,
         coalesce(sum(m.clicks), 0)::bigint,
         coalesce(sum(m.conversions), 0),
         coalesce(sum(m.leads), 0)
  from public.metrics_daily m
  where m.client_id = target_client
    and m.date >= date_trunc('month', as_of)::date
    and m.date <= as_of
  group by m.platform
  order by 2 desc;
$$;
