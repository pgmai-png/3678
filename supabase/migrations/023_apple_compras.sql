-- 023 · Compras de Apple (App Store) como origen de 3678% Pro
-- La función «apple» escribe estas filas con service_role tras verificar la firma de Apple.
begin;

do $$
declare c text;
begin
  select conname into c from pg_constraint
  where conrelid = 'public.subscriptions'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%provider%';
  if c is not null then execute format('alter table public.subscriptions drop constraint %I', c); end if;
end $$;
alter table public.subscriptions
  add constraint subscriptions_provider_check check (provider in ('stripe', 'manual', 'apple'));

-- Buscar por la suscripción de Apple (originalTransactionId) para impedir que se use en dos cuentas
create index if not exists subscriptions_subscription_id on public.subscriptions(subscription_id);

commit;
