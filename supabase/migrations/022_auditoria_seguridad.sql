-- 022 · Auditoría de seguridad (2026-12-04)
-- 1. toggle_habit roto desde 019: insertaba en columnas inexistentes (skill_id, note), usaba la fecha UTC y se
--    saltaba _award (tope de 250 XP/día). Se reescribe con la misma lógica de 019 pero correcta.
-- 2. Límites Free/Pro aplicados en el servidor (antes solo en la app: se saltaban llamando a la API).
-- 3. is_pro solo responde sobre uno mismo (salvo el servidor).
-- 4. Nada ejecutable por «anon» en public, también para funciones futuras.
-- 5. Analítica: sin inserción directa, tamaño y ritmo acotados.
-- 6. Unirse a ligas: freno contra probar códigos a lo bruto.
-- 7. Cuota de IA con reserva atómica (ai_refund) y datos verificados para los avisos de liga.
-- 8. No se puede borrar la cuenta con una suscripción de Stripe viva (seguiría cobrando).
begin;

-- ─── 3. is_pro: la versión interna sin restricción y la pública solo para uno mismo ──────────────
create or replace function public._is_pro(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.subscriptions
    where user_id = p_uid and plan = 'pro' and status in ('trialing', 'active', 'past_due')
      and (current_period_end is null or current_period_end > now() - interval '3 days')
  )
$$;
create or replace function public.is_pro(p_uid uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select case when p_uid = auth.uid() or auth.role() = 'service_role' then public._is_pro(p_uid) else false end
$$;
revoke execute on function public._is_pro(uuid) from public, anon, authenticated;
grant execute on function public._is_pro(uuid) to service_role;
revoke execute on function public.is_pro(uuid) from public, anon;
grant execute on function public.is_pro(uuid) to authenticated, service_role;

-- ─── 2. Límites por plan (mismos números que PRO en app.js) ───────────────────────────────────
create or replace function public._plan_limit(p_uid uuid, p_what text) returns int
language sql stable security definer set search_path = public as $$
  select case p_what
    when 'areas'   then case when public._is_pro(p_uid) then 12 else 4 end
    when 'habits'  then case when public._is_pro(p_uid) then 8  else 5 end
    when 'leagues' then case when public._is_pro(p_uid) then 5  else 1 end
  end
$$;
revoke execute on function public._plan_limit(uuid, text) from public, anon, authenticated;

-- Lo que ya existe se conserva (quien deja Pro no pierde nada); solo se frena crear más.
create or replace function public.trg_area_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and (select count(*) from areas where user_id = new.user_id) >= _plan_limit(new.user_id, 'areas') then
    raise exception '%', case when _is_pro(new.user_id) then 'demasiados_ambitos' else 'limite_free_ambitos' end;
  end if;
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then raise exception 'no_permitido'; end if;
  return new;
end $$;

create or replace function public.trg_habit_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then raise exception 'no_permitido'; end if;
  if not exists(select 1 from areas where id = new.area_id and user_id = new.user_id) then
    raise exception 'ambito_invalido';
  end if;
  -- Solo al crear o al reactivar un reto archivado
  if not new.archived and (tg_op = 'INSERT' or old.archived)
     and (select count(*) from habits where user_id = new.user_id and not archived and id <> new.id) >= _plan_limit(new.user_id, 'habits') then
    raise exception '%', case when _is_pro(new.user_id) then 'demasiados_habitos' else 'limite_free_retos' end;
  end if;
  return new;
end $$;

-- ─── 6. Freno a probar códigos de liga a lo bruto ─────────────────────────────────────────────
create table if not exists public.join_fails(
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists join_fails_user on public.join_fails(user_id, at);
alter table public.join_fails enable row level security;
revoke all on public.join_fails from anon, authenticated;

create or replace function public.create_league(p_name text) returns public.leagues
language plpgsql security definer set search_path = public as $$
declare r leagues;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if (select count(*) from league_members where user_id = auth.uid()) >= _plan_limit(auth.uid(), 'leagues') then
    raise exception '%', case when _is_pro(auth.uid()) then 'demasiadas_ligas' else 'limite_free_ligas' end;
  end if;
  insert into leagues(name, owner) values (trim(p_name), auth.uid()) returning * into r;
  insert into league_members(league_id, user_id) values (r.id, auth.uid());
  insert into punishments(league_id, text, added_by) values
    (r.id, 'Invita a la cena', auth.uid()),
    (r.id, 'Foto de perfil elegida por el ganador una semana', auth.uid()),
    (r.id, 'Lleva los cafés el lunes', auth.uid()),
    (r.id, '50 flexiones en directo', auth.uid());
  return r;
end $$;

create or replace function public.join_league(p_code text) returns public.leagues
language plpgsql security definer set search_path = public as $$
declare r leagues;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if (select count(*) from join_fails where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then
    raise exception 'demasiados_intentos';
  end if;
  select * into r from leagues where code = upper(trim(p_code));
  if not found then
    insert into join_fails(user_id) values (auth.uid());
    return null; -- el cliente lo trata como código inválido; un raise desharía el registro del fallo
  end if;
  if exists(select 1 from league_members where league_id = r.id and user_id = auth.uid()) then return r; end if;
  if (select count(*) from league_members where league_id = r.id) >= 8 then raise exception 'liga_llena'; end if;
  if (select count(*) from league_members where user_id = auth.uid()) >= _plan_limit(auth.uid(), 'leagues') then
    raise exception '%', case when _is_pro(auth.uid()) then 'demasiadas_ligas' else 'limite_free_ligas' end;
  end if;
  insert into league_members(league_id, user_id) values (r.id, auth.uid());
  return r;
end $$;

-- ─── 1. toggle_habit correcto ─────────────────────────────────────────────────────────────────
drop function if exists public.toggle_habit(uuid, int);
create function public.toggle_habit(p_habit uuid, p_delta int default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_h habits%rowtype;
  v_today date := hoy();
  v_start date; v_target int; v_arr text[]; v_cnt int; v_done boolean; v_remove boolean;
  v_xp int := 0; e entries;
begin
  if v_uid is null then raise exception 'sin_sesion'; end if;
  select * into v_h from habits where id = p_habit and user_id = v_uid and not archived;
  if not found then raise exception 'habito_invalido'; end if;

  -- Reto diario por días de la semana (sin frecuencia)
  if v_h.freq_unit is null then
    if p_delta < 0 or exists(select 1 from entries where user_id = v_uid and habit_id = p_habit and day = v_today) then
      delete from entries where user_id = v_uid and habit_id = p_habit and day = v_today;
      return jsonb_build_object('ok', true, 'done', false, 'count', 0, 'target', 1, 'xp', 0, 'progress', '[]'::jsonb);
    end if;
    if (v_h.days & (1 << (extract(isodow from v_today)::int - 1))) = 0 then raise exception 'habito_no_hoy'; end if;
    e := _award(v_uid, v_h.area_id, 'habito', v_h.title, v_h.xp, '', '', p_habit, null);
    return jsonb_build_object('ok', true, 'done', true, 'count', 1, 'target', 1, 'xp', e.xp, 'progress', to_jsonb(array[v_today::text]));
  end if;

  -- Reto por frecuencia (día / semana / mes): XP solo al completar el objetivo del periodo
  v_target := greatest(1, coalesce(v_h.freq_target, 1));
  v_start := case v_h.freq_unit
    when 'week' then date_trunc('week', v_today)::date
    when 'month' then date_trunc('month', v_today)::date
    else v_today end;
  if v_h.freq_unit in ('week', 'month') then
    select coalesce(array_agg(distinct d order by d), '{}') into v_arr
    from unnest(coalesce(v_h.progress, '{}')) as d where d >= v_start::text and d <= v_today::text;
    v_remove := p_delta < 0 or v_today::text = any(v_arr);
  else
    select coalesce(array_agg(d), '{}') into v_arr
    from unnest(coalesce(v_h.progress, '{}')) as d where d >= v_start::text and d <= v_today::text;
    v_remove := p_delta < 0 or coalesce(array_length(v_arr, 1), 0) >= v_target;
  end if;
  v_cnt := coalesce(array_length(v_arr, 1), 0);

  if v_remove then
    if v_h.freq_unit in ('week', 'month') then v_arr := array_remove(v_arr, v_today::text);
    elsif v_cnt > 1 then v_arr := v_arr[1 : v_cnt - 1];
    else v_arr := '{}'; end if;
    update habits set progress = v_arr where id = p_habit and user_id = v_uid;
    v_cnt := coalesce(array_length(v_arr, 1), 0);
    if v_cnt < v_target then delete from entries where user_id = v_uid and habit_id = p_habit and day >= v_start; end if;
    return jsonb_build_object('ok', true, 'done', v_cnt >= v_target, 'count', v_cnt, 'target', v_target, 'xp', 0, 'progress', to_jsonb(v_arr));
  end if;

  v_arr := array_append(v_arr, v_today::text);
  update habits set progress = v_arr where id = p_habit and user_id = v_uid;
  v_cnt := coalesce(array_length(v_arr, 1), 0);
  v_done := v_cnt >= v_target;
  if v_done and not exists(select 1 from entries where user_id = v_uid and habit_id = p_habit and day >= v_start) then
    e := _award(v_uid, v_h.area_id, 'habito', v_h.title, v_h.xp, '', '', p_habit, null);
    v_xp := e.xp;
  end if;
  return jsonb_build_object('ok', true, 'done', v_done, 'count', v_cnt, 'target', v_target, 'xp', v_xp, 'progress', to_jsonb(v_arr));
end $$;
revoke execute on function public.toggle_habit(uuid, int) from public, anon;
grant execute on function public.toggle_habit(uuid, int) to authenticated;

-- ─── 5. Analítica acotada ─────────────────────────────────────────────────────────────────────
drop policy if exists events_insert_own on public.events;
revoke insert, update, delete on public.events from anon, authenticated;
create or replace function public.track_event(p_name text, p_props jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if octet_length(coalesce(p_props, '{}'::jsonb)::text) > 2000 then return; end if;
  if (select count(*) from events where user_id = auth.uid() and created_at > now() - interval '1 day') >= 500 then return; end if;
  insert into events(user_id, name, props) values (auth.uid(), left(trim(p_name), 40), coalesce(p_props, '{}'::jsonb));
end $$;

-- ─── 7. IA: devolver la cuota reservada si la llamada falla ───────────────────────────────────
create or replace function public.ai_refund(p_uid uuid) returns void
language sql security definer set search_path = public as $$
  update ai_usage set n = greatest(0, n - 1) where user_id = p_uid and day = hoy()
$$;
revoke execute on function public.ai_refund(uuid) from public, anon, authenticated;
grant execute on function public.ai_refund(uuid) to service_role;

-- Datos reales del autor para los avisos de liga (el cliente ya no los dicta)
create or replace function public.league_pulse_facts(p_actor uuid) returns table(today_xp int, goal int, recent_xp int)
language sql stable security definer set search_path = public as $$
  select coalesce(sum(e.xp), 0)::int,
         coalesce((select gc.goal from goal_changes gc where gc.user_id = p_actor and gc.from_day <= hoy()
                   order by gc.from_day desc limit 1), (select day_goal from profiles where id = p_actor), 50)::int,
         coalesce(sum(e.xp) filter (where e.created_at > now() - interval '3 minutes'), 0)::int
  from entries e where e.user_id = p_actor and e.day = hoy()
$$;
revoke execute on function public.league_pulse_facts(uuid) from public, anon, authenticated;
grant execute on function public.league_pulse_facts(uuid) to service_role;

-- ─── 8. Borrar cuenta con suscripción viva: primero hay que cancelarla ────────────────────────
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare l uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if exists(select 1 from subscriptions where user_id = auth.uid() and subscription_id like 'sub_%'
            and status in ('active', 'trialing', 'past_due')) then
    raise exception 'suscripcion_activa';
  end if;
  for l in select league_id from league_members where user_id = auth.uid() loop
    perform leave_league(l);
  end loop;
  delete from auth.users where id = auth.uid();
end $$;

-- ─── 4. Nada para «anon» en public ────────────────────────────────────────────────────────────
revoke execute on all functions in schema public from anon;
-- Algunas tenían permiso para PUBLIC (todos los roles, anon incluido): se cierra y se deja solo a quien lo usa
revoke execute on function public.send_nudge(uuid, uuid), public.mission_period_start(text, date), public.habits_protect_xp() from public;
grant execute on function public.send_nudge(uuid, uuid), public.mission_period_start(text, date) to authenticated, service_role;
alter default privileges for role postgres in schema public revoke execute on functions from anon, public;
-- Lo que sí usa el servidor con service_role
grant execute on function public.ai_take(uuid, int), public.ia_award(uuid, uuid, text, int, text, text) to service_role;

-- search_path fijo en las dos funciones que lo tenían mutable (revisor de Supabase)
alter function public.mission_period_start(text, date) set search_path = public;
alter function public.habits_protect_xp() set search_path = public;

commit;
