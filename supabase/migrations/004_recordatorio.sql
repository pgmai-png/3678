-- 3678% · recordatorio diario por notificación push
-- Un reloj (pg_cron) llama cada hora a la Edge Function «avisos», que avisa a quien aún no ha
-- llegado a su mínimo y tiene el aviso a esa hora (Madrid). Los secretos (clave VAPID y el del
-- reloj) se generan y viven en la BD, en una tabla sin acceso para el navegador.
begin;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ─── Preferencias ─────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists remind boolean not null default false,
  add column if not exists remind_hour smallint not null default 21 check (remind_hour between 6 and 23);

-- ─── Suscripciones push (una por navegador) ───────────────────────────────────
create table if not exists public.push_subs(
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs(user_id);
alter table public.push_subs enable row level security;
drop policy if exists push_own on public.push_subs;
create policy push_own on public.push_subs for select to authenticated using (user_id = auth.uid());

-- ─── Secretos internos (sin políticas: solo service_role y el propio servidor) ─
create table if not exists public.app_secrets(name text primary key, value text not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets(name, value)
values ('cron', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

-- ─── Funciones del cliente ────────────────────────────────────────────────────
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  -- El mismo navegador puede haber sido de otra cuenta: la suscripción pasa a quien la guarda ahora
  delete from push_subs where endpoint = p_endpoint;
  insert into push_subs(endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth);
  -- Máximo 5 dispositivos por persona: se borran los más antiguos
  delete from push_subs where user_id = auth.uid() and endpoint not in
    (select endpoint from push_subs where user_id = auth.uid() order by created_at desc limit 5);
end $$;

create or replace function public.set_reminder(p_on boolean, p_hour int) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles;
begin
  update profiles set remind = p_on, remind_hour = p_hour where id = auth.uid() returning * into r;
  if r.id is null then raise exception 'sin_perfil'; end if;
  return r;
end $$;

revoke execute on function public.save_push(text, text, text), public.set_reminder(boolean, int) from public, anon;
grant execute on function public.save_push(text, text, text), public.set_reminder(boolean, int) to authenticated;

-- ─── Para la función «avisos» (solo service_role) ─────────────────────────────
create or replace function public.reminder_targets(p_hour int)
returns table(user_id uuid, endpoint text, p256dh text, auth text, goal int, xp int)
language sql stable security definer set search_path = public as $$
  select p.id, s.endpoint, s.p256dh, s.auth, g.goal, coalesce(x.xp, 0)
  from profiles p
  join push_subs s on s.user_id = p.id
  cross join lateral (
    select coalesce((select gc.goal from goal_changes gc where gc.user_id = p.id and gc.from_day <= hoy()
                     order by gc.from_day desc limit 1), p.day_goal)::int as goal
  ) g
  left join lateral (select sum(e.xp)::int as xp from entries e where e.user_id = p.id and e.day = hoy()) x on true
  where p.remind and p.remind_hour = p_hour and coalesce(x.xp, 0) < g.goal
$$;
revoke execute on function public.reminder_targets(int) from public, anon, authenticated;
grant execute on function public.reminder_targets(int) to service_role;

-- ─── Reloj: cada hora en punto ────────────────────────────────────────────────
select cron.unschedule(jobid) from cron.job where jobname = '3678-recordatorio';
select cron.schedule('3678-recordatorio', '0 * * * *', $job$
  select net.http_post(
    url := 'https://hbbohenhfndohjtkdsyf.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select value from public.app_secrets where name = 'cron')),
    body := '{"action":"cron"}'::jsonb,
    timeout_milliseconds := 25000)
$job$);

commit;
