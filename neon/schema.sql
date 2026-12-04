-- Neon Serverless Postgres · Almacén analítico anonimizado (cero PII / cero RGPD extra)
-- Pensado para escalar a cero ($0 en reposo) y ejecutar consultas pesadas de cohortes, LTV y profit sin cargar Supabase.

create table if not exists public.kpi_daily (
  day date primary key,
  total_users int not null default 0,
  dau int not null default 0,
  active_pro int not null default 0,
  trialing_pro int not null default 0,
  mrr_cents_gross bigint not null default 0,
  ai_calls int not null default 0,
  synced_at timestamptz not null default now()
);

create table if not exists public.funnel_events_anon (
  id bigint generated always as identity primary key,
  user_hash text not null, -- SHA-256 irreversible del user_id
  name text not null,
  day date not null,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null
);
create index if not exists funnel_events_day_name_idx on public.funnel_events_anon (day, name);

-- Vistas listas para analizar embudo y márgenes en Neon SQL Editor
create or replace view public.v_funnel_daily as
select
  day,
  count(distinct case when name = 'app_open' then user_hash end) as openers,
  count(distinct case when name = 'onboarding_done' then user_hash end) as onboarded,
  count(distinct case when name = 'day_met' then user_hash end) as day_met_users,
  count(distinct case when name = 'share_card' then user_hash end) as sharers,
  count(distinct case when name = 'pro_view' then user_hash end) as pro_viewers,
  count(distinct case when name = 'pro_cta' then user_hash end) as pro_intent
from public.funnel_events_anon
group by day
order by day desc;

create or replace view public.v_unit_economics as
select
  day,
  total_users,
  dau,
  active_pro,
  trialing_pro,
  round(mrr_cents_gross / 100.0, 2) as mrr_eur_gross,
  round((mrr_cents_gross / 100.0) * 12, 2) as arr_eur_gross,
  ai_calls,
  round(ai_calls * 0.0002, 2) as est_ai_cost_eur
from public.kpi_daily
order by day desc;
