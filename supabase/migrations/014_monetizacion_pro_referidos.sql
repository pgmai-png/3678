-- 014: Monetización Pro completa (Stripe + MRR), bonus_freezes, referidos anti-abuso y métricas privadas
begin;

-- 1. Ampliar subscriptions para estados reales de Stripe y cálculo de MRR/ARR
do $$
declare c text;
begin
  select conname into c from pg_constraint
  where conrelid = 'public.subscriptions'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%status%';
  if c is not null then execute format('alter table public.subscriptions drop constraint %I', c); end if;
end $$;

alter table public.subscriptions
  add constraint subscriptions_status_check
    check (status in ('inactive', 'trialing', 'active', 'past_due', 'canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused')),
  add column if not exists price_cents int not null default 0,
  add column if not exists billing_interval text check (billing_interval is null or billing_interval in ('month', 'year'));

-- Deduplicación de webhooks Stripe (idempotencia)
create table if not exists public.stripe_events (
  id text primary key,
  type text not null,
  created_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- 2. Comodines extra (por referidos y por Pro) + padrino único
alter table public.profiles
  add column if not exists bonus_freezes smallint not null default 0 check (bonus_freezes between 0 and 50),
  add column if not exists referred_by uuid references auth.users(id) on delete set null;

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_id uuid not null unique references auth.users(id) on delete cascade,
  rewarded boolean not null default false,
  rewarded_at timestamptz,
  created_at timestamptz not null default now(),
  constraint referrals_no_self check (referrer_id <> referred_id)
);
alter table public.referrals enable row level security;
drop policy if exists "referrals_select_own" on public.referrals;
create policy "referrals_select_own" on public.referrals for select
  using (auth.uid() = referrer_id or auth.uid() = referred_id);

-- Registrar padrino una sola vez y premiar cuando el invitado cumpla su primer día (+1 comodín a cada uno, máx 5/mes)
create or replace function public.claim_referral(p_ref text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ref uuid;
  v_goal int;
  v_met boolean := false;
  v_month_cnt int := 0;
  v_row referrals;
begin
  if v_uid is null then raise exception 'sin_sesion'; end if;
  -- Si ya tiene padrino, solo comprueba si toca premiar
  select * into v_row from referrals where referred_id = v_uid;
  if not found then
    if not exists(select 1 from profiles where id = v_uid and created_at >= now() - interval '2 days') then
      return json_build_object('ok', false);
    end if;
    select id into v_ref from profiles where lower(username) = lower(trim(coalesce(p_ref, ''))) limit 1;
    if v_ref is null or v_ref = v_uid then return json_build_object('ok', false); end if;
    update profiles set referred_by = v_ref where id = v_uid and referred_by is null;
    insert into referrals(referrer_id, referred_id) values (v_ref, v_uid) on conflict (referred_id) do nothing;
    select * into v_row from referrals where referred_id = v_uid;
  end if;

  if v_row.id is null or v_row.rewarded then
    return json_build_object('ok', true, 'rewarded', coalesce(v_row.rewarded, false));
  end if;

  select day_goal into v_goal from profiles where id = v_uid;
  select exists(
    select 1 from entries where user_id = v_uid group by day having sum(xp) >= coalesce(v_goal, 50)
  ) into v_met;

  if not v_met then return json_build_object('ok', true, 'rewarded', false); end if;

  select count(*)::int into v_month_cnt from referrals
  where referrer_id = v_row.referrer_id and rewarded
    and rewarded_at >= date_trunc('month', now() at time zone 'Europe/Madrid');

  if v_month_cnt >= 5 then
    update referrals set rewarded = true, rewarded_at = now() where id = v_row.id;
    return json_build_object('ok', true, 'rewarded', false, 'cap', true);
  end if;

  update referrals set rewarded = true, rewarded_at = now() where id = v_row.id and not rewarded;
  if found then
    update profiles set bonus_freezes = least(50, bonus_freezes + 1) where id in (v_row.referrer_id, v_uid);
    return json_build_object('ok', true, 'rewarded', true);
  end if;
  return json_build_object('ok', true, 'rewarded', false);
end $$;

revoke execute on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

-- 3. Esquema privado de analítica de profit (nunca expuesto por API pública)
create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;

create or replace view analytics.profit_metrics as
select
  (select count(*) from public.profiles) as total_users,
  (select count(*) from public.subscriptions where plan = 'pro' and status = 'active') as active_pro,
  (select count(*) from public.subscriptions where plan = 'pro' and status = 'trialing') as trialing_pro,
  coalesce((select sum(
    case when billing_interval = 'year' then round(price_cents / 12.0) else price_cents end
  ) from public.subscriptions where plan = 'pro' and status = 'active'), 0) as mrr_cents_gross,
  (select count(distinct user_id) from public.entries where day = (now() at time zone 'Europe/Madrid')::date) as dau_today;

revoke all on analytics.profit_metrics from public, anon, authenticated;

commit;
