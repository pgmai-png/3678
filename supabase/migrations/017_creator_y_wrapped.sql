-- 017: Atribución de creadores/afiliados para escalar UGC (estilo Cal AI)
begin;

create or replace view analytics.creator_payouts as
select
  ref.id as creator_id,
  ref.username as creator_username,
  count(distinct p.id) as referred_signups,
  count(distinct case when s.plan = 'pro' and s.status in ('active', 'trialing') then s.user_id end) as paying_pro,
  coalesce(sum(case when s.plan = 'pro' and s.status = 'active' then s.price_cents else 0 end), 0) as gross_cents_generated
from public.profiles ref
join public.profiles p on p.referred_by = ref.id
left join public.subscriptions s on s.user_id = p.id
group by ref.id, ref.username
order by paying_pro desc, referred_signups desc;

revoke all on analytics.creator_payouts from public, anon, authenticated;

commit;
