-- 3678% · categorías opcionales por ámbito y misiones por categoría
-- Todo o nada en una transacción.
begin;

-- ─── Columnas opcionales ──────────────────────────────────────────────────────
alter table public.areas
  add column if not exists categories text[] not null default '{}'
    check (coalesce(array_length(categories, 1), 0) <= 8);

alter table public.missions
  add column if not exists category text not null default ''
    check (char_length(category) <= 30);

-- ─── Funciones de misiones con categoría opcional ─────────────────────────────
drop function if exists public._add_mission(uuid, uuid, text, text, text, int, text);
create function public._add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_source text, p_category text default ''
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
  insert into missions(user_id, area_id, kind, title, detail, xp, source, expires_on, category)
  values (p_uid, p_area, p_kind, left(trim(p_title), 120), left(coalesce(p_detail, ''), 400),
          least(greatest(coalesce(p_xp, lo), lo), hi), p_source,
          hoy() + case p_kind when 'diaria' then 0 when 'semanal' then 6 else 29 end, v_cat)
  returning * into r;
  return r;
end $$;

drop function if exists public.ia_add_mission(uuid, uuid, text, text, text, int);
create function public.ia_add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int, p_category text default ''
) returns public.missions
language sql security definer set search_path = public as $$
  select _add_mission(p_uid, p_area, p_kind, p_title, p_detail, p_xp, 'ia', p_category)
$$;

drop function if exists public.create_mission(uuid, text, text);
create function public.create_mission(
  p_area uuid, p_kind text, p_title text, p_category text default ''
) returns public.missions
language sql security definer set search_path = public as $$
  select _add_mission(auth.uid(), p_area, p_kind, p_title, '',
         case p_kind when 'diaria' then 10 when 'semanal' then 30 else 60 end, 'manual', p_category)
$$;

-- Permisos equivalentes a 001_esquema.sql
revoke execute on function public._add_mission(uuid, uuid, text, text, text, int, text, text) from public, anon, authenticated;
revoke execute on function public.ia_add_mission(uuid, uuid, text, text, text, int, text) from public, anon, authenticated;
grant execute on function public.ia_add_mission(uuid, uuid, text, text, text, int, text) to service_role;
revoke execute on function public.create_mission(uuid, text, text, text) from public, anon;
grant execute on function public.create_mission(uuid, text, text, text) to authenticated;

commit;
