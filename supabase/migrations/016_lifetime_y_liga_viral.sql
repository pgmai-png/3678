-- 016: Plan Founder Lifetime (pago único) para flujo de caja Día 1
begin;

do $$
declare c text;
begin
  select conname into c from pg_constraint
  where conrelid = 'public.subscriptions'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%billing_interval%';
  if c is not null then execute format('alter table public.subscriptions drop constraint %I', c); end if;
end $$;

alter table public.subscriptions
  add constraint subscriptions_billing_interval_check
    check (billing_interval is null or billing_interval in ('month', 'year', 'lifetime'));

drop view if exists analytics.profit_metrics;
create or replace view analytics.profit_metrics as
select
  (select count(*) from public.profiles) as total_users,
  (select count(*) from public.subscriptions where plan = 'pro' and status = 'active' and billing_interval <> 'lifetime') as active_pro_sub,
  (select count(*) from public.subscriptions where plan = 'pro' and status = 'active' and billing_interval = 'lifetime') as lifetime_founders,
  (select count(*) from public.subscriptions where plan = 'pro' and status = 'trialing') as trialing_pro,
  coalesce((select sum(
    case when billing_interval = 'year' then round(price_cents / 12.0)
         when billing_interval = 'month' then price_cents
         else 0 end
  ) from public.subscriptions where plan = 'pro' and status = 'active'), 0) as mrr_cents_gross,
  coalesce((select sum(price_cents) from public.subscriptions where plan = 'pro' and billing_interval = 'lifetime'), 0) as lifetime_cents_gross,
  (select count(distinct user_id) from public.entries where day = (now() at time zone 'Europe/Madrid')::date) as dau_today;

revoke all on analytics.profit_metrics from public, anon, authenticated;

commit;
