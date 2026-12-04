-- 012: Misiones mensuales separadas + Retos flexibles (días concretos o X veces por día/semana/mes)
begin;

-- 1. Misiones: añadir tipo 'mensual' y migrar antiguos 'reto' no-compromiso a 'mensual'
do $$
declare c text;
begin
  select conname into c from pg_constraint
  where conrelid = 'public.missions'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%kind%';
  if c is not null then execute format('alter table public.missions drop constraint %I', c); end if;
end $$;

alter table public.missions
  add constraint missions_kind_check check (kind in ('diaria', 'semanal', 'mensual', 'reto'));

update public.missions set kind = 'mensual', target_days = 1 where kind = 'reto' and not pledge;

create or replace function public.mission_period_start(p_kind text, p_day date) returns date
language sql immutable as $$
  select case p_kind
    when 'diaria' then p_day
    when 'semanal' then date_trunc('week', p_day)::date
    else date_trunc('month', p_day)::date
  end
$$;

drop function if exists public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean);
create function public._add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_source text,
  p_category text default '', p_pledge boolean default false
) returns public.missions
language plpgsql security definer set search_path = public as $$
declare
  lo int; hi int; r missions;
  v_today date := hoy();
  v_end date;
  v_target int;
  v_cat text := left(trim(coalesce(p_category, '')), 30);
  v_pledge boolean := coalesce(p_pledge, false);
begin
  if not exists(select 1 from areas where id = p_area and user_id = p_uid) then
    raise exception 'ambito_invalido';
  end if;
  if p_kind not in ('diaria','semanal','mensual','reto') then raise exception 'tipo_invalido'; end if;
  if (select count(*) from missions where user_id = p_uid and status = 'activa' and (not pledge or expires_on >= v_today)) >= 15 then
    raise exception 'demasiadas_misiones';
  end if;
  lo := case p_kind when 'diaria' then 5 when 'semanal' then 20 else 50 end;
  hi := case p_kind when 'diaria' then 20 when 'semanal' then 50 else 100 end;

  if v_pledge then
    v_end := case p_kind
      when 'diaria' then v_today
      when 'semanal' then v_today + (7 - extract(isodow from v_today)::int)
      else (date_trunc('month', v_today) + interval '1 month - 1 day')::date
    end;
  else
    v_end := '2099-12-31'::date;
  end if;

  if p_kind = 'reto' then
    v_target := extract(day from (date_trunc('month', v_today) + interval '1 month - 1 day'))::int;
  else
    v_target := 1;
  end if;

  insert into missions(user_id, area_id, kind, title, detail, xp, source, expires_on, category, pledge, target_days)
  values (p_uid, p_area, p_kind, left(trim(p_title), 120), left(coalesce(p_detail, ''), 400),
          least(greatest(coalesce(p_xp, lo), lo), hi), p_source,
          v_end, v_cat, v_pledge, v_target)
  returning * into r;
  return r;
end $$;

create or replace function public.create_mission(p_area uuid, p_kind text, p_title text, p_category text default '', p_pledge boolean default false) returns public.missions
language sql security definer set search_path = public as $$
  select _add_mission(auth.uid(), p_area, p_kind, p_title, '',
         case p_kind when 'diaria' then 10 when 'semanal' then 30 else 60 end, 'manual', p_category, p_pledge)
$$;

create or replace function public.complete_mission(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare
  m missions; e entries;
  v_today date := hoy();
  v_start date;
  v_days date[];
  v_cnt int;
  v_target int;
  v_xp int := 0;
begin
  select * into m from missions where id = p_id and user_id = auth.uid() for update;
  if not found or m.status <> 'activa' then raise exception 'mision_invalida'; end if;
  if m.pledge and m.expires_on < v_today then raise exception 'mision_caducada'; end if;

  v_start := mission_period_start(m.kind, v_today);

  if m.kind = 'reto' or m.target_days > 1 then
    v_target := case when m.pledge then m.target_days
      else extract(day from (date_trunc('month', v_today) + interval '1 month - 1 day'))::int end;
    select coalesce(array_agg(d order by d), '{}') into v_days
    from unnest(m.progress_days) as d
    where m.pledge or d >= v_start;

    if v_today = any(v_days) then
      v_days := array_remove(v_days, v_today);
      select coalesce(sum(xp), 0)::int into v_xp from entries
      where mission_id = m.id and user_id = auth.uid() and day >= v_start;
      if v_xp > 0 then delete from entries where mission_id = m.id and user_id = auth.uid() and day >= v_start; end if;
      update missions set progress_days = v_days where id = m.id;
      return json_build_object('done', false, 'today', false, 'days', coalesce(array_length(v_days, 1), 0), 'target', v_target, 'xp', 0);
    end if;

    v_days := array_append(v_days, v_today);
    v_cnt := coalesce(array_length(v_days, 1), 0);
    if v_cnt >= v_target then
      if not exists(select 1 from entries where mission_id = m.id and user_id = auth.uid() and day >= v_start) then
        e := _award(auth.uid(), m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
        v_xp := e.xp;
      end if;
      if m.pledge then update missions set progress_days = v_days, status = 'hecha', done_at = now() where id = m.id;
      else update missions set progress_days = v_days, done_at = now() where id = m.id;
      end if;
      return json_build_object('done', true, 'today', true, 'days', v_cnt, 'target', v_target, 'xp', v_xp);
    else
      update missions set progress_days = v_days where id = m.id;
      return json_build_object('done', false, 'today', true, 'days', v_cnt, 'target', v_target, 'xp', 0);
    end if;
  end if;

  if m.pledge then
    e := _award(auth.uid(), m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
    update missions set status = 'hecha', done_at = now() where id = m.id;
    return json_build_object('done', true, 'xp', e.xp);
  end if;

  select coalesce(sum(xp), 0)::int into v_xp from entries
  where mission_id = m.id and user_id = auth.uid() and day >= v_start;
  if v_xp > 0 then
    delete from entries where mission_id = m.id and user_id = auth.uid() and day >= v_start;
    return json_build_object('done', false, 'xp', v_xp);
  end if;

  e := _award(auth.uid(), m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
  update missions set done_at = now() where id = m.id;
  return json_build_object('done', true, 'xp', e.xp);
end $$;

-- 2. Retos (tabla habits): días concretos o X veces por día / semana / mes
alter table public.habits
  add column if not exists freq_unit text check (freq_unit is null or freq_unit in ('day', 'week', 'month')),
  add column if not exists freq_target smallint check (freq_target is null or freq_target between 1 and 31);

update public.habits
set freq_unit = 'week', freq_target = weekly_target
where weekly_target is not null and freq_unit is null;

drop function if exists public.toggle_habit(uuid);
create or replace function public.toggle_habit(p_habit uuid, p_delta int default 1) returns json
language plpgsql security definer set search_path = public as $$
declare
  h habits; e entries;
  v_today date := hoy();
  v_start date;
  v_cnt int := 0;
  v_target int := 1;
begin
  select * into h from habits where id = p_habit and user_id = auth.uid() and not archived;
  if not found then raise exception 'habito_invalido'; end if;

  -- Caso 1: días fijos de la semana (sin freq_unit)
  if h.freq_unit is null then
    select * into e from entries where habit_id = h.id and day = v_today order by created_at desc limit 1;
    if found then
      delete from entries where id = e.id;
      return json_build_object('done', false, 'xp', e.xp, 'count', 0, 'target', 1);
    end if;
    if (h.days & (1 << (extract(isodow from v_today)::int - 1))) = 0 then
      raise exception 'habito_no_hoy';
    end if;
    e := _award(auth.uid(), h.area_id, 'habito', h.title, h.xp, '', '', h.id, null);
    return json_build_object('done', true, 'xp', e.xp, 'entry', e.id, 'count', 1, 'target', 1);
  end if;

  -- Caso 2: X veces por día / semana / mes
  v_target := coalesce(h.freq_target, 1);
  v_start := case h.freq_unit
    when 'day' then v_today
    when 'week' then date_trunc('week', v_today)::date
    else date_trunc('month', v_today)::date
  end;

  select count(*)::int into v_cnt from entries where habit_id = h.id and user_id = auth.uid() and day >= v_start;

  if p_delta < 0 then
    select * into e from entries where habit_id = h.id and user_id = auth.uid() and day >= v_start order by created_at desc limit 1;
    if not found then
      return json_build_object('done', false, 'xp', 0, 'count', v_cnt, 'target', v_target);
    end if;
    delete from entries where id = e.id;
    v_cnt := greatest(0, v_cnt - 1);
    return json_build_object('done', v_cnt >= v_target, 'xp', e.xp, 'count', v_cnt, 'target', v_target);
  end if;

  if v_cnt >= v_target then
    -- Si ya alcanzó el tope del periodo y pulsa, deshace la última marca del periodo
    select * into e from entries where habit_id = h.id and user_id = auth.uid() and day >= v_start order by created_at desc limit 1;
    if found then
      delete from entries where id = e.id;
      v_cnt := greatest(0, v_cnt - 1);
      return json_build_object('done', v_cnt >= v_target, 'xp', e.xp, 'count', v_cnt, 'target', v_target);
    end if;
  end if;

  e := _award(auth.uid(), h.area_id, 'habito', h.title, h.xp, '', '', h.id, null);
  v_cnt := v_cnt + 1;
  return json_build_object('done', v_cnt >= v_target, 'xp', e.xp, 'entry', e.id, 'count', v_cnt, 'target', v_target);
end $$;

revoke execute on function public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.create_mission(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.create_mission(uuid, text, text, text, boolean) to authenticated;
revoke execute on function public.complete_mission(uuid) from public, anon;
grant execute on function public.complete_mission(uuid) to authenticated;
revoke execute on function public.toggle_habit(uuid, int) from public, anon;
grant execute on function public.toggle_habit(uuid, int) to authenticated;

commit;
