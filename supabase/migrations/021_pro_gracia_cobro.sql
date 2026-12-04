-- 021: Pro durante el periodo de gracia de un cobro fallido
-- Cuando una renovación falla, Stripe pone la suscripción en «past_due» y reintenta el cobro varios días.
-- Mientras tanto se mantiene Pro: quitarlo al primer fallo castiga una tarjeta caducada y provoca bajas.
-- Si Stripe agota los reintentos, la suscripción pasa a «canceled»/«unpaid» y el webhook la deja en Free.
begin;

create or replace function public.is_pro(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.subscriptions
    where user_id = p_uid and plan = 'pro' and status in ('trialing', 'active', 'past_due')
      and (current_period_end is null or current_period_end > now() - interval '3 days')
  )
$$;

revoke execute on function public.is_pro(uuid) from public, anon;
grant execute on function public.is_pro(uuid) to authenticated, service_role;

commit;
