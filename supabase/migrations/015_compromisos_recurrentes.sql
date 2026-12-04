-- 015: Compromisos recurrentes sin caducidad (si fallan un periodo restan -1% ese día y vuelven al siguiente)
begin;

update public.missions
set expires_on = '2099-12-31'::date
where status = 'activa' and pledge and expires_on < '2099-12-31'::date;

drop function if exists public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean);
create function public._add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_source text,
  p_category text default '', p_pledge boolean default false
) returns public.missions
language plpgsql security definer set search_path = public as $$
declare
  lo int; hi int; r missions;
  v_today date := hoy();
  v_target int;
  v_cat text := left(trim(coalesce(p_category, '')), 30);
  v_pledge boolean := coalesce(p_pledge, false);
begin
  if not exists(select 1 from areas where id = p_area and user_id = p_uid) then
    raise exception 'ambito_invalido';
  end if;
  if p_kind not in ('diaria','semanal','mensual','reto') then raise exception 'tipo_invalido'; end if;
  if (select count(*) from missions where user_id = p_uid and status = 'activa') >= 15 then
    raise exception 'demasiadas_misiones';
  end if;
  lo := case p_kind when 'diaria' then 5 when 'semanal' then 20 else 50 end;
  hi := case p_kind when 'diaria' then 20 when 'semanal' then 50 else 100 end;

  if p_kind = 'reto' then
    v_target := extract(day from (date_trunc('month', v_today) + interval '1 month - 1 day'))::int;
  else
    v_target := 1;
  end if;

  insert into missions(user_id, area_id, kind, title, detail, xp, source, expires_on, category, pledge, target_days)
  values (p_uid, p_area, p_kind, left(trim(p_title), 120), left(coalesce(p_detail, ''), 400),
          least(greatest(coalesce(p_xp, lo), lo), hi), p_source,
          '2099-12-31'::date, v_cat, v_pledge, v_target)
  returning * into r;
  return r;
end $$;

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

  v_start := mission_period_start(m.kind, v_today);

  if m.kind = 'reto' or m.target_days > 1 then
    v_target := extract(day from (date_trunc('month', v_today) + interval '1 month - 1 day'))::int;
    select coalesce(array_agg(d order by d), '{}') into v_days
    from unnest(m.progress_days) as d
    where d >= v_start;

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
      update missions set progress_days = v_days, done_at = now() where id = m.id;
      return json_build_object('done', true, 'today', true, 'days', v_cnt, 'target', v_target, 'xp', v_xp);
    else
      update missions set progress_days = v_days where id = m.id;
      return json_build_object('done', false, 'today', true, 'days', v_cnt, 'target', v_target, 'xp', 0);
    end if;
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

revoke execute on function public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.complete_mission(uuid) from public, anon;
grant execute on function public.complete_mission(uuid) to authenticated;

commit;
