-- 3678% · compromisos (misiones innegociables que penalizan −1% si caducan sin cumplirse)
begin;

alter table public.missions
  add column if not exists pledge boolean not null default false;

-- Actualizar _add_mission para aceptar p_pledge (false por defecto)
drop function if exists public._add_mission(uuid, uuid, text, text, text, int, text, text);
create function public._add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_source text,
  p_category text default '', p_pledge boolean default false
) returns public.missions
language plpgsql security definer set search_path = public as $$
declare lo int; hi int; r missions; v_cat text := left(trim(coalesce(p_category, '')), 30);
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
  insert into missions(user_id, area_id, kind, title, detail, xp, source, expires_on, category, pledge)
  values (p_uid, p_area, p_kind, left(trim(p_title), 120), left(coalesce(p_detail, ''), 400),
          least(greatest(coalesce(p_xp, lo), lo), hi), p_source,
          hoy() + case p_kind when 'diaria' then 0 when 'semanal' then 6 else 29 end, v_cat, coalesce(p_pledge, false))
  returning * into r;
  return r;
end $$;

-- ia_add_mission nunca crea compromisos (siempre false)
drop function if exists public.ia_add_mission(uuid, uuid, text, text, text, int, text);
create function public.ia_add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_category text default ''
) returns public.missions
language sql security definer set search_path = public as $$
  select _add_mission(p_uid, p_area, p_kind, p_title, p_detail, p_xp, 'ia', p_category, false)
$$;

-- create_mission acepta p_pledge opcional (false por defecto)
drop function if exists public.create_mission(uuid, text, text, text);
create function public.create_mission(
  p_area uuid, p_kind text, p_title text, p_category text default '', p_pledge boolean default false
) returns public.missions
language sql security definer set search_path = public as $$
  select _add_mission(auth.uid(), p_area, p_kind, p_title, '',
         case p_kind when 'diaria' then 10 when 'semanal' then 30 else 60 end, 'manual', p_category, p_pledge)
$$;

-- Un compromiso activo no se puede descartar: o se cumple o caduca con penalización
create or replace function public.discard_mission(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_pledge boolean;
begin
  select pledge into v_pledge from missions where id = p_id and user_id = auth.uid() and status = 'activa';
  if not found then return; end if;
  if v_pledge then raise exception 'compromiso_activo'; end if;
  update missions set status = 'descartada' where id = p_id and user_id = auth.uid() and status = 'activa';
end $$;

revoke execute on function public._add_mission(uuid, uuid, text, text, text, int, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.ia_add_mission(uuid, uuid, text, text, text, int, text) from public, anon, authenticated;
grant execute on function public.ia_add_mission(uuid, uuid, text, text, text, int, text) to service_role;
revoke execute on function public.create_mission(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.create_mission(uuid, text, text, text, boolean) to authenticated;
revoke execute on function public.discard_mission(uuid) from public, anon;
grant execute on function public.discard_mission(uuid) to authenticated;

commit;
