-- 3678% · realismo: hábitos por días de la semana e historial del mínimo diario
-- Pegar en SQL Editor → Run (o supabase db query --linked -f). Todo o nada.
begin;

-- ─── Hábitos por días ─────────────────────────────────────────────────────────
-- Máscara de bits: lunes = 1, martes = 2 … domingo = 64. 127 = todos los días.
alter table public.habits add column if not exists days smallint not null default 127 check (days between 1 and 127);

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
  if (h.days & (1 << (extract(isodow from hoy())::int - 1))) = 0 then raise exception 'habito_no_hoy'; end if;
  e := _award(auth.uid(), h.area_id, 'habito', h.title, h.xp, '', '', h.id, null);
  return json_build_object('done', true, 'xp', e.xp, 'entry', e.id);
end $$;

-- ─── Historial del mínimo diario ──────────────────────────────────────────────
-- Cambiar el mínimo no reescribe el pasado: rige desde mañana. Antes de tu primer XP, desde el primer día.
create table if not exists public.goal_changes(
  user_id uuid not null references public.profiles(id) on delete cascade,
  from_day date not null,
  goal smallint not null check (goal between 10 and 200),
  primary key (user_id, from_day)
);
alter table public.goal_changes enable row level security;
drop policy if exists goals_own on public.goal_changes;
create policy goals_own on public.goal_changes for select to authenticated using (user_id = auth.uid());

insert into public.goal_changes(user_id, from_day, goal)
select id, (created_at at time zone 'Europe/Madrid')::date, day_goal from public.profiles
on conflict do nothing;

create or replace function public.create_profile(p_username text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  insert into profiles(id, username, color)
  values (auth.uid(), trim(p_username), floor(random() * 8)::smallint)
  on conflict (id) do update set username = excluded.username
  returning * into r;
  insert into goal_changes(user_id, from_day, goal)
  values (r.id, (r.created_at at time zone 'Europe/Madrid')::date, r.day_goal)
  on conflict do nothing;
  return r;
end $$;

create or replace function public.update_profile(p_username text, p_color int, p_day_goal int) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r profiles; v_old smallint;
begin
  select day_goal into v_old from profiles where id = auth.uid();
  if not found then raise exception 'sin_perfil'; end if;
  update profiles set username = trim(p_username), color = p_color, day_goal = p_day_goal
  where id = auth.uid() returning * into r;
  if p_day_goal <> v_old then
    if not exists(select 1 from entries where user_id = auth.uid()) then
      delete from goal_changes where user_id = auth.uid();
      insert into goal_changes values (auth.uid(), (r.created_at at time zone 'Europe/Madrid')::date, p_day_goal);
    else
      insert into goal_changes values (auth.uid(), hoy() + 1, p_day_goal)
      on conflict (user_id, from_day) do update set goal = excluded.goal;
    end if;
  end if;
  return r;
end $$;

-- La liga necesita el historial de cada jugador para calcular su índice igual que él lo ve
drop function if exists public.league_board(uuid);
create function public.league_board(p_league uuid)
returns table(user_id uuid, username text, color smallint, day_goal smallint, joined_at timestamptz, started date, goals jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_member(p_league) then raise exception 'no_miembro'; end if;
  return query
    select p.id, p.username, p.color, p.day_goal, m.joined_at, (p.created_at at time zone 'Europe/Madrid')::date,
           coalesce((select jsonb_agg(jsonb_build_object('d', g.from_day, 'g', g.goal) order by g.from_day)
                     from goal_changes g where g.user_id = p.id), '[]'::jsonb)
    from league_members m join profiles p on p.id = m.user_id
    where m.league_id = p_league order by m.joined_at;
end $$;
revoke execute on function public.league_board(uuid) from public, anon;
grant execute on function public.league_board(uuid) to authenticated;

commit;
