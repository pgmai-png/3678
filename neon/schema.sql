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
