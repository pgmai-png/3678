-- 3678% · estándar fijo de 50 XP/día para todos + misiones puntuadas por IA (incluyendo compromisos)
begin;

-- Fijar 50 XP como estándar único en perfiles e historial
alter table public.profiles alter column day_goal set default 50;
update public.profiles set day_goal = 50 where day_goal <> 50;
update public.goal_changes set goal = 50 where goal <> 50;

create or replace function public.create_profile(p_username text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  insert into profiles(id, username, color, day_goal)
  values (auth.uid(), trim(p_username), floor(random() * 8)::smallint, 50)
  on conflict (id) do update set username = excluded.username, day_goal = 50
  returning * into r;
  insert into goal_changes(user_id, from_day, goal)
  values (r.id, (r.created_at at time zone 'Europe/Madrid')::date, 50)
  on conflict (user_id, from_day) do update set goal = 50;
  return r;
end $$;

create or replace function public.update_profile(p_username text, p_color int, p_day_goal int default 50) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles;
begin
  update profiles set username = trim(p_username), color = p_color, day_goal = 50
  where id = auth.uid() returning * into r;
  if r.id is null then raise exception 'sin_perfil'; end if;
  return r;
end $$;

-- ia_add_mission acepta p_pledge opcional (false por defecto) para puntuar misiones/compromisos manuales
drop function if exists public.ia_add_mission(uuid, uuid, text, text, text, int, text);
create function public.ia_add_mission(
  p_uid uuid, p_area uuid, p_kind text, p_title text, p_detail text, p_xp int,
  p_category text default '', p_pledge boolean default false
) returns public.missions
language sql security definer set search_path = public as $$
  select _add_mission(p_uid, p_area, p_kind, p_title, p_detail, p_xp, 'ia', p_category, p_pledge)
$$;

revoke execute on function public.ia_add_mission(uuid, uuid, text, text, text, int, text, boolean) from public, anon, authenticated;
grant execute on function public.ia_add_mission(uuid, uuid, text, text, text, int, text, boolean) to service_role;

commit;
