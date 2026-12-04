-- 013: Analytics propio (sin cookies de terceros) + base de suscripciones Pro (Stripe-ready)
begin;

-- 1. Eventos de embudo y retención (first-party)
create table if not exists public.events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  props jsonb not null default '{}'::jsonb,
  day date not null default ((now() at time zone 'Europe/Madrid')::date),
  created_at timestamptz not null default now()
);
create index if not exists events_name_day_idx on public.events (name, day);
create index if not exists events_user_day_idx on public.events (user_id, day);
alter table public.events enable row level security;

drop policy if exists "events_insert_own" on public.events;
create policy "events_insert_own" on public.events for insert
  with check (auth.uid() is not null and user_id = auth.uid());

create or replace function public.track_event(p_name text, p_props jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.events(user_id, name, props)
  values (auth.uid(), left(trim(p_name), 40), coalesce(p_props, '{}'::jsonb));
end $$;

-- 2. Suscripciones Pro (Stripe-ready; el cliente solo puede leer su propio estado)
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'inactive' check (status in ('inactive', 'trialing', 'active', 'past_due', 'canceled')),
  provider text not null default 'stripe' check (provider in ('stripe', 'manual')),
  customer_id text,
  subscription_id text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own" on public.subscriptions for select
  using (auth.uid() = user_id);

create or replace function public.is_pro(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.subscriptions
    where user_id = p_uid and plan = 'pro' and status in ('trialing', 'active')
      and (current_period_end is null or current_period_end > now())
  )
$$;

revoke execute on function public.track_event(text, jsonb) from public, anon;
grant execute on function public.track_event(text, jsonb) to authenticated;
revoke execute on function public.is_pro(uuid) from public, anon;
grant execute on function public.is_pro(uuid) to authenticated;

commit;
