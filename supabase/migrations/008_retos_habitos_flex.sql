-- 3678% · retos de 30 días (marcaje diario), desmarcar misiones y hábitos flexibles (N× semana)
begin;

-- ─── 1. Hábitos flexibles (N veces por semana) ───────────────────────────────
-- weekly_target = null → días fijos (columna days); 1..7 → N veces por semana cualquier día
alter table public.habits
  add column if not exists weekly_target smallint
    check (weekly_target is null or weekly_target between 1 and 7);

create or replace function public.toggle_habit(p_habit uuid) returns json
language plpgsql security definer set search_path = public as $$
declare h habits; e entries;
begin
  select * into h from habits where id = p_habit and user_id = auth.uid() and not archived;
  if not found then raise exception 'habito_invalido'; end if;
  select * into e from entries where habit_id = h.id and day = hoy();
  if found then
    delete from entries where id = e.id;
    return json_build_object('done', false, 'xp', e.xp);
  end if;
  if h.weekly_target is null and (h.days & (1 << (extract(isodow from hoy())::int - 1))) = 0 then
    raise exception 'habito_no_hoy';
  end if;
  e := _award(auth.uid(), h.area_id, 'habito', h.title, h.xp, '', '', h.id, null);
  return json_build_object('done', true, 'xp', e.xp, 'entry', e.id);
end $$;

-- ─── 2. Retos de 30 días con marcaje diario + desmarcar misiones ──────────────
alter table public.missions
  add column if not exists target_days smallint not null default 1 check (target_days between 1 and 90),
  add column if not exists progress_days date[] not null default '{}';

-- Los retos existentes pasan a tener target_days = 30 si aún están activos (y si ya estaban hechos, 1 para coherencia)
update public.missions set target_days = 30 where kind = 'reto' and status = 'activa' and target_days = 1;

drop function if exists public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean);
create function public._add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_source text,
  p_category text default '', p_pledge boolean default false
) returns public.missions
language plpgsql security definer set search_path = public as $$
declare lo int; hi int; r missions; v_cat text := left(trim(coalesce(p_category, '')), 30); v_target int;
begin
  if not exists(select 1 from areas where id = p_area and user_id = p_uid) then
    raise exception 'ambito_invalido';
  end if;
  if p_kind not in ('diaria','semanal','reto') then raise exception 'tipo_invalido'; end if;
  if (select count(*) from missions where user_id = p_uid and status = 'activa' and expires_on >= hoy()) >= 15 then
    raise exception 'demasiadas_misiones';
  end if;
  lo := case p_kind when 'diaria' then 5 when 'semanal' then 20 else 50 end;
  hi := case p_kind when 'diaria' then 20 when 'semanal' then 50 else 100 end;
  v_target := case p_kind when 'reto' then 30 else 1 end;
  insert into missions(user_id, area_id, kind, title, detail, xp, source, expires_on, category, pledge, target_days)
  values (p_uid, p_area, p_kind, left(trim(p_title), 120), left(coalesce(p_detail, ''), 400),
          least(greatest(coalesce(p_xp, lo), lo), hi), p_source,
          hoy() + case p_kind when 'diaria' then 0 when 'semanal' then 6 else 29 end,
          v_cat, coalesce(p_pledge, false), v_target)
  returning * into r;
  return r;
end $$;

-- Marca o desmarca el día de hoy en un reto, o completa una misión normal
create or replace function public.complete_mission(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare m missions; e entries; v_today date := hoy(); v_days date[]; v_cnt int;
begin
  select * into m from missions where id = p_id and user_id = auth.uid() for update;
  if not found or m.status <> 'activa' then raise exception 'mision_invalida'; end if;
  if m.expires_on < v_today then raise exception 'mision_caducada'; end if;

  if m.target_days > 1 then
    if v_today = any(m.progress_days) then
      v_days := array_remove(m.progress_days, v_today);
      update missions set progress_days = v_days where id = m.id;
      return json_build_object('done', false, 'today', false, 'days', coalesce(array_length(v_days, 1), 0), 'target', m.target_days, 'xp', 0);
    end if;
    v_days := array_append(m.progress_days, v_today);
    v_cnt := coalesce(array_length(v_days, 1), 0);
    if v_cnt >= m.target_days then
      e := _award(auth.uid(), m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
      update missions set progress_days = v_days, status = 'hecha', done_at = now() where id = m.id;
      return json_build_object('done', true, 'today', true, 'days', v_cnt, 'target', m.target_days, 'xp', e.xp);
    else
      update missions set progress_days = v_days where id = m.id;
      return json_build_object('done', false, 'today', true, 'days', v_cnt, 'target', m.target_days, 'xp', 0);
    end if;
  end if;

  e := _award(auth.uid(), m.area_id, 'mision', m.title, m.xp, '', '', null, m.id);
  update missions set status = 'hecha', done_at = now() where id = m.id;
  return json_build_object('done', true, 'xp', e.xp);
end $$;

-- Desmarcar una misión ya completada: quita su entrada de XP y la devuelve a activa
create or replace function public.uncomplete_mission(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare m missions; v_xp int := 0; v_days date[]; v_today date := hoy();
begin
  select * into m from missions where id = p_id and user_id = auth.uid() for update;
  if not found or m.status <> 'hecha' then raise exception 'mision_invalida'; end if;
  select coalesce(sum(xp), 0)::int into v_xp from entries where mission_id = m.id and user_id = auth.uid();
  delete from entries where mission_id = m.id and user_id = auth.uid();
  v_days := m.progress_days;
  if m.target_days > 1 then
    if v_today = any(v_days) then
      v_days := array_remove(v_days, v_today);
    elsif coalesce(array_length(v_days, 1), 0) > 0 then
      v_days := v_days[1:array_length(v_days, 1)-1];
    end if;
  end if;
  update missions set status = 'activa', done_at = null, progress_days = v_days where id = m.id;
  return json_build_object('xp', v_xp);
end $$;

revoke execute on function public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.complete_mission(uuid) from public, anon;
grant execute on function public.complete_mission(uuid) to authenticated;
revoke execute on function public.uncomplete_mission(uuid) from public, anon;
grant execute on function public.uncomplete_mission(uuid) to authenticated;

commit;
