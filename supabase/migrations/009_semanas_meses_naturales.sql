-- 3678% · misiones semanales y mensuales por semanas y meses naturales
begin;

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
begin
  if not exists(select 1 from areas where id = p_area and user_id = p_uid) then
    raise exception 'ambito_invalido';
  end if;
  if p_kind not in ('diaria','semanal','reto') then raise exception 'tipo_invalido'; end if;
  if (select count(*) from missions where user_id = p_uid and status = 'activa' and expires_on >= v_today) >= 15 then
    raise exception 'demasiadas_misiones';
  end if;
  lo := case p_kind when 'diaria' then 5 when 'semanal' then 20 else 50 end;
  hi := case p_kind when 'diaria' then 20 when 'semanal' then 50 else 100 end;

  if p_kind = 'diaria' then
    v_end := v_today;
    v_target := 1;
  elsif p_kind = 'semanal' then
    -- Fin de la semana natural (domingo)
    v_end := v_today + (7 - extract(isodow from v_today)::int);
    v_target := 1;
  else
    -- Fin del mes natural; target_days = días restantes del mes (incluyendo hoy)
    v_end := (date_trunc('month', v_today) + interval '1 month - 1 day')::date;
    v_target := (v_end - v_today) + 1;
  end if;

  insert into missions(user_id, area_id, kind, title, detail, xp, source, expires_on, category, pledge, target_days)
  values (p_uid, p_area, p_kind, left(trim(p_title), 120), left(coalesce(p_detail, ''), 400),
          least(greatest(coalesce(p_xp, lo), lo), hi), p_source,
          v_end, v_cat, coalesce(p_pledge, false), v_target)
  returning * into r;
  return r;
end $$;

revoke execute on function public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean) from public, anon, authenticated;

commit;
